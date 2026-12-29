// Prepares 29 invented lines for "Build from meaning" with the real task and the real checks of Sona, and writes them so
// that a person can read if only one form and no extra particle is right, and what a line says without a particle.
//
//   npm run try-exercise                                          says what it would do. Free
//   npm run try-exercise -- --count                               asks Claude only for the number of tokens. Free
//   npm run try-exercise -- --pretend [--out <file.md>]           pretend answers, the same page. Free
//   npm run try-exercise -- --check <file.json> [--out <file.md>] runs the checks again over saved answers. Free
//   npm run try-exercise -- --paid --most 0.40 --out <file.md>    asks Claude, and stops before this amount
//
// With --first there are only 15 lines: the 10 for a missing particle, and the English ones.
// With --out there are two files: the page to read, and beside it a .json with the raw answers. Both must be outside of
// the repo. The paid ones have the name exercise-<something>.md in one folder, so that all runs count together.
// Nothing comes from the study data, and nothing is saved in Sona.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import { wordsOfLine } from "../packages/domain/src/content/breakdown.js";
import { canBeExercise, LINES_IN_REQUEST, type Exercise, type LineToPrepare, type WithoutParticle } from "../packages/domain/src/content/exercise.js";
import { checkExercise } from "../packages/domain/src/content/exercise-checks.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import type { MeaningLanguage } from "../packages/domain/src/content/meaning-language.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude, type ClaudeQuestion } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-27 at platform.claude.com. */
const PRICE = { input: 2, output: 10 };
/** For all paid runs together, as the spec says. */
const NEVER_MORE = 0.45;

interface Line extends LineToPrepare {
  /** What is hard, for the person who reads the page. */
  hard: string;
  /** Kinds and particles that are right too, or not natural. They must not stand beside the right one. */
  not?: string[];
  /** The line must be left out. */
  isOut?: boolean;
  /** The kinds that are fine when this particle is left out. */
  without?: Record<string, WithoutParticle["kind"][]>;
}

const LINES: Record<MeaningLanguage, Line[]> = {
  id: [
    { korean: "어제 역에서 우산을 샀어요.", meaning: "Kemarin saya membeli payung di stasiun.", hard: "The normal case" },
    { korean: "우산을 샀어요.", meaning: "Saya membeli payung.", hard: "No word for the time", not: ["now", "future", "가", "이"] },
    { korean: "내일 친구를 만나요.", meaning: "Besok saya bertemu teman.", hard: "만날 거예요 is right too", not: ["future", "와", "과", "하고"] },
    { korean: "커피를 마시고 싶어요.", meaning: "Saya mau minum kopi.", hard: "mau says two things", not: ["future", "가", "이"] },
    { korean: "저는 서울에 살아요.", meaning: "Saya tinggal di Seoul.", hard: "에서 is right too", not: ["에서", "past"] },
    { korean: "창문 닫았어요.", meaning: "Jendelanya sudah saya tutup.", hard: "The particle is left out", not: ["을", "를"] },
    { korean: "친구가 왔어요.", meaning: "Teman saya sudah datang.", hard: "Somebody else", not: ["want"] },
    { korean: "저는 매일 학교에 가요.", meaning: "Saya pergi ke sekolah setiap hari.", hard: "를 and 로 are right too", not: ["를", "을", "로", "past"], without: { 에: ["same"] } },
    { korean: "어제 친구와 공원에서 자전거를 탔어요.", meaning: "Kemarin saya bersepeda dengan teman di taman.", hard: "Many orders", not: ["하고", "과", "에"] },
    { korean: "커피는 안 마셔요.", meaning: "Saya tidak minum kopi.", hard: "를 is right too, and 안", not: ["를", "을", "not", "can"] },
    { korean: "동생은 도서관에서 책을 읽고 있어요.", meaning: "Adik saya sedang membaca buku di perpustakaan.", hard: "Another kind of form, and somebody else", not: ["want", "now", "past", "future"] },
    { korean: "내일 일찍 오세요.", meaning: "Besok datang lebih awal, ya.", hard: "A request", not: ["now", "past", "future"] },
    { korean: "저녁에 친구한테 편지를 썼어요.", meaning: "Tadi malam saya menulis surat kepada teman.", hard: "에게 is right too", not: ["에게"] },
    { korean: "비가 와서 집에 있었어요.", meaning: "Karena hujan, saya di rumah saja.", hard: "Two verbs, and no word for the time", not: ["now", "future"] },
    { korean: "헐, 진짜 대박!", meaning: "Wah, keren banget!", hard: "An exclamation", isOut: true },
    { korean: "어제 학교에서 친구를 만났어요.", meaning: "Kemarin saya bertemu teman di sekolah.", hard: "teman sekolah", without: { 에서: ["changes"] } },
    { korean: "도서관에서 책을 빌렸어요.", meaning: "Saya meminjam buku di perpustakaan.", hard: "buku perpustakaan", without: { 에서: ["changes"] } },
    { korean: "형이 방을 청소했어요.", meaning: "Kakak saya membersihkan kamar.", hard: "kamar kakak, or the same", without: { 이: ["unclear", "changes"] } },
    { korean: "친구에게 선물을 줬어요.", meaning: "Saya memberi hadiah kepada teman.", hard: "hadiah teman", without: { 에게: ["changes", "unclear"] } },
    { korean: "아침에 빵만 먹었어요.", meaning: "Tadi pagi saya hanya makan roti.", hard: "hanya is lost", without: { 만: ["changes"] } },
    { korean: "저도 커피를 마셔요.", meaning: "Saya juga minum kopi.", hard: "juga is lost", without: { 도: ["changes", "unclear"] } },
    { korean: "버스로 공항에 가요.", meaning: "Saya pergi ke bandara naik bus.", hard: "Not natural without 로", without: { 로: ["needed"] } },
    { korean: "어제 우산을 샀어요.", meaning: "Kemarin saya membeli payung.", hard: "People leave out 을", without: { 을: ["same"] } },
    { korean: "오늘은 집에서 쉬어요.", meaning: "Hari ini saya beristirahat di rumah.", hard: "Two particles", without: { 은: ["same"], 에서: ["needed"] } },
  ],
  en: [
    { korean: "어제 영화를 봤어요.", meaning: "I watched a movie yesterday.", hard: "English" },
    { korean: "주말에 산에 갈 거예요.", meaning: "I am going to the mountains this weekend.", hard: "가요 is right too", not: ["now", "를", "을", "로"] },
    { korean: "물을 못 마셔요.", meaning: "I can't drink water.", hard: "못 and can", not: ["can", "not"] },
    { korean: "이 가방은 너무 비싸요.", meaning: "This bag is too expensive.", hard: "An adjective", not: ["want", "can"] },
    { korean: "빵만 먹었어요.", meaning: "I only ate bread.", hard: "만", not: ["을", "를"] },
  ],
};

const isFirst = process.argv.includes("--first");
const REQUESTS = (Object.entries(LINES) as Array<[MeaningLanguage, Line[]]>)
  .map(([language, lines]) => [language, isFirst && language === "id" ? lines.filter(({ without }) => without) : lines] as const)
  .flatMap(([language, lines]) =>
  Array.from({ length: Math.ceil(lines.length / LINES_IN_REQUEST) }, (_, index) => ({
    language,
    lines: lines.slice(index * LINES_IN_REQUEST, (index + 1) * LINES_IN_REQUEST),
  })),
);
const COUNT = REQUESTS.reduce((sum, { lines }) => sum + lines.length, 0);

interface Tokens {
  input: number;
  output: number;
}

/** One request, as it is saved for `--check`. */
interface Saved {
  language: MeaningLanguage;
  korean: string[];
  /** One for each line. Null when there was none. */
  answers: Array<Record<string, unknown> | null>;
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

const dollarsOf = ({ input, output }: Tokens) => (input * PRICE.input + output * PRICE.output) / 1_000_000;

const mostFor = (question: ClaudeQuestion) =>
  dollarsOf({ input: tokensOf(textOf(question), true), output: question.maxTokens });

/** The questions that the real task makes, without sending one. */
async function questions(): Promise<ClaudeQuestion[]> {
  const asked: ClaudeQuestion[] = [];
  const text = new ClaudeText({ ask: async (question) => (asked.push(question), {}) }, TEXT_MODEL);
  for (const { language, lines } of REQUESTS) {
    await text.writeExercises(lines, language).catch(() => undefined);
  }
  return asked;
}

/** Claude counts tokens for free. The answers cannot be counted before they are there. */
async function countAll() {
  const key = keyFromKeychain();
  const counts: number[] = [];
  for (const { model, schema, system, user } of await questions()) {
    const answer = await fetch("https://api.anthropic.com/v1/messages/count_tokens", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        system,
        messages: [{ role: "user", content: user }],
        output_config: { format: { type: "json_schema", schema } },
      }),
    });
    if (!answer.ok) {
      throw new Error(`Claude did not count the tokens: ${answer.status}.`);
    }
    counts.push(((await answer.json()) as { input_tokens: number }).input_tokens);
  }
  const input = counts.reduce((sum, count) => sum + count, 0);
  const output = REQUESTS.flatMap(({ lines }) => lines).reduce((sum, { korean }) => sum + answerTokens(korean), 0);
  const most = (await questions()).reduce((sum, { maxTokens }) => sum + maxTokens, 0);
  console.log(`Tokens in: ${counts.join(", ")}, together ${input}. That is $${dollarsOf({ input, output: 0 }).toFixed(3)}.`);
  console.log(`Tokens out, only an estimate: ${output}. Together about $${dollarsOf({ input, output }).toFixed(3)}.`);
  console.log(`When each answer is as long as it can be: $${dollarsOf({ input, output: most }).toFixed(3)}.`);
}

/** Only an estimate, from the runs of 033 and a guess for the part about a missing particle. */
const answerTokens = (korean: string) => 390 + 75 * wordsOfLine(korean).length;

/** The same easy answer for each line, only to see the page. Most of them do not pass, and that is fine. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const body = JSON.parse(String(init.body));
  const user: string = body.messages[0].content;
  const lines = [...user.matchAll(/^(\d)\. (.+)$/gm)].map(([, number, korean]) => ({
    number: Number(number),
    firstWord: wordsOfLine(korean!)[0],
    fits: !korean!.includes("대박"),
    words: [
      { word: "어제", particles: [] },
      { word: "역에서", particles: [{ text: "에서", does: "tempat", without: "changes", newMeaning: "Payung stasiun." }] },
      { word: "우산을", particles: [{ text: "을", does: "yang dibeli", without: "same", newMeaning: "" }] },
    ],
    verb: { basicForm: "사다", isAdjective: false, form: "샀어요", kind: "past", means: "sudah membeli" },
    others: [
      { form: "살 거예요", kind: "future", means: "akan membeli" },
      { form: "사고 싶어요", kind: "want", means: "ingin membeli" },
    ],
    extra: { text: "에", does: "tujuan" },
    alsoRight: ["역에서 어제 우산을 샀어요."],
  }));
  const text = JSON.stringify({ lines });
  return Response.json({
    content: [{ type: "text", text }],
    stop_reason: "end_turn",
    usage: {
      input_tokens: Math.round(tokensOf(textOf({ schema: body.output_config.format.schema, system: body.system, user }), false)),
      output_tokens: lines.reduce((sum, _line, index) => sum + answerTokens([...user.matchAll(/^\d\. (.+)$/gm)][index]![1]!), 0),
    },
  });
}) as unknown as typeof fetch;

/** Saves after each answer: a stop in the middle loses nothing that was paid. */
async function askAll(isPretend: boolean, limit: number, save: (answers: Saved[]) => void): Promise<Saved[]> {
  const key = isPretend ? "pretend" : keyFromKeychain();
  let tokens = null as Tokens | null;
  let most = 0;
  let isStopped = false;
  /** All tasks have about the same length, so the real number of the requests before is better than the guess. */
  let mostInput = Infinity;
  const claude = new Claude({
    getKey: () => key,
    onUsage: (usage) => (tokens = { input: usage.input_tokens, output: usage.output_tokens }),
    ...(isPretend && { fetch: pretendFetch }),
  });
  const saved: Saved[] = [];
  const spent = () => saved.reduce((sum, { dollars }) => sum + dollars, 0);
  const text = new ClaudeText(
    {
      ask: (question) => {
        most = Math.min(mostFor(question), dollarsOf({ input: mostInput * 1.2, output: question.maxTokens }));
        if (spent() + most > limit) {
          isStopped = true;
          throw new Error(`Stopped before $${limit.toFixed(2)}.`);
        }
        return claude.ask(question);
      },
    },
    TEXT_MODEL,
  );

  for (const { language, lines } of REQUESTS) {
    tokens = null;
    const start = performance.now();
    let problem: string | null = null;
    const answers = await text.writeExercises(lines, language).catch((error: unknown) => {
      problem = error instanceof Error ? error.message : String(error);
      return lines.map(() => null);
    });
    if (isStopped) {
      console.log(`Stopped before $${limit.toFixed(2)}, after ${saved.length} of ${REQUESTS.length} requests.`);
      break;
    }
    if (tokens) {
      mostInput = Math.max(Number.isFinite(mostInput) ? mostInput : 0, tokens.input);
    }
    saved.push({
      language,
      korean: lines.map(({ korean }) => korean),
      answers,
      problem,
      tokens,
      // Without an answer nobody knows the cost, so the most that it can be counts.
      dollars: tokens ? dollarsOf(tokens) : most,
      seconds: (performance.now() - start) / 1000,
    });
    save(saved);
    console.log(`Request ${saved.length}, ${lines.length} lines: ${costOf(saved.at(-1)!)}`);
  }
  return saved;
}

const costOf = ({ dollars, seconds, tokens }: Saved) =>
  `$${dollars.toFixed(4)}, ${seconds.toFixed(1)} s, ` +
  (tokens ? `${tokens.input} tokens in and ${tokens.output} out` : "no answer, so the most that it can cost");

const table = (head: string[], rows: string[][]) => [
  `| ${head.join(" | ")} |`,
  `|${head.map(() => "---").join("|")}|`,
  ...rows.map((row) => `| ${row.join(" | ")} |`),
  "",
];

function showExercise({ alsoRight, basicForm, extra, others, right, words }: Exercise): string[] {
  return [
    `Pieces: ${words.map(({ particles, text }) => [text, ...particles.map((one) => one.text)].join("·")).join("  ")}  **${basicForm}**`,
    "",
    ...table(
      ["Form", "Kind", "It means"],
      [right, ...others].map(({ form, kind, means }, index) => [index === 0 ? `**${form}** (the lesson)` : form, kind, means]),
    ),
    ...table(
      ["Particle", "What it does", "Without it", "Then the line means"],
      [
        ...words.flatMap(({ particles, text }) =>
          particles.map(({ does, text: particle, without }) => [
            `${text}·${particle}`,
            does,
            without?.kind ?? "not asked",
            without?.kind === "changes" ? without.newMeaning : "",
          ]),
        ),
        [`**${extra.text}** (extra)`, extra.does, "", ""],
      ],
    ),
    `Right too: ${alsoRight.map((pieces) => pieces.map(({ kind, text }) => (kind === "word" ? ` ${text}` : text)).join("").trim()).join(" / ") || "none"}`,
    "",
  ];
}

/** In the first run the field `word` had the name `text`. */
const asOfToday = (answer: Record<string, unknown>) => ({
  ...answer,
  words: (answer.words as Array<{ text?: string; word?: string }>).map((one) => ({ word: one.text, ...one })),
});

/** The page to read. The checks run here again, so that a changed check also counts for old answers. */
function showAll(saved: Saved[], title: string): string {
  const out: string[] = [];
  const surprises: string[] = [];
  const particles: string[] = [];
  let asExpected = 0;
  let withParticle = 0;
  let passed = 0;
  let number = 0;
  const parts = saved.flatMap((request, index) => {
    const { answers, korean, language, problem } = request;
    return [
      `*Request ${index + 1}: ${costOf(request)}*`,
      "",
      ...(problem ? [`**${problem}**`, ""] : []),
      ...korean.flatMap((text, place) => {
        const line = LINES[language].find((one) => one.korean === text);
        if (!line) {
          throw new Error("The answers are for other lines than the ones of today.");
        }
        number += 1;
        const head = [`## ${number}. ${text}`, "", line.meaning, "", `What is hard: ${line.hard}`, ""];
        const answer = answers[place];
        if (!canBeExercise(text)) {
          out.push(`${number} (Sona)`);
          return [...head, "**Left out by Sona, before Claude.**", ""];
        }
        if (!answer) {
          out.push(`${number} (no answer)`);
          return [...head, "**No answer.**", ""];
        }
        const result = checkExercise({ ...line, language }, asOfToday(answer));
        if ("exercise" in result) {
          passed += 1;
          const { extra, others } = result.exercise;
          const wrong = [...others.map(({ kind }) => String(kind)), extra.text].filter((one) => line.not?.includes(one));
          if (wrong.length > 0 || line.isOut) {
            surprises.push(`${number} (${line.isOut ? "not left out" : wrong.join(", ")})`);
          }
          if (line.without) {
            withParticle += 1;
            const others = result.exercise.words
              .flatMap((word) => word.particles)
              .flatMap(({ text, without }) => {
                const kinds = line.without![text];
                return kinds && without && !kinds.includes(without.kind) ? [`${text} is ${without.kind}, not ${kinds.join(" or ")}`] : [];
              });
            asExpected += others.length === 0 ? 1 : 0;
            particles.push(...others.map((one) => `${number} (${one})`));
          }
          return [...head, ...showExercise(result.exercise)];
        }
        out.push(`${number} (${"failedCheck" in result ? `check ${result.failedCheck}` : "Claude"})`);
        return "failedCheck" in result
          ? [...head, `**Left out by check ${result.failedCheck}.**`, "", "```json", JSON.stringify(answer, null, 1), "```", ""]
          : [...head, "**Claude says that it does not fit.**", ""];
      }),
    ];
  });
  const dollars = saved.reduce((sum, one) => sum + one.dollars, 0);
  return [
    `# ${title}`,
    "",
    `${number} of ${COUNT} invented lines, ${TEXT_MODEL}, $${dollars.toFixed(3)} together.`,
    `Can be used: ${passed}. Left out: ${out.join(", ") || "none"}.`,
    `**Against the list of the spec: ${surprises.join(", ") || "nothing"}.**`,
    `**Without a particle: ${asExpected} of ${withParticle} lines as expected. Others: ${particles.join(", ") || "none"}.**`,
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
const PAID_NAME = /^exercise-.+\.json$/;

/** What the paid runs before this one did cost. Their raw answers are in the same folder. */
function spentBefore(out: string): number {
  const folder = dirname(out);
  return readdirSync(folder)
    .filter((name) => PAID_NAME.test(name))
    .flatMap((name) => JSON.parse(readFileSync(join(folder, name), "utf8")) as Saved[])
    .reduce((sum, { dollars }) => sum + dollars, 0);
}

async function main() {
  const { values } = parseArgs({
    options: {
      paid: { type: "boolean" },
      pretend: { type: "boolean" },
      count: { type: "boolean" },
      first: { type: "boolean" },
      check: { type: "string" },
      most: { type: "string" },
      out: { type: "string" },
    },
  });
  if ([values.paid, values.pretend, values.count, values.check].filter(Boolean).length > 1) {
    throw new Error("Choose one of --count, --pretend, --check and --paid.");
  }
  const most = values.most === undefined ? null : Number(values.most);
  if (most !== null && !(most > 0 && most <= NEVER_MORE)) {
    throw new Error(`--most is an amount in dollars, at most ${NEVER_MORE.toFixed(2)}.`);
  }
  // All of this comes before anything is paid.
  if (values.paid && (most === null || !values.out)) {
    throw new Error("Say the most that it may cost and where the result goes: --most 0.40 --out <file.md>");
  }
  const out = values.out ? checkOut(values.out) : null;
  if (values.paid && !PAID_NAME.test(basename(rawOf(out!)))) {
    throw new Error("The name of a paid page is exercise-<something>.md, so that all runs count together.");
  }
  if (values.paid && spentBefore(out!) + most! > NEVER_MORE) {
    throw new Error(
      `The runs before did cost $${spentBefore(out!).toFixed(3)}, and all together may cost $${NEVER_MORE.toFixed(2)}. Choose a smaller --most.`,
    );
  }

  if (values.paid) {
    // The last request must fit too, when all before it cost as much as in the first run.
    const asked = await questions();
    const expected = asked.slice(0, -1).reduce(
      (sum, question, index) =>
        sum +
        dollarsOf({
          input: tokensOf(textOf(question), false),
          output: REQUESTS[index]!.lines.reduce((all, { korean }) => all + answerTokens(korean), 0),
        }),
      0,
    );
    const needed = expected + mostFor(asked.at(-1)!);
    if (needed > most!) {
      throw new Error(`Only $${most!.toFixed(2)} would stop before the last request. It needs about $${needed.toFixed(2)}.`);
    }
  }
  if (values.count) {
    return countAll();
  }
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
    const worst = (await questions()).reduce((sum, question) => sum + mostFor(question), 0);
    console.log(
      `${COUNT} invented lines in ${REQUESTS.length} requests with ${TEXT_MODEL}. Nothing was sent.\n` +
        `It can never cost more than $${worst.toFixed(2)}.\n` +
        "To count the tokens, free: npm run try-exercise -- --count\n" +
        "To see the page with pretend answers, free: npm run try-exercise -- --pretend\n" +
        "To ask Claude: npm run try-exercise -- --paid --most 0.40 --out <file.md>",
    );
    return;
  }

  const title = values.pretend ? "Pretend answers" : "How Claude prepares lines";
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
