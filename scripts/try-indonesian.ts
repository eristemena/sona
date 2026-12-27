// Makes the Indonesian of invented cards, lines and words, with the real task texts and checks of Sona, and writes it
// beside the Korean, so a person can read if it is right and sounds natural.
//
//   npm run try-indonesian                               says what it would do. Free
//   npm run try-indonesian -- --pretend                  prints pretend Indonesian. Free
//   npm run try-indonesian -- --paid --out <file.md>     asks Claude. Costs about $0.12, and stops before $0.15
//   with --small                                         only the lines and one word. Stops before $0.08
//
// All texts are made up. Nothing comes from the study data, and nothing is saved in Sona.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import type { SqliteCardLessonRepository } from "../packages/data/src/sqlite/card-lesson-repository.js";
import type { CardLessonState, ReviewedCard } from "../packages/domain/src/content/card-lesson.js";
import type { CardToWrite } from "../packages/domain/src/content/card-texts.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import type { MeaningLanguage } from "../packages/domain/src/content/meaning-language.js";
import { CardLessonService } from "../packages/services/src/content/card-lesson-service.js";
import { GeneratedContentService } from "../packages/services/src/content/generated-content-service.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude, type ClaudeQuestion } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-26 at platform.claude.com. */
const PRICE = { input: 2, output: 10 };
const MOST_DOLLARS = 0.15;
const MOST_DOLLARS_SMALL = 0.08;
const CARDS_IN_REQUEST = 10;

const ALL = { pattern: true, register: true, explanation: true };
const REGISTER = { pattern: true, register: true, explanation: false };
const NONE = { pattern: false, register: false, explanation: false };

/** What is hard in it, the word, its sentence, the meaning in the other language, and the parts. */
type Card = [hard: string, word: string, sentence: string, otherMeaning: string, parts: CardToWrite["parts"]];
const CARDS: Card[] = [
  ["배 is the pear", "배가", "배가 너무 달아서 두 개나 먹었어요.", "pear", ALL],
  ["배 is the ship", "배를", "섬까지 배를 타고 갔어요.", "ship", REGISTER],
  ["배 is the belly", "배가", "점심을 많이 먹어서 배가 불러요.", "belly, stomach", ALL],
  ["friends, casual", "먹었어", "야, 너 밥은 먹었어?", "did you eat?", ALL],
  ["a shop, polite", "찾으세요", "손님, 뭐 찾으세요?", "are looking for", ALL],
  ["an announcement, formal", "이용해", "고객 여러분께서는 2번 출구를 이용해 주시기 바랍니다.", "please use", ALL],
  ["우리 with the listener", "우리", "우리 내일 같이 영화 볼래?", "we (you and me)", ALL],
  ["우리 without the listener", "우리는", "미안하지만 우리는 먼저 갈게요. 천천히 드세요.", "we", REGISTER],
  ["a grandmother", "드셨어요", "할머니, 약은 드셨어요?", "took (medicine)", ALL],
  ["a pattern with Korean letters", "할 거예요", "주말에 청소를 할 거예요.", "going to do", ALL],
  ["the English was typed by a person", "답답해요", "창문이 없어서 방이 답답해요.", "ugh, no air in here!", ALL],
  ["only a meaning", "벌써", "벌써 열두 시네!", "already", NONE],
];
const TO_ENGLISH: Card[] = [
  ["눈 is snow", "눈이", "어젯밤에 눈이 많이 왔어요.", "salju", ALL],
  ["눈 is the eye", "눈이", "늦게 자서 눈이 아파요.", "mata", REGISTER],
];

const LINES = [
  "지하철에서 지민이를 만났어요.",
  "\"너 어디 가?\" 하고 물었어요.",
  "\"할머니 집에 가. 우리 같이 갈래?\"",
  "그때 방송이 나왔어요.",
  "승객 여러분, 이번 역에서는 문이 열리지 않습니다.",
  "헐!",
  "그래서 한 정거장 더 갔어요.",
  "할머니, 저희 왔어요.",
  "할머니가 웃으시면서 \"많이 먹어\" 하고 말씀하셨어요.",
  "둘 다 배가 너무 불렀어요.",
  "할머니는 이제 뭐 하실 거예요?",
  "벌써 졸려요.",
  "선생님, 내일 뭐 하세요?",
  "한 번 더 물어봤어요.",
  "저는 아직 안 먹었어요.",
  "나 그거 진짜 싫어.",
];

const WORDS: Array<{ token: string; canonicalForm: string; sentenceContext: string; withGrammar: boolean }> = [
  { token: "갈래", canonicalForm: "가다", sentenceContext: "우리 같이 갈래?", withGrammar: true },
  { token: "거예요", canonicalForm: "거예요", sentenceContext: "내일은 일찍 일어날 거예요.", withGrammar: true },
  { token: "바랍니다", canonicalForm: "바라다", sentenceContext: "문에 기대지 말아 주시기 바랍니다.", withGrammar: true },
  { token: "드세요", canonicalForm: "드시다", sentenceContext: "할머니, 천천히 드세요.", withGrammar: false },
  { token: "달아요", canonicalForm: "달다", sentenceContext: "이 배는 정말 달아요.", withGrammar: false },
  { token: "심심해", canonicalForm: "심심하다", sentenceContext: "나 지금 너무 심심해.", withGrammar: false },
];

const TOPIC = "belanja di pasar malam";
const LESSON_WORDS: Array<[word: string, meaning: string]> = [
  ["우산", "payung"],
  ["늦었어요", "terlambat"],
  ["빌려주세요", "tolong pinjamkan"],
  ["젖었어요", "basah"],
];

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

/** Answers like the Claude API without sending anything. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const { messages, output_config } = JSON.parse(String(init.body)) as {
    messages: Array<{ content: string }>;
    output_config: { format: { schema: { properties: Record<string, unknown> } } };
  };
  const question = messages[0]!.content;
  const numbered = [...question.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, text]) => ({ number: Number(number), text: text! }));
  const listed = [...question.matchAll(/^- (\S+)/gm)].map(([, word]) => word!);
  const asks = (name: string) => name in output_config.format.schema.properties;
  const texts = { meaning: "pretend", pattern: "pretend", register: "pretend", sentence: "Pretend." };
  const value = asks("cards")
    ? { cards: numbered.map(({ number, text }) => ({ number, word: text, ...texts, explanation: "Pretend." })) }
    : asks("lines")
      ? {
          lines: numbered.map(({ number, text }) => ({
            number,
            firstWord: text.match(/[\p{L}\p{N}]+/u)![0],
            indonesian: `Pretend ${number}.`,
          })),
        }
      : asks("sentences")
        ? {
            sentences: Array.from({ length: listed.length ? 10 : 5 }, (_, index) => {
              const word = listed[index % listed.length];
              return word ? { korean: `이것은 ${word}.`, words: [{ cardWord: word, inSentence: word }] } : `문장 ${index + 1}이에요.`;
            }),
          }
        : asks("validationOutcome")
          ? {
              validationOutcome: "accepted",
              validatedDifficulty: 1,
              explanation: "",
              words: Array.from({ length: 20 }, (_, index) => ({ number: index + 1, isSameWord: true })),
            }
          : { ...texts, surface: "x", romanization: "x", sentence_translation: "Pretend.", grammarExplanation: "Pretend." };
  return Response.json({
    content: [{ type: "text", text: JSON.stringify(value) }],
    stop_reason: "end_turn",
    usage: { input_tokens: 700, output_tokens: 500 },
  });
}) as unknown as typeof fetch;

/** The longest answer, and more tokens for the question than it can have. */
const mostFor = ({ maxTokens, schema, system, user }: ClaudeQuestion) =>
  (maxTokens * PRICE.output + (system.length + user.length + JSON.stringify(schema).length) * 2 * PRICE.input) / 1_000_000;

class StoppedError extends Error {}

async function main() {
  const { values } = parseArgs({
    options: { paid: { type: "boolean" }, pretend: { type: "boolean" }, out: { type: "string" }, small: { type: "boolean" } },
  });
  if (values.paid === values.pretend) {
    console.log(
      `${CARDS.length + TO_ENGLISH.length} cards, ${LINES.length} lines, ${WORDS.length} words and 2 lessons, all invented, with ${TEXT_MODEL}. Nothing was sent.\n` +
        `To ask Claude: npm run try-indonesian -- --paid --out <file.md>. It stops before $${MOST_DOLLARS}.\n` +
        "To see pretend Indonesian, free: npm run try-indonesian -- --pretend",
    );
    return;
  }
  // Before anything is paid.
  if (values.paid && !values.out) {
    throw new Error("Say where the result goes: --out <file.md>");
  }
  if (values.out && existsSync(values.out)) {
    throw new Error("This file is there already. Choose another name.");
  }

  const page: string[] = [];
  const write = (...lines: string[]) => {
    page.push(...lines);
    if (values.out) {
      // After each part, so a stop in the middle loses nothing that was paid.
      writeFileSync(values.out, `${page.join("\n")}\n`);
    } else {
      lines.forEach((line) => console.log(line));
    }
  };

  const limit = values.small ? MOST_DOLLARS_SMALL : MOST_DOLLARS;
  const key = values.pretend ? "pretend" : keyFromKeychain();
  let dollars = 0;
  let requests = 0;
  const claude = new Claude({
    getKey: () => key,
    onUsage: ({ input_tokens, output_tokens }) => {
      used = (input_tokens * PRICE.input + output_tokens * PRICE.output) / 1_000_000;
    },
    ...(values.pretend && { fetch: pretendFetch }),
  });
  let used: number | null = null;
  const text = new ClaudeText(
    {
      ask: async (question) => {
        const most = mostFor(question);
        if (dollars + most > limit) {
          throw new StoppedError(`Stopped before $${limit}.`);
        }
        requests += 1;
        used = null;
        try {
          return await claude.ask(question);
        } finally {
          // Without an answer nobody knows the cost, so the most that it can be counts.
          dollars += used ?? most;
        }
      },
    },
    TEXT_MODEL,
  );

  /** One part of the page, with its time and its cost. The next part comes also after a failure. */
  async function part(title: string, make: () => Promise<string[]>) {
    const before = { dollars, requests, time: performance.now() };
    const lines = await make().catch((error: unknown) => [`**No answer**: ${error instanceof Error ? error.message : error}`]);
    const cost =
      `${requests - before.requests} requests, ${((performance.now() - before.time) / 1000).toFixed(1)} s, ` +
      `about $${(dollars - before.dollars).toFixed(4)}`;
    write(`## ${title}`, "", ...lines, "", `*${cost}*`, "");
    console.log(`${title}: ${cost}`);
  }

  const cardLines = async (cards: Card[], language: MeaningLanguage) => {
    const texts = await text.writeCardTexts(
      cards.map(([, word, sentence, otherMeaning, parts]) => ({ word, sentence, otherMeaning, parts })),
      language,
    );
    return cards.flatMap(([hard, word, sentence, otherMeaning], index) => {
      const written = texts[index];
      return [
        `### ${word} (${hard})`,
        "",
        ...(written
          ? [
              `- **${written.meaning}** (was: ${otherMeaning})`,
              `- ${sentence}`,
              `- ${written.sentenceTranslation}`,
              ...(written.grammarPattern ? [`- Pattern: ${written.grammarPattern}`] : []),
              ...(written.grammarDetails ? [`- ${written.grammarDetails}`] : []),
            ]
          : ["**Refused by the check of Sona**"]),
        "",
      ];
    });
  };

  write("# The Indonesian of Claude", "", `Invented texts, ${TEXT_MODEL}.${values.pretend ? " **Pretend answers.**" : ""}`, "");

  // The large requests come first: a large one needs more room below the limit.
  if (!values.small) {
    await part("Cards, 1 to 10", () => cardLines(CARDS.slice(0, CARDS_IN_REQUEST), "id"));
  }
  await part("A lesson, line by line", async () => {
    const texts = await text.writeLineTexts({ lines: LINES.map((korean) => ({ korean, isAsked: true })) }, "id");
    return LINES.flatMap((korean, index) => [`${index + 1}. ${korean}`, `   **${texts[index] ?? "Refused by the check of Sona"}**`]);
  });
  if (!values.small) {
    await part("A lesson from Indonesian card words", async () => {
      const { saved, state } = await makeCardLesson(text);
      return saved
        ? [
            LESSON_WORDS.map(([word, meaning]) => `${word} (${meaning})`).join(", "),
            "",
            ...saved.draft.blocks.map(({ korean }, index) => `${index + 1}. ${korean}`),
          ]
        : [`**Not saved**: ${state.status === "failed" ? state.message : state.status}`];
    });
    await part("Cards, 11 and 12", () => cardLines(CARDS.slice(CARDS_IN_REQUEST), "id"));
    await part("Two cards from Indonesian into English", () => cardLines(TO_ENGLISH, "en"));
    await part(`A new lesson from the topic "${TOPIC}"`, async () => {
      const { blocks } = await new GeneratedContentService(text).createFromTopic({ topic: TOPIC, sentenceCount: 5, difficulty: 1 });
      return blocks.map(({ korean }, index) => `${index + 1}. ${korean}`);
    });
  }
  for (const { withGrammar, ...word } of values.small ? WORDS.slice(-1) : WORDS) {
    await part(`${word.token} in "${word.sentenceContext}"`, async () => {
      const request = { ...word, language: "id" as const };
      const answer = await (withGrammar ? text.explainGrammar(request) : text.lookupWord(request));
      return [
        `- **${answer.meaning}**`,
        `- ${[answer.pattern, answer.register].filter(Boolean).join(", ") || "no pattern"}`,
        `- ${answer.sentenceTranslation}`,
        ...(answer.grammarExplanation ? [`- ${answer.grammarExplanation}`] : []),
      ];
    });
  }

  const total = `${values.pretend ? "Nothing was paid. It would be" : "Paid:"} about $${dollars.toFixed(3)}, ${requests} requests.`;
  write(total);
  console.log(total);
}

/** With the real rules of "Lesson from your cards", in memory. */
async function makeCardLesson(text: ClaudeText) {
  type Lesson = Parameters<SqliteCardLessonRepository["saveLesson"]>[0];
  const kept: { state: CardLessonState; saved: Lesson | null } = { state: { status: "none" }, saved: null };
  const reviewed = LESSON_WORDS.map(
    ([word, meaning], index): ReviewedCard => ({
      reviewCardId: `card-${index}`,
      word,
      meaning,
      language: "id",
      lastRating: "hard",
      lastReviewedAt: 1,
    }),
  );
  const service = new CardLessonService({
    repository: {
      listReviewedCards: () => reviewed,
      getLastRoundStart: () => 0,
      listKnownWords: () => ["오늘", "내일", "저는", "친구", "집", "학교", "가요", "있어요", "없어요", "좋아요"],
      listOftenSeenWords: () => [],
      getState: () => kept.state,
      saveState: (state: CardLessonState) => (kept.state = state),
      saveLesson: (lesson: Lesson) => {
        kept.saved = lesson;
        return { id: "lesson" };
      },
    } as unknown as SqliteCardLessonRepository,
    contentRepository: { countDueReviewCards: () => 0 },
    settingsRepository: { getRoundSize: () => 5, getStudyKoreanLevel: () => "topik-i-core" },
    drafts: new GeneratedContentService(text),
    text,
  });
  service.start(reviewed.map(({ reviewCardId }) => reviewCardId));
  await service.whenDone();
  return kept;
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
