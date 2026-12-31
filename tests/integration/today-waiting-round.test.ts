import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import { BOUGHT, createExerciseServer, GOOD_EXERCISES } from "../setup/exercise-server.js";
import { LINES } from "../setup/listen.js";

let server: Awaited<ReturnType<typeof createExerciseServer>>;
beforeEach(async () => {
  server = await createExerciseServer();
});
afterEach(() => server.close());

const today = async (language?: MeaningLanguage | "chosen") =>
  (await server.call("shell/getHomeDashboard", language && { language })).json().result;
const run = (sql: string, ...values: unknown[]) => server.database.prepare(sql).run(...values);
const removeLine = (id: string) =>
  run("DELETE FROM content_blocks WHERE id = (SELECT block_id FROM line_exercises WHERE id = ?)", id);

describe("the round that waits, on Today", () => {
  beforeEach(() => void server.readyLines(BOUGHT));

  it("is not there before the first round, and Today does not start one", async () => {
    expect(await today("id")).toMatchObject({ waitingRound: null, hasMeaningsToBuild: true, language: "id" });
    expect(server.tables().exercise_rounds).toEqual([]);
  });

  it("is at its first line when it was opened and left", async () => {
    await server.open();
    expect((await today("id")).waitingRound).toEqual({ line: 1, lineCount: 5 });
  });

  it("is at the line of now, and ten answers change no row and ask nobody", async () => {
    const { id: round, lines } = await server.open();
    await server.goTo(round, lines[2].id);
    await server.check({ round, id: lines[2].id, pieces: [], form: null });
    const before = server.tables();
    for (let time = 0; time < 10; time += 1) {
      expect((await today("id")).waitingRound).toEqual({ line: 3, lineCount: 5 });
    }
    expect(server.tables()).toEqual(before);
    expect(server.asked).toEqual([]);
    expect(await server.open()).toMatchObject({ id: round, place: 2 });
  });

  it("is gone after Finish", async () => {
    const { id: round } = await server.open();
    await server.goTo(round, null);
    expect((await today("id")).waitingRound).toBeNull();
  });

  it.each([
    ["before the line of now", 0, { line: 2, lineCount: 4 }],
    ["at the line of now", 2, { line: 3, lineCount: 4 }],
    ["after the line of now", 4, { line: 3, lineCount: 4 }],
  ])("counts as the round itself when a line is gone %s", async (_name, gone, expected) => {
    const { id: round, lines } = await server.open();
    await server.goTo(round, lines[2].id);
    removeLine(lines[gone].id);
    expect((await today("id")).waitingRound).toEqual(expected);
    const again = await server.open();
    expect({ line: again.place + 1, lineCount: again.lines.length }).toEqual(expected);
  });

  it("is gone when no line of it is left", async () => {
    const { lines } = await server.open();
    lines.forEach(({ id }: { id: string }) => removeLine(id));
    expect((await today("id")).waitingRound).toBeNull();
  });

  it("belongs to its language", async () => {
    server.readyLines([GOOD_EXERCISES.onlyBread]);
    const { id: round, lines } = await server.open("id");
    await server.goTo(round, lines[1].id);
    expect(await today("en")).toMatchObject({ waitingRound: null, language: "en" });
    expect(await today("id")).toMatchObject({ waitingRound: { line: 2, lineCount: 5 }, language: "id" });
  });

  it("waits too when its lesson is a song now and no new round can start", async () => {
    const { id: round, lines } = await server.open();
    await server.goTo(round, lines[3].id);
    run("UPDATE content_library_items SET is_song = 1");
    expect(await today("id")).toMatchObject({ hasMeaningsToBuild: false, waitingRound: { line: 4, lineCount: 5 } });
    expect(await server.open()).toMatchObject({ id: round, place: 3 });
  });
});

describe("the round of Listen and build that waits, on Today", () => {
  const result = async (method: string, input: unknown) => (await server.post(method, input)).json().result;
  const open = () => result("listen/getRound", { without: [] });
  const goTo = (round: string, line: string | null) => result("listen/goTo", { round, line, isShown: false });

  it("is not there before the first round, at its first line when it was left at once, and gone after Finish", async () => {
    await server.heardLesson(LINES.slice(0, 5));
    expect(await today()).toMatchObject({ waitingListenRound: null, hasLinesToBuild: true });
    expect(server.tables().listen_rounds).toEqual([]);
    const { id } = await open();
    expect((await today()).waitingListenRound).toEqual({ line: 1, lineCount: 5 });
    await goTo(id, null);
    expect((await today()).waitingListenRound).toBeNull();
  });

  it("both rounds wait: ten answers change no row, make no clip and ask nobody", async () => {
    await server.heardLesson(LINES.slice(0, 5));
    server.readyLines(BOUGHT);
    const listen = await open();
    await goTo(listen.id, listen.lines[2].blockId);
    const build = await server.open();
    await server.goTo(build.id, build.lines[3].id);
    // No line of the round has a clip in this speed.
    await server.post("settings/saveReadingPreferences", { speed: "normal" });
    const before = server.tables();
    for (let time = 0; time < 10; time += 1) {
      expect(await today("id")).toMatchObject({
        waitingListenRound: { line: 3, lineCount: 5 },
        waitingRound: { line: 4, lineCount: 5 },
        hasLinesToBuild: false,
      });
    }
    // One round for both languages.
    expect(await today("en")).toMatchObject({ waitingListenRound: { line: 3, lineCount: 5 }, waitingRound: null });
    expect(server.tables()).toEqual(before);
    expect(server.speak).not.toHaveBeenCalled();
    expect(server.asked).toEqual([]);
  });
});

it("still sends the empty list of the last words, for a page from before", async () => {
  expect((await today()).recentVocabulary).toEqual([]);
});
