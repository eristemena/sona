import { afterEach, beforeEach, expect, it } from "vitest";

import { deleteWrongTone, findWrongTone } from "../../apps/server/src/wrong-tone.js";
import { SqliteLineBreakdownRepository } from "../../packages/data/src/sqlite/line-breakdown-repository.js";
import { BOUGHT, createExerciseServer } from "../setup/exercise-server.js";

type Server = Awaited<ReturnType<typeof createExerciseServer>>;
let server: Server;
beforeEach(async () => void (server = await createExerciseServer()));
afterEach(() => server.close());

// Invented. The first line of BOUGHT becomes a wrong one, with its exercise.
const WRONG = { ...BOUGHT[0]!, meaning: "Hari ini aku beli payung." };
/** A line that a person saw. */
const EXPECTED = { ordinal: 1, words: ["ngapain", "kakak-kakak"] };
const GROUP = "여러분, 지금 뭐 하세요?";
const table = (name: string) => server.database.prepare(`SELECT * FROM ${name} ORDER BY rowid`).all() as Array<Record<string, any>>;

function fill() {
  // A round has 5 lines, so all of them are in it.
  const ids = server.readyLines([WRONG, ...BOUGHT.slice(1, 5)]);
  const others = server.lesson([GROUP, "야, 너 뭐 해?", "저는 안 가요."]);
  const mean = (id: string, korean: string, indonesian: string) =>
    server.database
      .prepare("INSERT INTO line_indonesian (block_id, korean, indonesian, model_id, created_at) VALUES (?, ?, ?, 'm', 1)")
      .run(id, korean, indonesian);
  mean(others[0]!, GROUP, "Kakak-kakak lagi ngapain?");
  mean(others[1]!, "야, 너 뭐 해?", "Eh, kamu lagi ngapain?");
  // The Indonesian of an old text. It never shows.
  mean(others[2]!, "저는 못 가요.", "Aku nggak bisa pergi.");
  const { korean, meaning } = WRONG;
  new SqliteLineBreakdownRepository(server.database).save(ids[0]!, { korean, meaning }, "id", { isGood: false } as never, "m");
  return { ids, others };
}

it("counts the lines that Sona would refuse today, and says no text", () => {
  fill();
  const found = findWrongTone(server.database, EXPECTED);
  expect(found).toEqual({
    lines: 2, lessons: 2, exercises: 1, breakdowns: 1, inOpenRound: 0, dollars: 0.04, hasExpected: true, fingerprint: expect.stringMatching(/^[0-9a-f]{12}$/),
  });
  expect(findWrongTone(server.database, { ...EXPECTED, ordinal: 2 }).hasExpected).toBe(false);
  expect(findWrongTone(server.database, { ...EXPECTED, words: ["ngapain", "gimana"] }).hasExpected).toBe(false);
});

it("deletes exactly them with their exercises, and an open round goes on without that line", async () => {
  const { ids, others } = fill();
  const round = await server.open();
  await server.settle();
  expect(round.lines.map(({ meaning }: any) => meaning)).toContain(WRONG.meaning);
  const before = { meanings: table("line_indonesian"), exercises: table("line_exercises"), rest: ["content_blocks", "line_breakdowns", "exercise_rounds", "exposure_log", "review_cards", "line_english"].map(table) };

  const { fingerprint, inOpenRound } = findWrongTone(server.database, EXPECTED);
  expect(inOpenRound).toBe(1);
  deleteWrongTone(server.database, EXPECTED, fingerprint);

  expect(table("line_indonesian")).toEqual(before.meanings.filter(({ block_id }) => block_id !== ids[0] && block_id !== others[0]));
  expect(table("line_exercises")).toEqual(before.exercises.filter(({ meaning }) => meaning !== WRONG.meaning));
  expect(["content_blocks", "line_breakdowns", "exercise_rounds", "exposure_log", "review_cards", "line_english"].map(table)).toEqual(before.rest);
  expect(findWrongTone(server.database, EXPECTED)).toMatchObject({ lines: 0, exercises: 0 });

  const now = await server.open();
  expect(now.id).toBe(round.id);
  expect(now.lines.map(({ id }: any) => id)).toEqual(round.lines.filter(({ meaning }: any) => meaning !== WRONG.meaning).map(({ id }: any) => id));
});

it("deletes nothing when a line changed since the count, or when the expected line is not there", () => {
  const { ids } = fill();
  const { fingerprint } = findWrongTone(server.database, EXPECTED);
  expect(() => deleteWrongTone(server.database, { ...EXPECTED, ordinal: 7 }, fingerprint)).toThrow("The expected line is not among them");
  server.database.prepare("UPDATE line_indonesian SET indonesian = 'Aku beli payung.' WHERE block_id = ?").run(ids[0]);
  const before = table("line_indonesian");
  expect(() => deleteWrongTone(server.database, EXPECTED, fingerprint)).toThrow("Count again");
  expect(table("line_indonesian")).toEqual(before);
});
