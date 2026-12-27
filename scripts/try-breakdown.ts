// Breaks down 22 invented lines with the real task and the real checks of Sona, and writes them so that a person can
// read if they are right, clear and natural.
//
//   npm run try-breakdown                                          says what it would do. Free
//   npm run try-breakdown -- --pretend [--out <file.md>]           pretend answers, the same page. Free
//   npm run try-breakdown -- --check <file.json> [--out <file.md>] runs the checks again over saved answers. Free
//   npm run try-breakdown -- --paid --most 0.30 --out <file.md>    asks Claude, and stops before this amount
//
// With --out there are two files: the page to read, and beside it a .json with the raw answers. Both must be outside of
// the repo. Nothing comes from the study data, and nothing is saved in Sona.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { countKoreanWords, wordsOfLine, type Breakdown, type KoreanPart } from "../packages/domain/src/content/breakdown.js";
import { checkBreakdown } from "../packages/domain/src/content/breakdown-checks.js";
import { FACTS, type FactName } from "../packages/domain/src/content/breakdown-facts.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import type { MeaningLanguage } from "../packages/domain/src/content/meaning-language.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude, type ClaudeQuestion } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-27 at platform.claude.com. */
const PRICE = { input: 2, write: 2.5, read: 0.1, output: 10 };
/** For one paid run. Each run needs its own yes of the owner. */
const NEVER_MORE = 0.5;

/** The line, its meaning, and if there is something to break down. The longest one is the first. */
type Line = [korean: string, meaning: string, isGood: boolean, language: MeaningLanguage];
const LINES: Line[] = [
  [
    "어제 저는 작은 시장 앞에서 친구하고 따뜻한 국수를 먹고 버스로 집에 천천히 왔어요.",
    "Kemarin saya makan mi hangat dengan teman di depan pasar kecil, lalu pulang pelan-pelan naik bus.",
    true,
    "id",
  ],
  ["저는 빵을 좋아하는데 동생은 밥을 좋아해요.", "Saya suka roti, tapi adik saya suka nasi.", true, "id"],
  ["지민이가 왔어요. 지민이는 키가 커요.", "Jimin sudah datang. Jimin itu tinggi.", true, "id"],
  ["벌써 점심 먹었어요?", "Sudah makan siang?", true, "id"],
  ["저는 의사로 일해요.", "Saya bekerja sebagai dokter.", true, "id"],
  ["할아버지, 이것도 드세요.", "Kakek, silakan makan yang ini juga.", true, "id"],
  ["오늘은 안 추워요. 그런데 못 나가요.", "Hari ini tidak dingin. Tapi saya tidak bisa keluar.", true, "id"],
  ["난 그걸 몰랐어.", "Aku nggak tahu itu.", true, "id"],
  ["가을에 제주도로 갈 거예요.", "Musim gugur nanti saya akan pergi ke Pulau Jeju.", true, "id"],
  ["이거 제가 만든 케이크예요.", "Ini kue yang saya buat.", true, "id"],
  ["그러니까 내가 어제...", "Jadi, kemarin aku...", true, "id"],
  ["헐, 대박!", "Wah, keren banget!", false, "id"],
  ["저는 물만 마셔요.", "Saya hanya minum air.", true, "id"],
  ["물이 없어서 커피를 못 마셨어요.", "There was no water, so I couldn't drink coffee.", true, "en"],
  ["비가 오면 집에 있고 싶어요.", "If it rains, I want to stay at home.", true, "en"],
  ["갔어요.", "I went.", true, "en"],
  ["오늘은 그냥 집에 있을래.", "Hari ini aku mau di rumah saja.", true, "id"],
  ["그 길론 이제 안 갈 거야.", "Lewat jalan itu aku nggak akan pergi lagi.", true, "id"],
  ["강가에 우리 둘만", "Di tepi sungai, hanya kita berdua", true, "id"],
  ["촛불처럼 흔들리던 저녁", "Malam yang bergoyang seperti lilin", true, "id"],
  ["Hello my rainbow, 어디 있니?", "Hello my rainbow, kamu di mana?", true, "id"],
  ["울지 마, 내가 갈게.", "Jangan menangis, aku akan datang.", true, "id"],
];

/** `write` and `read` are the task text, which Claude keeps for 5 minutes. */
interface Tokens {
  input: number;
  write: number;
  read: number;
  output: number;
}

/** One answer, as it is saved for `--check`. */
interface Saved {
  korean: string;
  /** Null when there was none. */
  answer: Record<string, unknown> | null;
  problem: string | null;
  tokens: Tokens | null;
  dollars: number;
  seconds: number;
}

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

/** Tokens of a text: about, or more than it can have. A Korean letter needs more of them than a Latin one. */
function tokensOf(text: string, isMost: boolean): number {
  const latin = text.replace(/[^\x20-\x7e\n]/g, "").length;
  return isMost ? latin / 2 + (text.length - latin) * 2 : latin / 4 + (text.length - latin) * 1.2;
}

const textOf = ({ schema, system, user }: Pick<ClaudeQuestion, "schema" | "system" | "user">) =>
  system + user + JSON.stringify(schema);

const dollarsOf = ({ input, output, read, write }: Tokens) =>
  (input * PRICE.input + write * PRICE.write + read * PRICE.read + output * PRICE.output) / 1_000_000;

const mostFor = (question: ClaudeQuestion) =>
  dollarsOf({ input: 0, write: tokensOf(textOf(question), true), read: 0, output: question.maxTokens });

/** About as many as the plan expects. */
const answerTokens = (korean: string) => 200 + 180 * countKoreanWords(korean);

/** Answers like the Claude API without sending anything. One answer has a mistake, to see how that looks. */
const known = new Set<string>();
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  const user: string = body.messages[0].content;
  const system: string = body.system[0].text;
  const kept = Math.round(tokensOf(system, false));
  const isKnown = known.has(system);
  known.add(system);
  const [korean, meaning, isGood] = LINES.find(([line]) => user.includes(`the line: ${line}\n`))!;
  const words = wordsOfLine(korean);
  const value = {
    good: isGood,
    words: words.map((text) => ({ text, pieces: [{ text, kind: "word", fact: "none" }] })),
    verbs: [],
    rows: wordsOfLine(meaning).map((word, index) => ({
      meaning: word,
      inMeaning: true,
      korean: index === 0 ? words.slice(korean === LINES[2]![0] ? 1 : 0).map((text) => ({ kind: "word", text })) : [],
      missing: index === 0 ? "no" : "not-there",
      reason: "Pretend.",
    })),
    note: "",
    exercise: false,
  };
  return Response.json({
    content: [{ type: "text", text: JSON.stringify(value) }],
    stop_reason: "end_turn",
    usage: {
      input_tokens: Math.round(tokensOf(textOf({ schema: body.output_config.format.schema, system: "", user }), false)),
      cache_creation_input_tokens: isKnown ? 0 : kept,
      cache_read_input_tokens: isKnown ? kept : 0,
      output_tokens: isGood ? answerTokens(korean) : 60,
    },
  });
}) as unknown as typeof fetch;

/** Asks for each line, and saves after each answer: a stop in the middle loses nothing that was paid. */
async function askAll(isPretend: boolean, limit: number, save: (answers: Saved[]) => void): Promise<Saved[]> {
  const key = isPretend ? "pretend" : keyFromKeychain();
  let tokens = null as Saved["tokens"];
  let answer = null as Saved["answer"];
  let most = 0;
  let isStopped = false;
  const claude = new Claude({
    getKey: () => key,
    onUsage: (usage) => {
      tokens = {
        input: usage.input_tokens,
        write: usage.cache_creation_input_tokens ?? 0,
        read: usage.cache_read_input_tokens ?? 0,
        output: usage.output_tokens,
      };
    },
    ...(isPretend && { fetch: pretendFetch }),
  });
  const saved: Saved[] = [];
  const spent = () => saved.reduce((sum, { dollars }) => sum + dollars, 0);
  const text = new ClaudeText(
    {
      ask: async (question) => {
        most = mostFor(question);
        if (spent() + most > limit) {
          isStopped = true;
          throw new Error(`Stopped before $${limit}.`);
        }
        return (answer = await claude.ask(question));
      },
    },
    TEXT_MODEL,
  );

  for (const [korean, meaning, , language] of LINES) {
    [tokens, answer] = [null, null];
    const start = performance.now();
    const problem = await text.writeBreakdown({ korean, meaning, before: [], after: [] }, language).then(
      () => null,
      (error: unknown) => (error instanceof Error ? error.message : String(error)),
    );
    if (isStopped) {
      console.log(`Stopped before $${limit}, after ${saved.length} of ${LINES.length} lines.`);
      break;
    }
    saved.push({
      korean,
      answer,
      problem: answer ? null : problem,
      tokens,
      // Without an answer nobody knows the cost, so the most that it can be counts.
      dollars: tokens ? dollarsOf(tokens) : most,
      seconds: (performance.now() - start) / 1000,
    });
    save(saved);
    console.log(`${saved.length}. ${korean}  ${costOf(saved.at(-1)!)}`);
  }
  return saved;
}

const costOf = ({ dollars, seconds, tokens }: Saved) =>
  `$${dollars.toFixed(4)}, ${seconds.toFixed(1)} s, ` +
  (tokens
    ? `${tokens.input} tokens in, ${tokens.write} kept, ${tokens.read} read again and ${tokens.output} out`
    : "no answer, so the most that it can cost");

const showPieces = (pieces: Array<{ text: string }>) => pieces.map(({ text }) => text).join("·");

/** The facts behind the Korean of a row. */
function factsOf({ verbs, words }: Breakdown, parts: KoreanPart[]): { asks: boolean; names: FactName[] } {
  const all = [
    ...words.flatMap(({ pieces }) => pieces),
    ...verbs.flatMap(({ steps }) => steps.map(({ ending, fact }) => ({ text: ending ?? "", fact, kind: "ending" }))),
  ];
  const asked = parts.flatMap(({ pieces }) => pieces).filter(({ kind }) => kind !== "word");
  const names = asked.flatMap(({ kind, text }) =>
    all.flatMap((one) => (one.kind === kind && one.text === text && one.fact ? [one.fact] : [])),
  );
  return { asks: asked.length > 0, names: [...new Set(names)] };
}

const table = (head: string[], rows: string[][]) => [
  `| ${head.join(" | ")} |`,
  `|${head.map(() => "---").join("|")}|`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
  "",
];

function showBreakdown(breakdown: Breakdown): string[] {
  const { note, rows, verbs, words } = breakdown;
  const nameOf = (fact: FactName | null) => (fact ? `${fact}: ${FACTS[fact].text}` : "**no fact**");
  const toLookUp = [
    ...words.flatMap(({ pieces }) => pieces.filter(({ kind }) => kind !== "word")),
    ...verbs.flatMap(({ steps }) => steps.flatMap(({ ending, fact }) => (ending ? [{ text: ending, fact }] : []))),
  ].map(({ fact, text }) => [text, nameOf(fact), " "]);
  const unique = [...new Map(toLookUp.map((row) => [row.join("|"), row])).values()];
  return [
    `Cut: ${words.map(({ pieces }) => showPieces(pieces)).join("  ")}`,
    "",
    ...table(
      ["Meaning", "Korean", "Why", "Fact"],
      rows.map(({ isInMeaning, korean, meaning, missing, reason }) => {
        const { asks, names } = factsOf(breakdown, korean);
        return [
          isInMeaning ? `**${meaning}**` : `(${meaning})`,
          korean.map(({ pieces }) => showPieces(pieces)).join(", ") || `*${missing}*`,
          reason,
          names.join(", ") || (asks ? "**no fact**" : ""),
        ];
      }),
    ),
    ...verbs.flatMap(({ kind, steps }) => [
      `Steps (${kind}): ${steps.map(({ ending, form }) => (ending ? `${form} (+${ending})` : form)).join(" → ")}`,
      "",
    ]),
    ...(note ? [`Note: ${note}`, ""] : []),
    ...table(
      ["To look up", "Fact of the list", "What the dictionary says"],
      [...unique, ...verbs.map(({ kind, steps }) => [steps[0]!.form, kind, " "])],
    ),
  ];
}

/** The page to read. The checks run here again, so that a changed check also counts for old answers. */
function showAll(saved: Saved[], title: string): string {
  const failed: string[] = [];
  const parts = saved.flatMap((one, index) => {
    const line = LINES.find(([korean]) => korean === one.korean);
    if (!line) {
      throw new Error("The answers are for other lines than the ones of today.");
    }
    const [korean, meaning, isGood, language] = line;
    const head = [`## ${index + 1}. ${korean}`, "", meaning, ""];
    const cost = [`*${costOf(one)}*`, ""];
    if (!one.answer) {
      failed.push(`${index + 1} (no answer)`);
      return [...head, `**${one.problem}**`, "", ...cost];
    }
    const result = checkBreakdown({ korean, meaning, language }, one.answer);
    if ("failedCheck" in result) {
      failed.push(`${index + 1} (check ${result.failedCheck})`);
      return [...head, `**Refused by check ${result.failedCheck}**`, "", "```json", JSON.stringify(one.answer, null, 1), "```", "", ...cost];
    }
    const surprise = result.isGood === isGood ? [] : [`**Not as expected: ${isGood ? "there is" : "there is not"} something to break down.**`, ""];
    const body = result.isGood
      ? [...showBreakdown(result.breakdown), `For an exercise: ${result.isForExercise ? "yes" : "no"}`, ""]
      : ["Nothing to break down.", ""];
    return [...head, ...surprise, ...body, ...cost];
  });
  const dollars = saved.reduce((sum, one) => sum + one.dollars, 0);
  return [
    `# ${title}`,
    "",
    `${saved.length} of ${LINES.length} invented lines, ${TEXT_MODEL}, $${dollars.toFixed(3)} together.`,
    `Not usable: ${failed.join(", ") || "none"}.`,
    "",
    ...parts,
  ].join("\n");
}

function checkOut(out: string): string {
  const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const path = resolve(process.env.INIT_CWD ?? ".", out);
  if (!path.endsWith(".md")) {
    throw new Error("The name of the page ends with .md.");
  }
  if (!relative(repo, path).startsWith("..")) {
    throw new Error("Choose a place outside of the repo. The repo is public.");
  }
  if (existsSync(path) || existsSync(rawOf(path))) {
    throw new Error("This file is there already. Choose another name.");
  }
  return path;
}

const rawOf = (path: string) => path.replace(/\.md$/, ".json");

async function main() {
  const { values } = parseArgs({
    options: {
      paid: { type: "boolean" },
      pretend: { type: "boolean" },
      check: { type: "string" },
      most: { type: "string" },
      out: { type: "string" },
    },
  });
  if ([values.paid, values.pretend, values.check].filter(Boolean).length > 1) {
    throw new Error("Choose one of --pretend, --check and --paid.");
  }
  const most = values.most === undefined ? null : Number(values.most);
  if (most !== null && !(most > 0 && most <= NEVER_MORE)) {
    throw new Error(`--most is an amount in dollars, at most ${NEVER_MORE.toFixed(2)}.`);
  }
  // All of this comes before anything is paid.
  if (values.paid && (most === null || !values.out)) {
    throw new Error("Say the most that it may cost and where the result goes: --most 0.30 --out <file.md>");
  }
  const out = values.out ? checkOut(values.out) : null;

  if (values.check) {
    const saved = JSON.parse(readFileSync(resolve(process.env.INIT_CWD ?? ".", values.check), "utf8")) as Saved[];
    const page = showAll(saved, "Checked again");
    if (out) {
      writeFileSync(out, page);
    } else {
      console.log(page);
    }
    return;
  }
  if (!values.paid && !values.pretend) {
    console.log(
      `${LINES.length} invented lines with ${TEXT_MODEL}. Nothing was sent.\n` +
        "To see the page with pretend answers and an estimate, free: npm run try-breakdown -- --pretend\n" +
        "To ask Claude: npm run try-breakdown -- --paid --most 0.30 --out <file.md>",
    );
    return;
  }

  const title = values.pretend ? "Pretend answers" : "How Claude breaks down a line";
  const saved = await askAll(Boolean(values.pretend), most ?? NEVER_MORE, (answers) => {
    if (out) {
      writeFileSync(rawOf(out), JSON.stringify(answers, null, 1));
      writeFileSync(out, showAll(answers, title));
    }
  });
  if (!out) {
    console.log(showAll(saved, title));
  }
  const dollars = saved.reduce((sum, one) => sum + one.dollars, 0);
  console.log(`${values.pretend ? "Nothing was paid. It would be" : "Paid:"} about $${dollars.toFixed(3)}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
