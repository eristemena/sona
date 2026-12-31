import { readdirSync, rmSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createListenServer, LINES } from "../setup/listen.js";

const FIVE = LINES.slice(0, 5);
const OTHERS = LINES.slice(5, 10);

let server: Awaited<ReturnType<typeof createListenServer>>;
const askClaude = vi.fn(async () => {
  throw new Error("Nobody may ask Claude.");
});
beforeEach(async () => {
  askClaude.mockClear();
  server = await createListenServer({
    services: { getTextKey: () => "test", claude: { fetch: askClaude as unknown as typeof fetch } },
  });
});
afterEach(() => server.close());

const result = async (method: string, input?: unknown) => (await server.post(method, input)).json().result;
/** As a page that opens. */
const open = (without: string[] = [], language?: "en" | "id") => result("listen/getRound", { without, ...(language && { language }) });
const goTo = (round: string, line: string | null, isShown = false) => server.post("listen/goTo", { round, line, isShown });
const today = () => result("shell/getHomeDashboard");
const run = (sql: string, ...values: unknown[]) => server.database.prepare(sql).run(...values);
const row = () => server.tables().listen_rounds;
const idsOf = (round: any): string[] => round.lines.map(({ blockId }: any) => blockId);
const koreanOf = (round: any): string[] => round.lines.map(({ korean }: any) => korean);
const edit = (blockId: string, korean: string) => run("UPDATE content_blocks SET korean = ? WHERE id = ?", korean, blockId);
const remove = (blockId: string) => run("DELETE FROM content_blocks WHERE id = ?", blockId);
const removeClips = () => {
  for (const file of readdirSync(server.audioDirectory)) rmSync(path.join(server.audioDirectory, file));
};

/** A round at its third line. */
async function atThird(isShown = false) {
  await server.heardLesson(FIVE);
  const round = await open();
  await goTo(round.id, idsOf(round)[2]!, isShown);
  return round;
}

describe("the open round", () => {
  it("starts at its first line, which nobody saw", async () => {
    await server.heardLesson(FIVE);
    const round = await open();
    expect(round).toMatchObject({ id: expect.any(String), place: 0, isShown: false });
    expect(await open()).toEqual(round);
  });

  it.each([
    ["before its line is there", false],
    ["with its line", true],
  ])("is there again at the same line, %s", async (_name, isShown) => {
    const round = await atThird(isShown);
    expect(await open()).toEqual({ ...round, place: 2, isShown });
  });

  it("the next line is not shown yet", async () => {
    const round = await atThird(true);
    await goTo(round.id, idsOf(round)[3]!);
    expect(await open()).toMatchObject({ id: round.id, place: 3, isShown: false });
  });

  it("waits at the last line until Finish, and then a new one starts", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    const round = await open();
    await goTo(round.id, idsOf(round)[4]!, true);
    expect(await open()).toMatchObject({ id: round.id, place: 4, isShown: true });
    await goTo(round.id, null);
    const next = await open();
    expect(next).toMatchObject({ place: 0, isShown: false });
    expect(next.id).not.toBe(round.id);
  });

  it("does not come again when Finish did not arrive", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    const round = await open();
    await goTo(round.id, idsOf(round)[4]!, true);
    const next = await open(idsOf(round));
    expect(next.id).not.toBe(round.id);
    expect(next.place).toBe(0);
    expect(koreanOf(next).filter((korean) => koreanOf(round).includes(korean))).toEqual([]);
  });

  it("only goes forward, also when the steps arrive in the wrong order", async () => {
    const round = await atThird(true);
    const [first, , third] = idsOf(round);
    for (const [line, isShown] of [[third, false], [first, true], [first, false]] as const) {
      expect((await goTo(round.id, line!, isShown)).statusCode).toBe(200);
      expect(await open()).toMatchObject({ place: 2, isShown: true });
    }
    await goTo(round.id, null);
    await goTo(round.id, third!, true);
    expect((await today()).waitingListenRound).toBeNull();
  });

  it("is not changed by a page of another round, or by a line that is not in it", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    const old = await open();
    await goTo(old.id, null);
    const round = await open();
    const before = row();
    await goTo(old.id, idsOf(old)[3]!, true);
    await goTo(old.id, null);
    await goTo(round.id, idsOf(old)[3]!, true);
    expect(row()).toEqual(before);
  });

  it("changes only its own table, and asks nobody", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    const others = () => ({ ...server.tables(), listen_rounds: null });
    const before = others();
    const round = await open();
    for (const id of idsOf(round)) {
      await goTo(round.id, id);
      await goTo(round.id, id, true);
    }
    await goTo(round.id, null);
    await open(idsOf(round));
    expect(row()).toHaveLength(1);
    expect(others()).toEqual(before);
    expect(server.speak).not.toHaveBeenCalled();
    expect(askClaude).not.toHaveBeenCalled();
  });

  it.each([
    ["no round", { line: null, isShown: false }],
    ["no line", { round: "r", isShown: false }],
    ["no word about the line", { round: "r", line: null }],
  ])("a step with %s is refused", async (_name, input) => {
    expect((await server.post("listen/goTo", input)).statusCode).toBe(400);
  });
});

describe("while the round waits", () => {
  it("the speed changes: the same lines at the same place, also without a clip, and none is made", async () => {
    const round = await atThird();
    const third = round.lines[2];
    await server.say(third.blockId, "normal");
    server.speak.mockClear();
    await server.post("settings/saveReadingPreferences", { speed: "normal" });
    const again = await open();
    expect(again).toMatchObject({ id: round.id, speed: "normal", place: 2 });
    expect(idsOf(again)).toEqual(idsOf(round));
    expect(again.lines.map(({ clip }: any) => clip?.state ?? null)).toEqual([null, null, "ready", null, null]);
    expect((await today()).waitingListenRound).toEqual({ line: 3, lineCount: 5 });
    expect(server.speak).not.toHaveBeenCalled();
    // The tap makes it.
    expect((await server.clip(idsOf(again)[3]!, koreanOf(again)[3]!, "normal")).state).toBe("ready");
  });

  it("the clips are gone: the lines stay", async () => {
    const round = await atThird();
    removeClips();
    const again = await open();
    expect(again).toMatchObject({ id: round.id, place: 2, lines: Array(5).fill({ clip: null }) });
    expect(await today()).toMatchObject({ hasLinesToBuild: false, waitingListenRound: { line: 3, lineCount: 5 } });
    expect(server.speak).not.toHaveBeenCalled();
  });

  const leave: Array<[string, (blockId: string) => unknown]> = [
    ["is changed", (blockId) => edit(blockId, "새 문장이 여기에 있어요.")],
    ["is deleted", remove],
  ];
  const places: Array<[string, number, number, boolean, number]> = [
    ["before the place", 0, 1, true, 2],
    ["at the place", 2, 2, false, 3],
    ["after the place", 4, 2, true, 2],
  ];
  it.each(leave.flatMap(([what, change]) => places.map((one) => [what, ...one, change] as const)))(
    "a line %s %s: it leaves the round",
    async (_what, _name, gone, place, isShown, now, change) => {
      const round = await atThird(true);
      change(idsOf(round)[gone]!);
      const again = await open();
      expect(again).toMatchObject({ id: round.id, place, isShown });
      expect(idsOf(again)).toEqual(idsOf(round).filter((_, index) => index !== gone));
      expect(idsOf(again)[place]).toBe(idsOf(round)[now]);
      expect((await today()).waitingListenRound).toEqual({ line: place + 1, lineCount: 4 });
      // The next step still finds its line.
      await goTo(round.id, idsOf(again)[place]!, true);
      expect(await open()).toMatchObject({ id: round.id, place, isShown: true });
    },
  );

  it("only the spaces of a line changed: it stays", async () => {
    const round = await atThird(true);
    edit(idsOf(round)[2]!, ` ${koreanOf(round)[2]!.replace(" ", "  ")}`);
    expect(await open()).toMatchObject({ id: round.id, place: 2, isShown: true });
  });

  it("no line is left at the place or after it: a new round starts", async () => {
    const round = await atThird();
    idsOf(round).slice(2).forEach(remove);
    expect((await today()).waitingListenRound).toBeNull();
    const next = await open();
    expect(next.id).not.toBe(round.id);
    expect(next).toMatchObject({ place: 0, lines: [{}, {}] });
  });

  it("its lesson is deleted: Today shows no round, and the page has no line", async () => {
    await atThird();
    run("DELETE FROM content_library_items");
    expect(await today()).toMatchObject({ waitingListenRound: null, hasLinesToBuild: false });
    expect(await open()).toMatchObject({ id: null, lines: [], place: 0, isShown: false });
  });

  it("its lesson moves to Songs, and its lines get other word boxes: nothing changes", async () => {
    const round = await atThird(true);
    run("UPDATE content_library_items SET is_song = 1");
    run("UPDATE content_blocks SET tokens_json = '[]'");
    expect(await open()).toEqual({ ...round, place: 2, isShown: true });
  });

  it("a line does not fit any more: it leaves the round", async () => {
    const round = await atThird();
    // As if an older version had chosen a line with two words.
    const lines = JSON.parse(row()![0].lines);
    lines[3].korean = "비가 와요.";
    run("UPDATE listen_rounds SET lines = ?", JSON.stringify(lines));
    edit(idsOf(round)[3]!, "비가 와요.");
    expect((await open()).lines).toHaveLength(4);
  });

  it("Clear in Settings: the round stays, without the meanings", async () => {
    const round = await atThird();
    run("INSERT INTO line_english (block_id, korean, english, model_id, created_at) VALUES (?, ?, 'A line.', 'm', 1)", idsOf(round)[2], koreanOf(round)[2]);
    expect((await open()).lines[2].translation).toBe("A line.");
    await server.post("settings/clearAnnotationCache");
    expect(await open()).toEqual({ ...round, place: 2 });
  });

  it("another language of the meanings: the same round, with those meanings", async () => {
    const round = await atThird();
    run("INSERT INTO line_indonesian (block_id, korean, indonesian, model_id, created_at) VALUES (?, ?, 'Satu baris.', 'm', 1)", idsOf(round)[2], koreanOf(round)[2]);
    const again = await open([], "id");
    expect(again).toMatchObject({ id: round.id, place: 2, language: "id" });
    expect(again.lines[2].translation).toBe("Satu baris.");
    expect(await open([], "en")).toEqual({ ...round, place: 2 });
  });

  it("another lesson gets the same lines, with a meaning: the round keeps its own", async () => {
    const round = await atThird();
    const copies = await server.heardLesson(FIVE);
    copies.forEach((id, index) =>
      run("INSERT INTO line_english (block_id, korean, english, model_id, created_at) VALUES (?, ?, 'A line.', 'm', 1)", id, FIVE[index]),
    );
    expect(await open()).toEqual({ ...round, place: 2 });
  });
});

describe("a new round", () => {
  it("has no line of the last one, also as a copy, on another day and after its lines were changed", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    for (let time = 0; time < 5; time += 1) {
      const last = await open();
      await goTo(last.id, null);
      await server.heardLesson(koreanOf(last));
      remove(idsOf(last)[0]!);
      const next = await open();
      expect(next.lines).toHaveLength(5);
      expect(koreanOf(next).filter((korean) => koreanOf(last).includes(korean))).toEqual([]);
      await goTo(next.id, null);
    }
  });

  it("has lines of the last one only when there are not enough others", async () => {
    await server.heardLesson(FIVE);
    const last = await open();
    await goTo(last.id, null);
    await server.heardLesson(OTHERS.slice(0, 2));
    const next = await open();
    expect(next.lines).toHaveLength(5);
    expect(koreanOf(next)).toEqual(expect.arrayContaining(OTHERS.slice(0, 2)));
  });

  it("has the same lines again when there are no others", async () => {
    await server.heardLesson(FIVE);
    const last = await open();
    expect(last.more).toBe(0);
    await goTo(last.id, null);
    const next = await open();
    expect(next.id).not.toBe(last.id);
    expect(idsOf(next).sort()).toEqual(idsOf(last).sort());
  });

  it("after 5 more lines, never has one of them", async () => {
    await server.heardLesson([...FIVE, ...OTHERS.slice(0, 2)]);
    const last = await open();
    expect(last.more).toBe(2);
    await goTo(last.id, null);
    const next = await open(idsOf(last));
    expect(next.lines).toHaveLength(2);
    expect(koreanOf(next).filter((korean) => koreanOf(last).includes(korean))).toEqual([]);
  });

  it("without any line is not saved, before the first one", async () => {
    expect(await open()).toEqual({ speed: "slow", language: "en", more: 0, lines: [], id: null, place: 0, isShown: false });
    expect(row()).toEqual([]);
    expect((await today()).waitingListenRound).toBeNull();
  });

  it("without any line is not saved, and Sona still knows the last one", async () => {
    await server.heardLesson([...FIVE, ...OTHERS]);
    const last = await open();
    await goTo(last.id, null);
    const before = row();
    server.database.prepare(`DELETE FROM content_blocks WHERE id NOT IN (${idsOf(last).map(() => "?").join()})`).run(...idsOf(last));
    expect(await open(idsOf(last))).toMatchObject({ id: null, lines: [] });
    expect(row()).toEqual(before);
    expect(await today()).toMatchObject({ waitingListenRound: null, hasLinesToBuild: true });
  });
});

describe("the version before", () => {
  it("finds its own tables as they were", async () => {
    const { database } = server;
    expect(database.prepare("SELECT name FROM schema_migrations WHERE version = 23").pluck().get()).toBe("023_content_library_v12");
    // Its own statements, as they were at edf573f.
    await atThird();
    database
      .prepare("INSERT OR REPLACE INTO exercise_rounds (language, id, line_ids, place, checked, started_at) VALUES (?, ?, ?, 0, NULL, ?)")
      .run("en", "r", "[]", 1);
    database.prepare("DELETE FROM exercise_rounds").run();
    // Nothing points to the new table, so a lesson can be deleted.
    database.prepare("DELETE FROM content_library_items").run();
    expect(database.pragma("foreign_key_check")).toEqual([]);
    expect(row()).toHaveLength(1);
  });
});
