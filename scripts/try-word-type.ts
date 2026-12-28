// Asks Claude what kind of word some common words are, with the real task texts and checks of Sona, and compares each
// answer with the kind and the basic form that is written below for that word.
//
//   npm run try-word-type                               says what it would do. Free
//   npm run try-word-type -- --pretend                  prints pretend answers. Free
//   npm run try-word-type -- --paid --out <file.md>     asks Claude, costs about $0.24, and stops before $0.30
//
// All sentences are made up. Nothing comes from the study data, and nothing is saved in Sona.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";

import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import type { MeaningLanguage } from "../packages/domain/src/content/meaning-language.js";
import {
  checkWordType,
  toWordTypeLine,
  WORD_TYPE_ANSWER,
  type WordKind,
  type WrittenWordType,
} from "../packages/domain/src/content/word-type.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude, type ClaudeQuestion } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-26 at platform.claude.com. */
const PRICE = { input: 2, output: 10 };
const MOST_DOLLARS = 0.3;
const AT_ONCE = 6;
const LANGUAGES: MeaningLanguage[] = ["id", "en"];

interface Word {
  token: string;
  sentence: string;
  meaning: Record<MeaningLanguage, string>;
  kind: WordKind;
  /** More than one when the dictionary has them all. */
  basicForms: string[];
  /** Also with the question for a new word. */
  isFull?: boolean;
}

const word = (
  token: string,
  sentence: string,
  id: string,
  en: string,
  kind: WordKind,
  basicForms: string | string[],
  isFull = false,
): Word => ({ token, sentence, meaning: { id, en }, kind, basicForms: [basicForms].flat(), isFull });

const COMMON = [
  word("바빠요", "요즘 많이 바빠요?", "sibuk", "busy", "adjective", "바쁘다", true),
  word("보러", "주말에 영화 보러 가요.", "untuk menonton", "to watch", "verb", "보다", true),
  word("먹었어요", "아침에 빵을 먹었어요.", "makan", "ate", "verb", "먹다"),
  word("기다릴게요", "역 앞에서 기다릴게요.", "aku akan menunggu", "I will wait", "verb", "기다리다"),
  word("드세요", "할머니, 천천히 드세요.", "silakan makan", "please eat", "verb", ["드시다", "들다"]),
  word("들었어요", "어제 그 소식을 들었어요.", "mendengar", "heard", "verb", "듣다"),
  word("추워요", "오늘은 정말 추워요.", "dingin", "cold", "adjective", "춥다"),
  word("몰라요", "저는 그 사람을 몰라요.", "tidak kenal", "do not know", "verb", "모르다"),
  word("크게", "글씨를 크게 써 주세요.", "besar-besar", "in large letters", "adjective", "크다", true),
  word("예쁜", "예쁜 꽃을 샀어요.", "cantik", "pretty", "adjective", "예쁘다"),
  word("두", "사과 두 개 주세요.", "dua", "two", "number", "두"),
  word("이", "이 책은 재미있어요.", "ini", "this", "determiner", "이"),
  word("새", "새 신발을 신었어요.", "baru", "new", "determiner", "새"),
  word("정말", "이 집 김치는 정말 맛있어요.", "sungguh", "really", "adverb", "정말"),
  word("빨리", "늦었으니까 빨리 와.", "cepat", "quickly", "adverb", "빨리"),
  word("친구를", "버스에서 친구를 만났어요.", "teman", "friend", "noun", "친구"),
  word("학교에", "내일은 학교에 안 가요.", "ke sekolah", "to school", "noun", "학교"),
  word("걸었어요", "한 시간 동안 공원을 걸었어요.", "berjalan kaki", "walked", "verb", "걷다"),
  word("우리", "우리 같이 점심 먹자.", "kita", "we", "pronoun", "우리"),
  word("없어요", "냉장고에 우유가 없어요.", "tidak ada", "there is no", "adjective", "없다"),
];
const SPECIAL = [
  word("네", "네, 알겠습니다.", "ya", "yes", "exclamation", "네"),
  word("학생이에요", "제 동생은 학생이에요.", "adalah siswa", "is a student", "noun", "학생"),
  word("커피요", "저는 따뜻한 커피요.", "kopi", "coffee, please", "noun", "커피"),
  word("저는", "저는 내일 쉬어요.", "saya", "I", "pronoun", "저", true),
  word("지민이가", "지민이가 먼저 왔어요.", "Jimin", "Jimin", "name", "지민"),
  word("서울에서", "언니는 서울에서 일해요.", "di Seoul", "in Seoul", "noun", "서울"),
  word("두시에", "두시에 만나요.", "jam dua", "at two o'clock", "number", "두시"),
  word("시에", "회의는 3시에 시작해요.", "jam", "o'clock", "noun", "시"),
  word("거예요", "내일은 비가 올 거예요.", "akan", "will", "noun", ["거", "것"]),
  word("할거예요", "주말에 청소를 할거예요.", "akan melakukan", "will do", "verb", "하다"),
  word("날", "엄마가 날 불렀어요.", "aku", "me", "pronoun", "나", true),
  word("네가", "네가 먼저 골라.", "kamu", "you", "pronoun", "너", true),
  word("영활", "어제 친구랑 영활 봤어.", "film", "a movie", "noun", "영화", true),
  word("있어요", "책상 위에 책이 있어요.", "ada", "there is", "verb", "있다"),
  word("있어요", "동생은 텔레비전을 보고 있어요.", "sedang", "is watching", "verb", "있다"),
  word("싶어요", "바다에 가고 싶어요.", "ingin", "want to", "adjective", "싶다", true),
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

/** Answers like the Claude API without sending anything. Each word is a noun, so most of them are wrong. */
const pretendFetch = (async (_url: string, init: RequestInit) => {
  const { messages, output_config } = JSON.parse(String(init.body)) as {
    messages: Array<{ content: string }>;
    output_config: { format: { schema: { properties: Record<string, unknown> } } };
  };
  const token = /^Tapped token: (.+)$/m.exec(messages[0]!.content)![1]!;
  const value = Object.fromEntries(
    Object.keys(output_config.format.schema.properties).map((name) => [name, name in WORD_TYPE_ANSWER ? token : "Pretend."]),
  );
  return Response.json({
    content: [{ type: "text", text: JSON.stringify({ ...value, wordKind: "noun", basicMeaning: "pretend" }) }],
    stop_reason: "end_turn",
    usage: { input_tokens: 700, output_tokens: 60 },
  });
}) as unknown as typeof fetch;

/** The longest answer, and more tokens for the question than it can have. */
const mostFor = ({ maxTokens, schema, system, user }: ClaudeQuestion) =>
  (maxTokens * PRICE.output + (system.length + user.length + JSON.stringify(schema).length) * 2 * PRICE.input) / 1_000_000;

async function main() {
  const { values } = parseArgs({
    options: { paid: { type: "boolean" }, pretend: { type: "boolean" }, out: { type: "string" } },
  });
  const words = [...COMMON, ...SPECIAL];
  // The large ones come first: a large one needs more room below the limit.
  const questions = [true, false].flatMap((isFull) =>
    words.filter((one) => !isFull || one.isFull).flatMap((one) => LANGUAGES.map((language) => ({ ...one, isFull, language }))),
  );
  if (values.paid === values.pretend) {
    console.log(
      `${words.length} words, ${questions.length} questions, with ${TEXT_MODEL}. Nothing was sent.\n` +
        `To ask Claude: npm run try-word-type -- --paid --out <file.md>. It stops before $${MOST_DOLLARS}.\n` +
        "To see pretend answers, free: npm run try-word-type -- --pretend",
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

  const key = values.pretend ? "pretend" : keyFromKeychain();
  let paid = 0;
  /** The most that the requests on their way can cost. */
  let open = 0;
  let onTheirWay = 0;
  let sent = 0;

  /** One Claude for each request, so the use of two at the same time never mixes. */
  const makeText = () => {
    let used: number | null = null;
    const claude = new Claude({
      getKey: () => key,
      onUsage: ({ input_tokens, output_tokens }) => {
        used = (input_tokens * PRICE.input + output_tokens * PRICE.output) / 1_000_000;
      },
      ...(values.pretend && { fetch: pretendFetch }),
    });
    return new ClaudeText(
      {
        ask: async (question) => {
          const most = mostFor(question);
          // The ones on their way nearly always cost less, so wait for them before it stops.
          while (onTheirWay > 0 && paid + open + most > MOST_DOLLARS) {
            await new Promise((go) => setTimeout(go, 50));
          }
          if (paid + most > MOST_DOLLARS) {
            throw new Error(`Not sent, it could go over $${MOST_DOLLARS}.`);
          }
          open += most;
          onTheirWay += 1;
          sent += 1;
          try {
            return await claude.ask(question);
          } finally {
            open -= most;
            onTheirWay -= 1;
            // Without an answer nobody knows the cost, so the most that it can be counts.
            paid += used ?? most;
          }
        },
      },
      TEXT_MODEL,
    );
  };

  const rows: string[] = [];
  const counts = { right: 0, wrong: 0, "no line": 0, "no answer": 0 };
  async function askOne({ basicForms, isFull, kind, language, meaning, sentence, token }: (typeof questions)[number], index: number) {
    const request = { token, sentenceContext: sentence, language };
    const row = (result: keyof typeof counts, line: string, said: string) => {
      counts[result] += 1;
      rows[index] = `| ${result === "right" ? "" : `**${result}**`} | ${token} | ${sentence} | ${line} | ${said} | ${kind}, ${basicForms.join(" or ")} | ${isFull ? "full" : "small"} |`;
    };
    try {
      let written: WrittenWordType;
      let shown = meaning[language];
      if (isFull) {
        const answer = await makeText().lookupWord({ ...request, canonicalForm: token });
        written = JSON.parse(answer.responseJson) as WrittenWordType;
        shown = answer.meaning;
      } else {
        written = await makeText().writeWordType({ ...request, meaning: shown });
      }
      const said = `${written.wordKind}, ${written.basicForm} (${written.basicMeaning})`;
      const type = checkWordType(token, written, language);
      if (!type) {
        row("no line", "", said);
        return;
      }
      const { from, kindName, meaning: inBrackets } = toWordTypeLine(type, { token, meaning: shown, language });
      const line = `${kindName}${from ? `, ${from.word} ${from.basicForm}` : ""}${inBrackets ? ` (${inBrackets})` : ""}`;
      row(type.kind === kind && basicForms.includes(type.basicForm) ? "right" : "wrong", `${shown}: ${line}`, said);
    } catch (error) {
      row("no answer", "", error instanceof Error ? error.message : String(error));
    }
  }

  const sumUp = () =>
    `${Object.entries(counts).map(([name, count]) => `${count} ${name}`).join(", ")}. ` +
    `${values.pretend ? "Nothing was paid. It would be" : "Paid:"} about $${paid.toFixed(3)}, ${sent} requests.`;
  const makePage = () =>
    [
      "# The kinds of words of Claude",
      "",
      `Common words in invented sentences, ${TEXT_MODEL}.${values.pretend ? " **Pretend answers.**" : ""}`,
      "",
      "| | Word | Sentence | Meaning and line | Claude said | Expected | Question |",
      "|---|---|---|---|---|---|---|",
      ...rows.filter(Boolean),
      "",
      sumUp(),
    ].join("\n");

  const waiting = questions.map((question, index) => ({ question, index }));
  await Promise.all(
    Array.from({ length: AT_ONCE }, async () => {
      for (let next = waiting.shift(); next; next = waiting.shift()) {
        await askOne(next.question, next.index);
        if (values.out) {
          // After each answer, so a stop in the middle loses nothing that was paid.
          writeFileSync(values.out, `${makePage()}\n`);
        }
      }
    }),
  );
  console.log(values.out ? sumUp() : makePage());
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
