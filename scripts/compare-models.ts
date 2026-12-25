// Asks two Claude models the same 24 questions, with the real prompts of Sona,
// and makes one page to choose the better answers without seeing the names.
//
//   npm run compare-models                 says what it would do. Free
//   npm run compare-models -- --pretend    makes a page with pretend answers. Free
//   npm run compare-models -- --paid       asks Claude. Costs about $0.30, and stops at $1
//                          [--to <file>]   another place for the page
//
// All topics and sentences are made up. Nothing comes from the study data.
import { spawnSync } from "node:child_process";
import { randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import { ClaudeError } from "../packages/services/src/providers/claude-error.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude } from "../packages/services/src/providers/claude.js";
import { comparisonPage, type Answer, type Question } from "./compare-page.js";

/** Dollars for one million tokens. Checked on 2026-12-25 at platform.claude.com. */
const MODELS = [
  { id: "claude-haiku-5-5", name: "Claude Haiku 5.5", input: 0.1, output: 0.5 },
  { id: "claude-sonnet-5-6", name: "Claude Sonnet 5.6", input: 2, output: 10 },
];
const MOST_DOLLARS = 1;
const AT_THE_SAME_TIME = 4;

const LESSONS = [
  { topic: "buying fruit at a market", sentenceCount: 6, difficulty: 1 },
  { topic: "a day when everything goes wrong at work", sentenceCount: 6, difficulty: 2 },
  { topic: "talking with an old friend about moving to the countryside", sentenceCount: 6, difficulty: 2 },
  { topic: "whether cities should have fewer cars", sentenceCount: 6, difficulty: 3 },
] as const;

const DIFFICULTY_CHECKS = [
  {
    topic: "the weather",
    requestedDifficulty: 1,
    sentences: ["오늘은 비가 와요.", "내일은 날씨가 좋아요.", "저는 겨울을 좋아해요."],
  },
  {
    topic: "the weather",
    requestedDifficulty: 1,
    sentences: [
      "기후 변화로 인해 집중 호우의 빈도가 눈에 띄게 증가하고 있다.",
      "기상청은 이례적인 한파가 당분간 지속될 것으로 내다봤다.",
      "이에 따라 취약 계층에 대한 대책 마련이 시급하다는 지적이 나온다.",
    ],
  },
  {
    topic: "cooking at home",
    requestedDifficulty: 2,
    sentences: [
      "양파를 볶다가 물을 조금 넣으면 타지 않아요.",
      "어제 남은 밥이 있어서 볶음밥을 해 먹기로 했어요.",
      "간이 싱거우면 간장을 조금 더 넣어 보세요.",
    ],
  },
  {
    topic: "cooking at home",
    requestedDifficulty: 3,
    sentences: ["저는 밥을 먹어요.", "물이 있어요.", "이것은 사과예요."],
  },
] as const;

const WORDS = [
  ["가게 문이 닫혀 있어서 그냥 돌아왔어요.", "닫혀"],
  ["동생이 숙제를 하다가 잠이 들었어요.", "들었어요"],
  ["그 영화는 생각보다 별로였어요.", "별로였어요"],
  ["눈이 와서 길이 많이 미끄러워요.", "눈이"],
  ["할머니께서 손을 꼭 잡아 주셨어요.", "꼭"],
  ["이 식당은 손님이 많아서 항상 기다려야 돼요.", "돼요"],
  ["말이 나온 김에 지금 예약할까요?", "김에"],
  ["친구가 이사를 간다길래 도와주러 갔어요.", "간다길래"],
] as const;

const GRAMMAR = [
  ["비가 올 것 같으니까 우산을 가져가세요.", "같으니까"],
  ["아무리 바빠도 아침은 꼭 먹어요.", "바빠도"],
  ["버스를 놓치는 바람에 회의에 늦었어요.", "바람에"],
  ["문을 열자마자 고양이가 뛰어나왔어요.", "열자마자"],
  ["그 일은 제가 할 수밖에 없었어요.", "수밖에"],
  ["선생님께 여쭤보는 게 좋겠어요.", "여쭤보는"],
  ["커피를 마시면 마실수록 잠이 안 와요.", "마실수록"],
  ["하마터면 지갑을 잃어버릴 뻔했어요.", "뻔했어요"],
] as const;

type Lines = Answer["lines"];
type Work = { question: Question; ask: (text: ClaudeText) => Promise<Lines> };

const explain = (kind: "Word" | "Grammar", [sentenceContext, token]: readonly [string, string]): Work => ({
  question: { kind, title: token, about: [sentenceContext] },
  ask: async (text) => {
    const request = { sentenceContext, token, canonicalForm: token };
    const found = await (kind === "Word" ? text.lookupWord(request) : text.explainGrammar(request));
    const lines: Lines = [
      ["Meaning", found.meaning],
      ["Pattern", found.pattern],
      ["Register", found.register],
      ["Romanization", found.romanization],
      ["Sentence", found.sentenceTranslation],
    ];
    return found.grammarExplanation ? [...lines, ["Explanation", found.grammarExplanation]] : lines;
  },
});

const WORK: Work[] = [
  ...LESSONS.map((lesson): Work => ({
    question: {
      kind: "Lesson",
      title: lesson.topic,
      about: [`${lesson.sentenceCount} sentences, level ${lesson.difficulty} of 3`],
    },
    ask: async (text) =>
      (await text.generateSentences(lesson)).sentences.map((sentence, index) => [String(index + 1), sentence]),
  })),
  ...DIFFICULTY_CHECKS.map((check): Work => ({
    question: {
      kind: "Difficulty check",
      title: `Is this level ${check.requestedDifficulty} of 3? Topic: ${check.topic}`,
      about: [...check.sentences],
    },
    ask: async (text) => {
      const result = await text.validateDifficulty({ ...check, sentences: [...check.sentences] });
      return [
        ["Result", result.validationOutcome],
        ["Level", String(result.validatedDifficulty ?? "none")],
        ["Why", result.explanation],
      ];
    },
  })),
  ...WORDS.map((one) => explain("Word", one)),
  ...GRAMMAR.map((one) => explain("Grammar", one)),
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

/** Answers like the Claude API without sending anything. Only to look at the page. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const { output_config } = JSON.parse(String(init.body)) as {
    output_config: { format: { schema: { properties: Record<string, unknown> } } };
  };
  await new Promise((resolve) => setTimeout(resolve, randomInt(20, 200)));
  const value: Record<string, unknown> = {};
  for (const name of Object.keys(output_config.format.schema.properties)) {
    value[name] = `Pretend ${name} </script> <b>&amp;</b>. ${"It has some more text. ".repeat(randomInt(0, 5))}`;
  }
  if ("sentences" in value) value.sentences = Array(6).fill("이것은 연습용 문장이에요.");
  if ("validationOutcome" in value) {
    Object.assign(value, { validationOutcome: "accepted", validatedDifficulty: randomInt(1, 4) });
  }
  return Response.json({
    content: [{ type: "text", text: JSON.stringify(value) }],
    stop_reason: randomInt(12) ? "end_turn" : "refusal",
    usage: { input_tokens: 500, output_tokens: 300 },
  });
}) as unknown as typeof fetch;

async function main() {
  const { values } = parseArgs({
    options: { paid: { type: "boolean" }, pretend: { type: "boolean" }, to: { type: "string" } },
  });
  if (values.paid === values.pretend) {
    console.log(
      `${WORK.length} questions to ${MODELS.map(({ name }) => name).join(" and ")}. Nothing was sent.\n` +
        `To ask Claude, for about $0.30: npm run compare-models -- --paid. It stops at $${MOST_DOLLARS}.\n` +
        "To see a page with pretend answers, free: npm run compare-models -- --pretend",
    );
    return;
  }

  const key = values.pretend ? "pretend" : keyFromKeychain();
  if (values.paid) {
    for (const { id } of MODELS) await new Claude({ getKey: () => key }).checkKey(id);
  }

  let dollars = 0;
  let stop: string | null = null;
  const askOne = async (work: Work, model: (typeof MODELS)[number]): Promise<Answer> => {
    const start = performance.now();
    let used = 0;
    const claude = new Claude({
      getKey: () => key,
      countPaidCall: () => {
        if (dollars >= MOST_DOLLARS) stop = `Stopped at $${MOST_DOLLARS}.`;
        if (stop) throw new Error(stop);
      },
      onUsage: ({ input_tokens, output_tokens }) => {
        const price = (input_tokens * model.input + output_tokens * model.output) / 1_000_000;
        used += price;
        dollars += price;
      },
      ...(values.pretend && { fetch: pretendFetch }),
    });

    let lines: Lines = [];
    let failure: string | null = null;
    try {
      lines = await work.ask(new ClaudeText(claude, model.id));
    } catch (error) {
      failure = error instanceof Error ? error.message : "Unknown reason.";
      // These do not go away with the next question.
      if (error instanceof ClaudeError && ["refused", "no-credit", "limit-reached"].includes(error.reason)) {
        stop = failure;
      }
    }
    return { model: model.id, lines, failure, seconds: (performance.now() - start) / 1000, dollars: used };
  };

  const questions: Array<Question & { answers: Answer[] }> = [];
  for (let start = 0; start < WORK.length && !stop; start += AT_THE_SAME_TIME) {
    questions.push(
      ...(await Promise.all(
        WORK.slice(start, start + AT_THE_SAME_TIME).map(async (work) => {
          const answers = await Promise.all(MODELS.map((model) => askOne(work, model)));
          // Mixed again for each question, so a place says nothing about the model.
          return { ...work.question, answers: randomInt(2) ? answers.reverse() : answers };
        }),
      )),
    );
    console.log(`${questions.length} of ${WORK.length}`);
  }

  console.log(values.pretend ? "Nothing was paid." : `Paid: about $${dollars.toFixed(3)}`);
  if (stop) {
    throw new Error(`${stop} There is no page.`);
  }
  const time = new Date().toISOString().slice(0, 16).replace(/[-:]/g, "").replace("T", "-");
  const file = path.resolve(values.to ?? path.join(homedir(), "Downloads", `sona-comparison-${time}.html`));
  writeFileSync(file, comparisonPage(questions, MODELS), { mode: 0o600 });
  console.log(`Open this page: ${file}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
