// Makes 4 lessons from invented card words, with the real prompts and checks of Sona,
// and prints them, so a person can read if the sentences are good.
//
//   npm run try-card-lesson                 says what it would do. Free
//   npm run try-card-lesson -- --pretend    prints pretend lessons. Free
//   npm run try-card-lesson -- --paid       asks Claude. Costs about $0.11, and stops before $0.19
//
// All words are made up. Nothing comes from the study data, and nothing is saved.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

import type { SqliteCardLessonRepository } from "../packages/data/src/sqlite/card-lesson-repository.js";
import type { CardLessonState, ReviewedCard } from "../packages/domain/src/content/card-lesson.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import { CardLessonService } from "../packages/services/src/content/card-lesson-service.js";
import { GeneratedContentService } from "../packages/services/src/content/generated-content-service.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-26 at platform.claude.com. */
const PRICE = { input: 2, output: 10 };
const MOST_DOLLARS = 0.19;
/** More than one request can cost: its longest answer, and a long question. */
const MOST_FOR_ONE = 0.07;

const LESSONS: Array<{ name: string; level: "topik-i-core" | "topik-ii-core"; cards: Array<[string, string]> }> = [
  {
    name: "6 words, TOPIK 1",
    level: "topik-i-core",
    cards: [
      ["우산", "umbrella"],
      ["늦었어요", "was late"],
      ["빌려주세요", "please lend me"],
      ["창문", "window"],
      ["조용해요", "is quiet"],
      ["젖었어요", "got wet"],
    ],
  },
  {
    name: "6 words that do not fit together, TOPIK 2",
    level: "topik-ii-core",
    cards: [
      ["치과", "dentist"],
      ["고장났어요", "broke down"],
      ["익숙해졌어요", "got used to it"],
      ["영수증", "receipt"],
      ["갑자기", "suddenly"],
      ["매워요", "is spicy"],
    ],
  },
  {
    name: "3 words, one without a meaning, TOPIK 1",
    level: "topik-i-core",
    cards: [
      ["눈", "snow"],
      ["걸어요", "walks"],
      ["따뜻한", ""],
    ],
  },
  {
    name: "5 words with a particle or an ending, TOPIK 1",
    level: "topik-i-core",
    cards: [
      ["저는", "I (as for me)"],
      ["우유를", "milk"],
      ["가방은", "bag"],
      ["예뻐요", "is pretty"],
      ["마셔요", "drinks"],
    ],
  },
];

/** Says what Claude wrote in each try, and what its check refused. */
class OpenClaudeText extends ClaudeText {
  override async writeCardSentences(...input: Parameters<ClaudeText["writeCardSentences"]>) {
    const written = await super.writeCardSentences(...input);
    console.log("  Try");
    written.sentences.forEach((sentence, index) => {
      const named = written.links.filter(({ sentenceIndex }) => sentenceIndex === index);
      const cards = named.map(({ inSentence, wordIndex }) => `${inSentence} = ${input[0].words[wordIndex]?.word}`);
      console.log(`    ${index + 1}. ${sentence}  [${cards.join(", ")}]`);
    });
    return written;
  }

  override async checkCardSentences(...input: Parameters<ClaudeText["checkCardSentences"]>) {
    const checked = await super.checkCardSentences(...input);
    const [{ words }, { links }] = input;
    const refused = links
      .filter((_, index) => !checked.isSameWord[index])
      .map(({ inSentence, wordIndex }) => `${inSentence} = ${words[wordIndex]!.word}`);
    console.log(`    Check: ${JSON.stringify(checked.level)}\n    Refused words: ${refused.join(", ") || "none"}`);
    return checked;
  }
}

const EASY_WORDS = ["오늘", "내일", "저는", "친구", "집", "학교", "가요", "있어요", "없어요", "좋아요", "많이", "아주"];

/** Never shown, and never in a command. */
function keyFromKeychain(): string {
  const { status, stdout } = spawnSync(
    "security",
    ["find-generic-password", "-s", "sona-claude-api", "-a", "sona", "-w"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const key = stdout?.trim();
  if (status !== 0 || !/^sk-ant-[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error("There is no Claude key in the Keychain. It is the item sona-claude-api, account sona.");
  }
  return key;
}

/** Answers like the Claude API without sending anything: each card word stands alone in its sentences. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const { messages } = JSON.parse(String(init.body)) as { messages: Array<{ content: string }> };
  const question = messages[0]!.content;
  const words = [...question.matchAll(/^- (\S+)(?: \(|$)/gm)].map(([, word]) => word!);
  const value = question.includes("Pairs:")
    ? {
        validationOutcome: "accepted",
        validatedDifficulty: 1,
        explanation: "",
        words: Array.from({ length: 20 }, (_, index) => ({ number: index + 1, isSameWord: true })),
      }
    : {
        sentences: Array.from({ length: 10 }, (_, index) => {
          const word = words[index % words.length];
          return { korean: `이것은 ${word}.`, words: [{ cardWord: word, inSentence: word }] };
        }),
      };
  return Response.json({
    content: [{ type: "text", text: JSON.stringify(value) }],
    stop_reason: "end_turn",
    usage: { input_tokens: 700, output_tokens: 500 },
  });
}) as unknown as typeof fetch;

async function main() {
  const { values } = parseArgs({ options: { paid: { type: "boolean" }, pretend: { type: "boolean" } } });
  if (values.paid === values.pretend) {
    console.log(
      `${LESSONS.length} lessons from invented words, with ${TEXT_MODEL}. Nothing was sent.\n` +
        `To ask Claude: npm run try-card-lesson -- --paid. It stops before $${MOST_DOLLARS}.\n` +
        "To see pretend lessons, free: npm run try-card-lesson -- --pretend",
    );
    return;
  }

  const key = values.pretend ? "pretend" : keyFromKeychain();
  let dollars = 0;
  let requests = 0;
  const claude = new Claude({
    getKey: () => key,
    countPaidCall: () => {
      if (dollars + MOST_FOR_ONE > MOST_DOLLARS) {
        throw new Error(`Stopped before $${MOST_DOLLARS}.`);
      }
      requests += 1;
    },
    onUsage: ({ input_tokens, output_tokens }) => {
      dollars += (input_tokens * PRICE.input + output_tokens * PRICE.output) / 1_000_000;
    },
    ...(values.pretend && { fetch: pretendFetch }),
  });
  const text = new OpenClaudeText(claude, TEXT_MODEL);

  for (const { cards, level, name } of LESSONS) {
    console.log(`\n${name}\n${cards.map(([word, meaning]) => (meaning ? `${word} (${meaning})` : word)).join(", ")}`);
    const before = { dollars, requests, time: performance.now() };
    let state: CardLessonState = { status: "none" };
    let saved: Parameters<SqliteCardLessonRepository["saveLesson"]>[0] | null = null;
    const reviewed = cards.map(
      ([word, meaning], index): ReviewedCard => ({
        reviewCardId: `card-${index}`,
        word,
        meaning: meaning || null,
        language: "en",
        lastRating: "hard",
        lastReviewedAt: 1,
      }),
    );
    const service = new CardLessonService({
      // In memory, so the real rules decide what is saved.
      repository: {
        listReviewedCards: () => reviewed,
        getLastRoundStart: () => 0,
        listKnownWords: () => EASY_WORDS,
        listOftenSeenWords: () => [],
        getState: () => state,
        saveState: (next: CardLessonState) => (state = next),
        saveLesson: (lesson: Parameters<SqliteCardLessonRepository["saveLesson"]>[0]) => {
          saved = lesson;
          return { id: "lesson" };
        },
      } as unknown as SqliteCardLessonRepository,
      contentRepository: { countDueReviewCards: () => 0 },
      settingsRepository: { getRoundSize: () => 5, getStudyKoreanLevel: () => level },
      drafts: new GeneratedContentService(text),
      text,
    });
    service.start(reviewed.map(({ reviewCardId }) => reviewCardId));
    await service.whenDone();

    console.log("  Lesson");
    printLesson(state, saved, cards);
    const seconds = (performance.now() - before.time) / 1000;
    console.log(
      `${requests - before.requests} requests, ${seconds.toFixed(0)} s, about $${(dollars - before.dollars).toFixed(4)}`,
    );
  }
  console.log(values.pretend ? "\nNothing was paid." : `\nPaid: about $${dollars.toFixed(3)}`);
}

/** Each card word in a sentence stands between square brackets. */
function printLesson(
  state: CardLessonState,
  saved: Parameters<SqliteCardLessonRepository["saveLesson"]>[0] | null,
  cards: Array<[string, string]>,
) {
  if (!saved) {
    console.log(`  NOT SAVED: ${state.status === "failed" ? state.message : state.status}`);
    return;
  }

  const { draft, marks } = saved;
  draft.blocks.forEach(({ id, korean }, index) => {
    const marked = marks
      .filter(({ blockId }) => blockId === id)
      .reduce((sentence, { word }) => sentence.replace(word, `[${word}]`), korean);
    console.log(`  ${index + 1}. ${marked}`);
  });
  const missing = cards.filter((_, index) => !marks.some(({ position }) => position === index + 1));
  console.log(`  Missing: ${missing.map(([word]) => word).join(", ") || "none"}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
