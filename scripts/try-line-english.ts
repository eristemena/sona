// Makes the English of invented lessons, with the real prompt and checks of Sona, and prints it, so a person can read
// if it is good.
//
//   npm run try-line-english                 says what it would do. Free
//   npm run try-line-english -- --pretend    prints pretend English. Free
//   npm run try-line-english -- --paid       asks Claude. Costs about $0.06 to $0.10, and stops before $0.30
//
// All lines are made up. Nothing comes from the study data, and nothing is saved.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

import { createSqliteConnection } from "../packages/data/src/sqlite/connection.js";
import { SqliteLineTextRepository } from "../packages/data/src/sqlite/line-text-repository.js";
import { runShellMigrations } from "../packages/data/src/sqlite/migrations/run-migrations.js";
import { TEXT_MODEL } from "../packages/domain/src/content/generation-request.js";
import { LineTextService } from "../packages/services/src/content/line-text-service.js";
import { ClaudeText } from "../packages/services/src/providers/claude-text.js";
import { Claude } from "../packages/services/src/providers/claude.js";

/** Dollars for one million tokens of claude-sonnet-5-6. Checked on 2026-12-26 at platform.claude.com. */
const PRICE = { input: 2, output: 10 };
const MOST_DOLLARS = 0.3;
/** More than one request can cost: its longest answer, and a long question. */
const MOST_FOR_ONE = 0.07;

/** Two neighbours start with the same word, 저는. There is an English line, a quote, and one with a person left out. */
const RAIN = [
  "아침부터 비가 많이 왔어요.",
  "저는 우산을 집에 두고 왔어요.",
  "저는 버스 정류장까지 뛰어갔어요.",
  "Oh no, not again!",
  "옷이 다 젖었어요.",
  "그때 같은 반 친구가 왔어요.",
  "\"같이 쓸래?\" 하고 물었어요.",
  "고맙다고 했어요.",
  "우리는 천천히 걸으면서 이야기했어요.",
  "내일은 꼭 우산을 가져갈 거예요.",
];
const MARKET = [
  "토요일마다 할머니와 시장에 가요.",
  "시장은 집에서 가까워요.",
  "할머니는 생선 가게 아저씨를 잘 아세요.",
  "아저씨가 늘 하나 더 주세요.",
  "오늘은 과일이 비쌌어요.",
  "그래서 사과만 조금 샀어요.",
  "저는 떡볶이가 먹고 싶었어요.",
  "할머니가 웃으면서 돈을 주셨어요.",
  "생각보다 매웠어요.",
  "물을 두 병이나 마셨어요.",
  "집에 오는 길에 강아지를 만났어요.",
  "꼬리를 흔들면서 따라왔어요.",
  "주인이 없는 것 같았어요.",
  "할머니가 안 된다고 하셨어요.",
  "그래도 자꾸 생각이 나요.",
];
const TRIP = [
  "지난달에 부산으로 여행을 갔어요.",
  "기차 안에서 도시락을 먹었어요.",
  "창밖으로 산이 보였어요.",
  "세 시간쯤 걸렸어요.",
  "바다 냄새가 났어요.",
  "숙소는 생각보다 작았지만 깨끗했어요.",
  "짐을 놓고 바로 나갔어요.",
  "바람이 너무 세서 모자가 날아갔어요.",
  "어떤 아이가 주워 줬어요.",
  "저녁에는 조개를 구워 먹었어요.",
  "밤바다를 보면서 커피를 마셨어요.",
  "언니는 벌써 자고 있었어요.",
  "다음 날에는 일찍 일어났어요.",
  "해가 뜨는 걸 보고 싶었거든요.",
  "그런데 구름이 많아서 못 봤어요.",
];
/** The same lines again with a time in front, for a lesson of 60 lines. */
const again = (lines: string[], times: string[]) => times.flatMap((time) => lines.map((line) => `${time} ${line}`));

const LESSONS = [
  { name: "10 lines", lines: RAIN },
  { name: "30 lines", lines: [...MARKET, ...TRIP] },
  { name: "60 lines", lines: again(TRIP, ["그날", "작년에도", "아마", "사실"]) },
];
const CHANGED = { place: 4, korean: "신발까지 다 젖어 버렸어요." };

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
  const { messages } = JSON.parse(String(init.body)) as { messages: Array<{ content: string }> };
  const lines = [...messages[0]!.content.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, korean]) => ({
    number: Number(number),
    firstWord: korean!.match(/[\p{L}\p{N}]+/u)![0],
    english: `Pretend English ${number}.`,
  }));
  return Response.json({
    content: [{ type: "text", text: JSON.stringify({ lines }) }],
    stop_reason: "end_turn",
    usage: { input_tokens: 400 + lines.length * 25, output_tokens: lines.length * 35 },
  });
}) as unknown as typeof fetch;

async function main() {
  const { values } = parseArgs({ options: { paid: { type: "boolean" }, pretend: { type: "boolean" } } });
  if (values.paid === values.pretend) {
    console.log(
      `${LESSONS.map(({ name }) => name).join(", ")} and one changed line, with ${TEXT_MODEL}. Nothing was sent.\n` +
        `To ask Claude: npm run try-line-english -- --paid. It stops before $${MOST_DOLLARS}.\n` +
        "To see pretend English, free: npm run try-line-english -- --pretend",
    );
    return;
  }

  const key = values.pretend ? "pretend" : keyFromKeychain();
  let dollars = 0;
  let requests = 0;
  /** Requests that run now. Their cost is not known yet, so the most that they can cost counts. */
  let running = 0;
  const claude = new Claude({
    getKey: () => key,
    countPaidCall: () => {
      if (dollars + (running + 1) * MOST_FOR_ONE > MOST_DOLLARS) {
        throw new Error(`Stopped before $${MOST_DOLLARS}.`);
      }
      requests += 1;
      running += 1;
    },
    onUsage: ({ input_tokens, output_tokens }) => {
      running -= 1;
      dollars += (input_tokens * PRICE.input + output_tokens * PRICE.output) / 1_000_000;
      console.log(`  ${input_tokens} tokens in, ${output_tokens} out`);
    },
    ...(values.pretend && { fetch: pretendFetch }),
  });

  // In memory, with the real rules for what is saved.
  const database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  const service = new LineTextService({
    repository: new SqliteLineTextRepository(database),
    text: new ClaudeText(claude, TEXT_MODEL),
  });
  const insert = database.prepare(
    `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
     VALUES (?, ?, ?, ?, 1, 'article', 1)`,
  );

  /** One tap on the English of this line. */
  async function tap(name: string, blockId: string) {
    console.log(`\n${name}`);
    const before = { dollars, requests, time: performance.now() };
    const seconds = () => ((performance.now() - before.time) / 1000).toFixed(1);
    let shown = "";
    const lines = await service.ensure(blockId).then(
      (found) => ((shown = `The line shows after ${seconds()} s`), found),
      (error: unknown) => ((shown = `NOT SHOWN after ${seconds()} s: ${error instanceof Error ? error.message : error}`), []),
    );
    await service.whenDone();
    console.log(
      `  ${shown}, all after ${seconds()} s. ${requests - before.requests} requests, about $${(dollars - before.dollars).toFixed(4)}`,
    );
    return lines;
  }

  for (const [index, { lines, name }] of LESSONS.entries()) {
    const id = `l${index}`;
    database
      .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, 'x', 'x', ?, 'x', 'x', 1)")
      .run(id, name, id);
    lines.forEach((korean, place) => insert.run(`${id}-${place}`, id, place + 1, korean));
    await tap(name, `${id}-0`);
    print(id);
  }

  const changed = `l0-${CHANGED.place}`;
  database.prepare("UPDATE content_blocks SET korean = ? WHERE id = ?").run(CHANGED.korean, changed);
  const lines = await tap("One changed line", changed);
  const line = lines.find(({ blockId }) => blockId === changed);
  console.log(`  ${CHANGED.korean}  ${line?.text ?? "NOT SAVED"}`);
  database.close();
  console.log(values.pretend ? "\nNothing was paid." : `\nPaid: about $${dollars.toFixed(3)}, ${requests} requests`);

  function print(lessonId: string) {
    const rows = database
      .prepare(
        `SELECT content_blocks.korean, english FROM content_blocks LEFT JOIN line_english ON block_id = id
         WHERE content_item_id = ? ORDER BY sentence_ordinal`,
      )
      .all(lessonId) as Array<{ korean: string; english: string | null }>;
    rows.forEach(({ english, korean }, place) => console.log(`  ${place + 1}. ${korean}  ${english ?? "NOT SAVED"}`));
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
