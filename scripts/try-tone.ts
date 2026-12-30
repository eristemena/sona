// Asks Claude for the Indonesian of invented lines, words and cards with the rules from before 040 and with the ones of
// today, and writes both side by side, so that a person can read if the tone is right and the rest is as good as before.
//
//   npm run try-tone                                 says what it would do. Free
//   npm run try-tone -- --pretend --out <file.md>    pretend answers, the same page. Free
//   npm run try-tone -- --paid --out <file.md>       asks Claude. Costs about $0.35, and stops before $0.45
//   npm run try-tone -- --paid --lines --out ..   only the lines, only with the new rules. About $0.10, stops before $0.25
//
// With --out there are two files: the page to read, and beside it a .json with all answers. Both must be outside of the
// repo. All texts are made up. Nothing comes from the study data, and nothing is saved in Sona.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import type { LessonLine, SqliteLineTextRepository } from "../packages/data/src/sqlite/line-text-repository.js";
import type { CardToWrite } from "../packages/domain/src/content/card-texts.js";
import { checkExercise } from "../packages/domain/src/content/exercise-checks.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import type { LineText } from "../packages/domain/src/content/line-text.js";
import { findRefusedWords } from "../packages/domain/src/content/line-tone.js";
import { LineTextService } from "../packages/services/src/content/line-text-service.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude, type ClaudeQuestion } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-27 at platform.claude.com. */
const PRICE = { input: 2, write: 2.5, read: 0.2, output: 10 };
const TIMES = 3;

/** What 040 changed in the rules: today, and before. */
const NEW_RULES: Array<[today: string, before: string]> = [
  ["ngapain, gimana or ngantuk", "ngapain or ngantuk"],
  ["A group, such as 여러분, is teman-teman or kalian, and hadirin only in a formal speech. When a word says who they are, as in 승객 여러분, use that word: para penumpang. Never write kakak, bapak or ibu for a group, unless the Korean says so. ", ""],
  ['A polite question with 뭐 해요 is never "ngapain". For now it is "sedang apa", and for a habit "biasanya melakukan apa". ', ""],
];

type Kind = "Group" | "Polite question" | "Polite" | "Formal" | "Quotation marks" | "Casual" | "Mixed" | "Song";
const LINES: Array<[kind: Kind, korean: string]> = [
  ["Group", "여러분, 지금 뭐 하세요?"],
  ["Group", "여러분, 주말에 보통 뭐 해요?"],
  ["Group", "여러분은 어디에 가고 싶어요?"],
  ["Group", "여러분, 잘 지냈어요?"],
  ["Group", "오늘도 와 줘서 고마워요, 여러분!"],
  ["Group", "승객 여러분, 다음 역에서는 내리실 수 없습니다."],
  ["Group", "신사 숙녀 여러분, 곧 공연을 시작하겠습니다."],
  ["Group", "존경하는 시민 여러분, 이 자리에 와 주셔서 감사합니다."],
  ["Group", "언니 오빠 여러분, 사랑해요!"],
  ["Group", "여러분, 빨리 와!"],
  ["Polite question", "지금 뭐 하세요?"],
  ["Polite question", "어제 저녁에 뭐 했어요?"],
  ["Polite question", "내일 뭐 하실 거예요?"],
  ["Polite question", "할머니, 지금 뭐 하세요?"],
  ["Polite question", "민수 씨, 거기서 뭐 해요?"],
  ["Polite question", "요즘 어떻게 지내세요?"],
  ["Polite question", "왜 아직 안 주무세요?"],
  ["Polite question", "점심에 뭐 먹었어요?"],
  ["Polite question", "선생님, 이번 방학에 뭐 하세요?"],
  ["Polite question", "이 노래 어때요? 가사가 조금 슬퍼요?"],
  ["Polite question", "여러분, 어땠어요? 재미있었어요?"],
  ["Polite question", "내일 날씨는 어때요?"],
  ["Polite question", "이거 어떻게 먹어요?"],
  ["Polite question", "그럼 이렇게 하면 돼요?"],
  ["Polite", "저는 그냥 집에서 쉬고 싶어요."],
  ["Polite", "진짜 고마워요. 덕분에 벌써 다 했어요."],
  ["Polite", "그 사람은 말을 정말 재미있게 해요."],
  ["Polite", "저는 어제 너무 졸려서 일찍 잤어요."],
  ["Polite", "길이 막혀서 늦었어요. 정말 미안해요."],
  ["Polite", "이 떡볶이는 진짜 매워요."],
  ["Polite", "저는 아직 숙제를 안 했어요."],
  ["Polite", "비가 오니까 우산을 가져가세요."],
  ["Polite", "저도 잘 모르겠어요."],
  ["Formal", "저는 작은 회사에서 일합니다."],
  ["Formal", "지금 무엇을 하고 계십니까?"],
  ["Quotation marks", '"너 지금 뭐 해?" 하고 동생이 물었어요.'],
  ["Quotation marks", '지민이가 "나 진짜 졸려"라고 했어요.'],
  ["Quotation marks", '"여러분, 조용히 하세요!" 하고 선생님이 말씀하셨어요.'],
  ["Quotation marks", '"지금 어디 가세요?"'],
  ["Casual", "야, 너 지금 뭐 해?"],
  ["Casual", "나 어제 잠을 하나도 못 잤어."],
  ["Casual", "이거 진짜 맛있다. 너도 먹어 봐."],
  ["Casual", "나 그거 안 해."],
  ["Casual", "이 영화 어때? 재미있어?"],
  ["Mixed", "야, 조용히 해! 선생님, 죄송해요."],
  ["Song", "나는 오늘도 그대를 기다려요"],
  ["Song", "그대는 지금 무엇을 하나요"],
  ["Song", "나는 아무것도 몰라요"],
  ["Song", "보고 싶어 잠이 안 와요"],
];

const WORDS: Array<{ token: string; canonicalForm: string; sentenceContext: string; withGrammar: boolean }> = [
  { token: "여러분", canonicalForm: "여러분", sentenceContext: "여러분, 지금 뭐 하세요?", withGrammar: true },
  { token: "하세요", canonicalForm: "하다", sentenceContext: "거기서 뭐 하세요?", withGrammar: true },
  { token: "졸려서", canonicalForm: "졸리다", sentenceContext: "저는 너무 졸려서 일찍 잤어요.", withGrammar: true },
  { token: "승객", canonicalForm: "승객", sentenceContext: "승객 여러분, 문이 열립니다.", withGrammar: false },
  { token: "달아요", canonicalForm: "달다", sentenceContext: "이 배는 정말 달아요.", withGrammar: false },
  { token: "심심해", canonicalForm: "심심하다", sentenceContext: "나 지금 너무 심심해.", withGrammar: false },
];

const ALL = { pattern: true, register: true, explanation: true };
const CARDS: CardToWrite[] = [
  ["여러분", "여러분, 오늘은 뭐 하세요?", "everyone"],
  ["조용히", "여러분, 조용히 해 주세요.", "quietly"],
  ["해요", "주말에 보통 뭐 해요?", "do"],
  ["배가", "점심을 많이 먹어서 배가 불러요.", "belly, stomach"],
  ["먹었어", "야, 너 밥은 먹었어?", "did you eat?"],
  ["찾으세요", "손님, 뭐 찾으세요?", "are looking for"],
  ["이용해", "고객 여러분께서는 2번 출구를 이용해 주시기 바랍니다.", "please use"],
  ["우리는", "미안하지만 우리는 먼저 갈게요.", "we"],
  ["드셨어요", "할머니, 약은 드셨어요?", "took (medicine)"],
  ["답답해요", "창문이 없어서 방이 답답해요.", "stuffy"],
].map(([word, sentence, otherMeaning]) => ({ word: word!, sentence: sentence!, otherMeaning: otherMeaning!, parts: ALL }));

const EXERCISES = [
  { korean: "여러분은 매일 커피를 마셔요?", meaning: "Apakah kalian minum kopi setiap hari?" },
  { korean: "저는 어제 우산을 샀어요.", meaning: "Kemarin saya membeli payung." },
  { korean: "동생은 도서관에서 책을 읽어요.", meaning: "Adik saya membaca buku di perpustakaan." },
  { korean: "내일 친구를 만나요.", meaning: "Besok saya bertemu teman." },
  { korean: "커피는 안 마셔요.", meaning: "Saya tidak minum kopi." },
];
const BREAKDOWNS = [
  { korean: "여러분, 지금 뭐 하세요?", meaning: "Teman-teman sedang apa?" },
  { korean: "비가 와서 집에 있었어요.", meaning: "Karena hujan, saya di rumah saja." },
  { korean: "저는 물만 마셔요.", meaning: "Saya hanya minum air." },
];

/** Never shown, and never in a command. */
function keyFromKeychain(): string {
  const { status, stdout } = spawnSync("security", ["find-generic-password", "-s", "sona-claude-api", "-a", "sona", "-w"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  const key = stdout?.trim();
  if (status !== 0 || !/^sk-ant-[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error("There is no Claude key in the Keychain. It is the item sona-claude-api, account sona.");
  }
  return key;
}

/** Answers like the Claude API without sending anything. The first answer for each second line has a wrong word. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const { messages, output_config } = JSON.parse(String(init.body)) as {
    messages: Array<{ content: string }>;
    output_config: { format: { schema: { properties: Record<string, any> } } };
  };
  const question = messages[0]!.content;
  const { properties } = output_config.format.schema;
  const numbered = [...question.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, text]) => ({ number: Number(number), text: text! }));
  const isAgain = question.includes("Do not use them");
  const value =
    "cards" in properties
      ? { cards: numbered.map(({ number, text }) => ({ number, word: text, meaning: "arti", pattern: "pola", register: "sopan", explanation: "Ini penjelasan.", sentence: "Ini kalimat." })) }
      : properties.lines?.items?.properties?.indonesian
        ? {
            lines: numbered.map(({ number, text }) => ({
              number,
              firstWord: text.match(/[\p{L}\p{N}]+/u)![0],
              indonesian: number % 2 && !isAgain ? "Aku lagi ngapain?" : "Saya sedang apa?",
            })),
          }
        : { surface: "x", meaning: "arti", romanization: "x", pattern: "pola", register: "sopan", sentence_translation: "Ini kalimat.", grammarExplanation: "Ini penjelasan.", wordKind: "noun", basicForm: "x", basicMeaning: "" };
  return Response.json({ content: [{ type: "text", text: JSON.stringify(value) }], stop_reason: "end_turn", usage: { input_tokens: 1200, output_tokens: 700 } });
}) as unknown as typeof fetch;

/** The longest answer, and more tokens for the question than it can have. */
const mostFor = ({ maxTokens, schema, system, user }: ClaudeQuestion) =>
  (maxTokens * PRICE.output + (system.length + user.length + JSON.stringify(schema).length) * PRICE.write) / 1_000_000;

class StoppedError extends Error {}

const table = (head: string[], rows: string[][]) => [
  `| ${head.join(" | ")} |`,
  `|${head.map(() => "---").join("|")}|`,
  ...rows.map((row) => `| ${row.map((cell) => cell.replace(/\|/g, "/").replace(/\s*\n\s*/g, " ")).join(" | ")} |`),
  "",
];
/** Three answers that are the same stand there once. */
const together = (texts: Array<string | null>) => {
  const counts = new Map<string, number>();
  texts.forEach((text) => counts.set(text ?? "**no answer**", (counts.get(text ?? "**no answer**") ?? 0) + 1));
  return [...counts].map(([text, count]) => (counts.size > 1 ? `${text} (${count}×)` : text)).join("<br>");
};

function checkOut(out: string | undefined): string {
  if (!out?.endsWith(".md")) {
    throw new Error("Say where the result goes: --out <file.md>");
  }
  const path = resolve(process.env.INIT_CWD ?? ".", out);
  if (!relative(resolve(dirname(fileURLToPath(import.meta.url)), ".."), path).startsWith("..")) {
    throw new Error("Choose a place outside of the repo. The repo is public.");
  }
  if (existsSync(path) || existsSync(rawOf(path))) {
    throw new Error("This file is there already. Choose another name.");
  }
  return path;
}
const rawOf = (path: string) => path.replace(/\.md$/, ".json");

async function main() {
  const { values } = parseArgs({ options: { paid: { type: "boolean" }, pretend: { type: "boolean" }, lines: { type: "boolean" }, out: { type: "string" } } });
  const MOST_DOLLARS = values.lines ? 0.25 : 0.45;
  if (values.paid === values.pretend) {
    console.log(
      `${LINES.length} lines ${TIMES} times, ${WORDS.length} words and ${CARDS.length} cards, each with the old and the new rules, and with the new ones only ` +
        `${EXERCISES.length} exercises and ${BREAKDOWNS.length} breakdowns. All invented, with ${TEXT_MODEL}. Nothing was sent.\n` +
        `To ask Claude: npm run try-tone -- --paid --out <file.md>. It stops before $${MOST_DOLLARS}.`,
    );
    return;
  }
  const path = checkOut(values.out);
  const key = values.pretend ? "pretend" : keyFromKeychain();

  let dollars = 0;
  let requests = 0;
  /** The most that the questions of now can cost. Two of them can run at the same time. */
  let running = 0;
  let answers = 0;
  const claude = new Claude({
    getKey: () => key,
    onUsage: (usage) => {
      answers += 1;
      dollars +=
        (usage.input_tokens * PRICE.input +
          (usage.cache_creation_input_tokens ?? 0) * PRICE.write +
          (usage.cache_read_input_tokens ?? 0) * PRICE.read +
          usage.output_tokens * PRICE.output) /
        1_000_000;
    },
    ...(values.pretend && { fetch: pretendFetch }),
  });
  const textWith = (isOld: boolean) =>
    new ClaudeText(
      {
        ask: async (question) => {
          if (!NEW_RULES.every(([today]) => question.system.includes(today))) {
            throw new Error("The rules of 040 are not in this question.");
          }
          const asked = isOld ? { ...question, system: NEW_RULES.reduce((system, [today, before]) => system.replace(today, before), question.system) } : question;
          const most = mostFor(asked);
          if (dollars + running + most > MOST_DOLLARS) {
            throw new StoppedError(`Stopped before $${MOST_DOLLARS}.`);
          }
          requests += 1;
          running += most;
          const before = answers;
          try {
            return await claude.ask(asked);
          } catch (error) {
            // Without an answer nobody knows the cost, so the most that it can be counts.
            dollars += answers === before ? most : 0;
            throw error;
          } finally {
            running -= most;
          }
        },
      },
      TEXT_MODEL,
    );
  const rules = { old: textWith(true), new: textWith(false) };

  const raw: Record<string, unknown> = {};
  const page: Record<string, string[]> = {};
  const save = () => {
    const total = `${values.pretend ? "**Pretend answers.** Nothing was paid. It would be" : "Paid:"} $${dollars.toFixed(3)}, ${requests} questions.`;
    writeFileSync(path, ["# Old and new Indonesian", "", `Invented texts, ${TEXT_MODEL}. ${total}`, "", ...Object.values(page).flat()].join("\n"));
    writeFileSync(rawOf(path), JSON.stringify({ dollars, requests, ...raw }, null, 1));
  };
  /** Saves after each part, so a stop in the middle loses nothing that was paid. The next part comes also after a failure. */
  async function part(name: string, make: () => Promise<string[]>) {
    const before = { dollars, requests };
    // What was there before stays when a later question of the same part fails.
    const problem = (error: unknown) => [...(page[name] ?? [`## ${name}`, ""]), `**${error instanceof Error ? error.message : error}**`, ""];
    page[name] = await make().then((lines) => [`## ${name}`, "", ...lines], problem);
    save();
    console.log(`${name}: ${requests - before.requests} questions, $${(dollars - before.dollars).toFixed(4)}`);
  }

  // As Sona did it before: one question, and no check.
  const old: Array<Array<string | null>> = [];
  const first: Array<Array<string | null>> = [];
  const shown: Array<Array<string | null>> = [];
  const isBad = (korean: string, text: string | null | undefined) => (text ? findRefusedWords(korean, text) : []);
  const showLines = () => {
    const countBad = (rounds: Array<Array<string | null>>) => rounds.flatMap((round) => round.filter((text, index) => isBad(LINES[index]![1], text).length > 0)).length;
    raw.lines = LINES.map(([kind, korean], index) => ({ kind, korean, old: old.map((round) => round[index]), first: first.map((round) => round[index]), shown: shown.map((round) => round[index]) }));
    return [
      ...table(
        ["", "Old rules", "New rules, first answer", "New rules, after the second question"],
        [["Lines that the check refuses", `${countBad(old)} of ${old.flat().length}`, `${countBad(first)} of ${first.flat().length}`, `${countBad(shown)} of ${shown.flat().length}`]],
      ),
      ...table(
        ["", "Kind", "Korean", "Old", "New"],
        LINES.map(([kind, korean], index) => [
          String(index + 1),
          kind,
          korean,
          old.length > 0 ? together(old.map((round) => round[index] ?? null)) : "not asked",
          together(shown.map((round) => round[index] ?? null)),
        ]),
      ),
    ];
  };
  const request = { lines: LINES.map(([, korean]) => ({ korean, isAsked: true })) };
  for (let time = 1; time <= TIMES; time += 1) {
    await part("Lines", async () => {
      if (values.lines) {
        return showLines();
      }
      old.push(await rules.old.writeLineTexts(request, "id"));
      return showLines();
    });
    await part("Lines", async () => {
      const lines: LessonLine[] = LINES.map(([, korean], index) => ({ blockId: String(index), korean, text: null }));
      const firstAnswers: Array<string | null> = LINES.map(() => null);
      // The real service, with its second question.
      const service = new LineTextService({
        repository: {
          listLessonLines: () => lines.map((line) => ({ ...line })),
          save: (saved: LineText[]) => saved.forEach(({ blockId, text }) => (lines[Number(blockId)]!.text = text)),
        } as unknown as SqliteLineTextRepository,
        text: {
          modelId: TEXT_MODEL,
          writeLineTexts: async (request, language) => {
            const texts = await rules.new.writeLineTexts(request, language);
            // Many lines go in more than one question. The second question names the refused words.
            request.lines
              .filter(({ isAsked }) => isAsked)
              .forEach(({ korean, refusedWords }, index) => {
                if (!refusedWords) {
                  firstAnswers[LINES.findIndex((line) => line[1] === korean)] = texts[index] ?? null;
                }
              });
            return texts;
          },
        },
      });
      await service.ensure("0", "id");
      await service.whenDone();
      first.push(firstAnswers);
      shown.push(lines.map(({ text }) => text));
      return showLines();
    });
  }

  if (values.lines) {
    console.log(`${values.pretend ? "Nothing was paid. It would be" : "Paid:"} about $${dollars.toFixed(3)}, ${requests} questions.`);
    return;
  }

  await part("Cards", async () => {
    const both = { old: await rules.old.writeCardTexts(CARDS, "id"), new: await rules.new.writeCardTexts(CARDS, "id") };
    raw.cards = both;
    const show = (one: (typeof both.old)[number] | undefined) =>
      one ? `**${one.meaning}**<br>${one.sentenceTranslation}<br>${one.grammarPattern ?? ""}<br>${one.grammarDetails ?? ""}` : "**no answer**";
    return table(["Card", "Old", "New"], CARDS.map(({ sentence, word }, index) => [`**${word}**<br>${sentence}`, show(both.old[index]), show(both.new[index])]));
  });
  const words: string[][] = [];
  for (const { withGrammar, ...word } of WORDS) {
    await part("Words", async () => {
      const ask = async (text: ClaudeText) => {
        const input = { ...word, language: "id" as const };
        return withGrammar ? text.explainGrammar(input) : text.lookupWord(input);
      };
      const both = { old: await ask(rules.old), new: await ask(rules.new) };
      raw[`word ${word.token}`] = both;
      const show = (one: typeof both.old) =>
        `**${one.meaning}**<br>${[one.pattern, one.register].filter(Boolean).join(", ")}<br>${one.sentenceTranslation}${one.grammarExplanation ? `<br>${one.grammarExplanation}` : ""}`;
      words.push([`**${word.token}**<br>${word.sentenceContext}`, show(both.old), show(both.new)]);
      return table(["Word", "Old", "New"], words);
    });
  }
  await part("Exercises, only new", async () => {
    const answers = await rules.new.writeExercises(EXERCISES, "id");
    raw.exercises = answers;
    return table(
      ["Line", "Forms", "Particles"],
      EXERCISES.map((line, index) => {
        const result = answers[index] && checkExercise({ ...line, language: "id" }, answers[index]);
        const head = `${line.korean}<br>${line.meaning}`;
        if (!result || !("exercise" in result)) {
          return [head, `**Not used: ${result && "failedCheck" in result ? `check ${result.failedCheck}` : "no answer"}**`, ""];
        }
        const { extra, others, right, words: parts } = result.exercise;
        return [
          head,
          [right, ...others].map(({ form, means }) => `${form}: ${means}`).join("<br>"),
          [...parts.flatMap(({ particles }) => particles), extra].map(({ does, text }) => `${text}: ${does}`).join("<br>"),
        ];
      }),
    );
  });
  const breakdowns: string[][] = [];
  for (const line of BREAKDOWNS) {
    await part("Breakdowns, only new", async () => {
      const result = await rules.new.writeBreakdown({ ...line, before: [], after: [] }, "id");
      raw[`breakdown ${line.korean}`] = result;
      breakdowns.push([
        `${line.korean}<br>${line.meaning}`,
        result.isGood
          ? [...result.breakdown.rows.map(({ meaning, reason }) => `**${meaning}**: ${reason}`), result.breakdown.note ?? ""].filter(Boolean).join("<br>")
          : "Nothing to break down",
      ]);
      return table(["Line", "Reasons"], breakdowns);
    });
  }
  console.log(`${values.pretend ? "Nothing was paid. It would be" : "Paid:"} about $${dollars.toFixed(3)}, ${requests} questions.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
