import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LINES_IN_ROUND } from "../../packages/domain/src/content/build-line.js";
import { claudeAnswer, claudeFailure } from "../setup/claude.js";
import { BOUGHT, createExerciseServer, GOOD_EXERCISES, MORE_BOUGHT } from "../setup/exercise-server.js";
import { beforeParticles, type ExerciseCase, type WrittenExercise } from "../setup/exercises.js";

let server: Awaited<ReturnType<typeof createExerciseServer>>;
beforeEach(async () => {
  server = await createExerciseServer();
});
afterEach(() => server.close());

const idsOf = (round: any): string[] => round.lines.map(({ id }: any) => id);
const meaningsOf = (round: any): string[] => round.lines.map(({ meaning }: any) => meaning).sort();
const meanings = (cases: ExerciseCase[]) => cases.map(({ meaning }) => meaning).sort();
const run = (sql: string, ...values: unknown[]) => server.database.prepare(sql).run(...values);
const koreanOf = (round: any, place: number) => BOUGHT.find(({ meaning }) => meaning === round.lines[place].meaning)!.korean;
const blockOf = (id: string) => server.database.prepare("SELECT block_id FROM line_exercises WHERE id = ?").pluck().get(id) as string;
const doesNotFit = (one: ExerciseCase): WrittenExercise => ({ ...one.answer, fits: false });
const BUILT = { pieces: [{ kind: "word", text: "우산" }], form: "샀어요" };
/** Claude writes until the test lets it go on. */
function hold() {
  let go = () => {};
  const isHeld = new Promise<void>((resolve) => (go = resolve));
  server.pretend.before = () => isHeld;
  return () => {
    server.pretend.before = async () => undefined;
    go();
  };
}

describe("the open round", () => {
  beforeEach(() => void server.readyLines(BOUGHT));

  it("is there again with the same lines at the same place, and asks nobody", async () => {
    const first = await server.open();
    expect(first).toMatchObject({ id: expect.any(String), place: 0, answer: null });
    expect(idsOf(await server.open())).toEqual(idsOf(first));

    await server.goTo(first.id, idsOf(first)[2]!);
    const again = await server.open();
    expect(again).toMatchObject({ id: first.id, place: 2, answer: null });
    expect(idsOf(again)).toEqual(idsOf(first));
    expect(server.asked).toEqual([]);
  });

  it("has the line and the answer again after Check, and nothing of the other lines", async () => {
    const { id: round, lines } = await server.open();
    const { id } = lines[1];
    await server.goTo(round, id);
    const checked = await server.check({ round, id, ...BUILT });
    const body = (await server.call("build/getRound", { without: [], language: "id" })).body;
    const again = JSON.parse(body).result;
    expect(again).toMatchObject({ place: 1, answer: { kind: "line", result: "other" } });
    expect(again.answer).toEqual(checked);
    for (const place of [0, 2, 3, 4]) {
      expect(body).not.toContain(koreanOf(again, place));
    }
  });

  it("remembers Show the line too, with the clip and the breakdown of now", async () => {
    const { id: round, lines } = await server.open();
    await server.check({ round, id: lines[0].id, pieces: [], form: null });
    await server.say(blockOf(lines[0].id));
    expect((await server.open()).answer).toMatchObject({
      result: "shown", clip: { state: "ready", audioUrl: expect.stringMatching(/^\/audio\//) },
    });
  });

  it("forgets the answer with the next line, and with the same line again", async () => {
    const { id: round, lines } = await server.open();
    await server.check({ round, id: lines[0].id, ...BUILT });
    await server.goTo(round, lines[0].id);
    expect(await server.open()).toMatchObject({ place: 0, answer: null });
    await server.check({ round, id: lines[0].id, ...BUILT });
    await server.goTo(round, lines[1].id);
    expect(await server.open()).toMatchObject({ place: 1, answer: null });
  });

  it("waits at the last line until Finish, and then come other lines", async () => {
    const first = await server.open();
    const last = idsOf(first)[4]!;
    await server.goTo(first.id, last);
    await server.check({ round: first.id, id: last, ...BUILT });
    expect(await server.open()).toMatchObject({ id: first.id, place: 4, answer: { kind: "line" } });

    expect(await server.goTo(first.id, null)).toEqual({ more: 5 });
    const second = await server.open();
    expect(second).toMatchObject({ place: 0, answer: null });
    expect(second.id).not.toBe(first.id);
    expect(idsOf(second).filter((id) => idsOf(first).includes(id))).toEqual([]);
  });

  it("is not changed by a page of the round before", async () => {
    const first = await server.open();
    await server.goTo(first.id, null);
    const second = await server.open();
    await server.goTo(second.id, idsOf(second)[1]!);
    expect(await server.goTo(first.id, idsOf(first)[3]!)).toBeNull();
    expect(await server.goTo(first.id, null)).toBeNull();
    // "Check" itself still works there.
    expect(await server.check({ round: first.id, id: idsOf(first)[3], ...BUILT })).toMatchObject({ kind: "line" });
    expect(await server.open()).toMatchObject({ id: second.id, place: 1, answer: null });
    // A finished round does not open again.
    await server.goTo(second.id, null);
    expect(await server.goTo(second.id, idsOf(second)[2]!)).toBeNull();
    expect((await server.open()).id).not.toBe(second.id);
  });

  it("on two devices, the last step counts, and Check works on both", async () => {
    const { id: round, lines } = await server.open();
    await server.goTo(round, lines[3].id);
    expect(await server.check({ round, id: lines[1].id, ...BUILT })).toMatchObject({ kind: "line" });
    expect(await server.open()).toMatchObject({ place: 1, answer: { kind: "line" } });
    expect(await server.check({ round, id: lines[3].id, ...BUILT })).toMatchObject({ kind: "line" });
    expect(await server.open()).toMatchObject({ place: 3 });
  });

  it("does not come again when Finish did not arrive", async () => {
    const first = await server.open();
    const next = await server.open("id", idsOf(first));
    expect(idsOf(next).filter((id) => idsOf(first).includes(id))).toEqual([]);
    expect(await server.open()).toMatchObject({ id: next.id });
  });

  it("a page from before this version can still check, and saves no place", async () => {
    const { lines } = await server.open();
    expect(await server.check({ id: lines[2].id, ...BUILT })).toMatchObject({ kind: "line" });
    expect(await server.open()).toMatchObject({ place: 0, answer: null });
  });

  it("a line that is no line of the round changes nothing", async () => {
    const { id: round } = await server.open();
    expect(await server.goTo(round, "nobody")).toBeNull();
    expect(await server.open()).toMatchObject({ id: round, place: 0 });
  });

  it("each language has its own", async () => {
    server.readyLines([GOOD_EXERCISES.onlyBread]);
    const indonesian = await server.open("id");
    await server.goTo(indonesian.id, idsOf(indonesian)[2]!);
    const english = await server.open("en");
    expect(meaningsOf(english)).toEqual([GOOD_EXERCISES.onlyBread.meaning]);
    await server.goTo(english.id, null);
    expect(await server.open("id")).toMatchObject({ id: indonesian.id, place: 2 });
  });

  it("ends with Clear", async () => {
    await server.open();
    await server.post("settings/clearAnnotationCache");
    expect(server.database.prepare("SELECT COUNT(*) FROM exercise_rounds").pluck().get()).toBe(0);
    expect(await server.open()).toMatchObject({ id: null, lines: [], place: 0, answer: null });
  });

  it("ends when the version before cleared the lines and does not know the round", async () => {
    const first = await server.open();
    run("DELETE FROM line_exercises");
    const next = await server.open();
    expect(next.id).not.toBe(first.id);
    expect(next.place).toBe(0);
  });

  it("saves only the round, and nothing in the other tables", async () => {
    const others = () => {
      const { exercise_rounds: _round, ...tables } = server.tables();
      return tables;
    };
    const before = others();
    const { id: round, lines } = await server.open();
    for (const { id } of lines) {
      await server.goTo(round, id);
      await server.next({ id, pieces: [], form: null });
      await server.check({ round, id, ...BUILT });
    }
    await server.goTo(round, null);
    expect(others()).toEqual(before);
    // What the learner built is gone with the round.
    expect(server.tables().exercise_rounds).toMatchObject([{ checked: null }]);
  });
});

describe("a line of the open round that is gone", () => {
  beforeEach(() => void server.readyLines(BOUGHT));
  const remove = (id: string) => run("DELETE FROM content_blocks WHERE id = ?", blockOf(id));

  it.each([
    ["before the place", 0, 1, 2],
    ["at the place", 2, 2, 3],
    ["after the place", 4, 2, 2],
  ])("%s: the round goes on at the next line that is there", async (_name, gone, place, before) => {
    const { id: round, lines } = await server.open();
    await server.check({ round, id: lines[2].id, ...BUILT });
    remove(lines[gone].id);
    const again = await server.open();
    expect(again).toMatchObject({ id: round, place });
    expect(again.lines).toHaveLength(4);
    expect(again.lines[place].id).toBe(lines[before].id);
    expect(again.answer === null).toBe(gone === 2);
  });

  it("at the end: a new round starts", async () => {
    const first = await server.open();
    await server.goTo(first.id, idsOf(first)[4]!);
    remove(idsOf(first)[4]!);
    const next = await server.open();
    expect(next).toMatchObject({ place: 0 });
    expect(next.id).not.toBe(first.id);
  });

  it("an edited line stays with its old text, and nobody asks Claude for the new one while the round is open", async () => {
    const first = await server.open();
    await server.goTo(first.id, null);
    const { id: round, lines } = await server.open();
    const [edited, other] = [blockOf(lines[0].id), GOOD_EXERCISES.umbrella];
    server.known.set(other.korean, other);
    run("UPDATE content_blocks SET korean = ? WHERE id = ?", other.korean, edited);
    server.mean(edited, other);
    expect(await server.open()).toMatchObject({ id: round, place: 0, lines: [{ id: lines[0].id }, {}, {}, {}, {}] });

    await server.goTo(round, null);
    await server.open();
    await server.settle();
    expect(server.asked).toEqual([[other.korean]]);
  });
});

describe("a new round", () => {
  it("starts at once with five ready lines, and Claude prepares the next five", async () => {
    server.readyLines(BOUGHT.slice(0, 5));
    server.heardLines(BOUGHT.slice(5, 12));
    const go = hold();
    const first = await server.open();
    expect(meaningsOf(first)).toEqual(meanings(BOUGHT.slice(0, 5)));
    expect(first.more).toBeNull();
    expect(server.asked.map((lines) => lines.length)).toEqual([5]);
    await server.open();
    go();
    await server.settle();
    expect(server.asked).toHaveLength(1);

    expect(await server.goTo(first.id, null)).toEqual({ more: 5 });
    const second = await server.open();
    // The new lines come first, before the ones of the last round.
    const next = server.asked[0]!.map((korean) => BOUGHT.find((one) => one.korean === korean)!);
    expect(meaningsOf(second)).toEqual(meanings(next));
    await server.settle();
    expect(server.asked.map((lines) => lines.length)).toEqual([5, 2]);
  });

  it("waits with four ready lines, for one request", async () => {
    server.readyLines(BOUGHT.slice(0, 4));
    server.heardLines(BOUGHT.slice(4, 9));
    const go = hold();
    const isThere = vi.fn();
    const opening = server.open().then((round) => (isThere(), round));
    await vi.waitFor(() => expect(server.asked).toHaveLength(1));
    expect(isThere).not.toHaveBeenCalled();
    go();
    const round = await opening;
    expect(round.lines).toHaveLength(5);
    expect(meaningsOf(round)).toEqual(expect.arrayContaining(meanings(BOUGHT.slice(4, 9))));
    await server.settle();
    expect(server.asked).toHaveLength(1);
  });

  it("after a wait, Claude prepares the next lines too", async () => {
    server.heardLines(BOUGHT);
    const first = await server.open();
    await server.settle();
    expect(server.asked.map((lines) => lines.length)).toEqual([5, 5]);
    expect(new Set(server.asked.flat()).size).toBe(10);
    await server.goTo(first.id, null);
    const go = hold();
    expect((await server.open()).lines).toHaveLength(5);
    go();
    await server.settle();
    expect(server.asked.map((lines) => lines.length)).toEqual([5, 5, 2]);
  });

  it("a page that opens again while it waits gets the same round, and it is paid once", async () => {
    server.heardLines(BOUGHT.slice(0, 5));
    const go = hold();
    const openings = [server.open(), server.open()];
    await vi.waitFor(() => expect(server.asked).toHaveLength(1));
    openings.push(server.open());
    await new Promise((resolve) => setTimeout(resolve, 20));
    go();
    const rounds = await Promise.all(openings);
    expect(new Set(rounds.map(({ id }) => id)).size).toBe(1);
    expect(rounds[0].lines).toHaveLength(5);
    expect(server.asked).toHaveLength(1);
  });

  it.each<[string, () => void, object]>([
    ["no line fits", () => (server.pretend.write = doesNotFit), { isNothingGood: true, lines: [], id: null }],
    ["one line fits", () => (server.pretend.write = (one) => (one === BOUGHT[0] || one.korean === BOUGHT[0]!.korean ? one.answer : doesNotFit(one))), { lines: [{}] }],
  ])("a page that opens again while it waits, and %s: paid once too", async (_name, prepare, expected) => {
    server.heardLines(BOUGHT.slice(0, 5));
    server.heardLines([GOOD_EXERCISES.umbrella]);
    run("DELETE FROM exposure_log WHERE block_id = 'lesson:2-1'");
    prepare();
    const go = hold();
    const openings = [server.open(), server.open()];
    await vi.waitFor(() => expect(server.asked).toHaveLength(1));
    // One more line can be asked now. A refresh does not ask for it.
    server.hear("lesson:2-1");
    go();
    for (const round of await Promise.all(openings)) {
      expect(round).toMatchObject(expected);
    }
    const foreground = server.asked.length;
    expect(foreground).toBeLessThanOrEqual(2);
    expect(server.asked[0]).toHaveLength(5);
  });

  it("waits for the request in the background, and asks no second time when that is enough", async () => {
    server.readyLines(BOUGHT.slice(0, 5));
    server.heardLines(BOUGHT.slice(5, 10));
    const go = hold();
    const first = await server.open();
    await server.goTo(first.id, null);
    const opening = server.open();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(server.asked).toHaveLength(1);
    go();
    expect(meaningsOf(await opening)).toEqual(meanings(BOUGHT.slice(5, 10)));
    await server.settle();
    expect(server.asked).toHaveLength(1);
  });

  it("waits for the request in the background, and asks once more when there are still fewer than five", async () => {
    server.readyLines(BOUGHT.slice(0, 5));
    server.heardLines(BOUGHT.slice(5, 10));
    const go = hold();
    const first = await server.open();
    server.heardLines(BOUGHT.slice(10, 12));
    await server.goTo(first.id, null);
    const asked = server.asked[0]![0]!;
    server.pretend.write = (one) => (one.korean === asked ? doesNotFit(one) : one.answer);
    const opening = server.open();
    go();
    expect((await opening).lines).toHaveLength(5);
    await server.settle();
    expect(server.asked.map((lines) => lines.length)).toEqual([5, 2]);
  });

  it("has complete lines first, and the older ones only when there are not enough", async () => {
    server.readyLines(BOUGHT.slice(0, 6).map(beforeParticles));
    server.readyLines(BOUGHT.slice(6, 9));
    BOUGHT.forEach((one) => server.known.set(one.korean, one));
    const go = hold();
    const round = await server.open();
    expect(meaningsOf(round)).toEqual(expect.arrayContaining(meanings(BOUGHT.slice(6, 9))));
    expect(round.lines).toHaveLength(LINES_IN_ROUND);
    go();
  });

  it("never asks again for a line of the open round, so each of its lines can be checked", async () => {
    server.readyLines(BOUGHT.map(beforeParticles));
    BOUGHT.forEach((one) => server.known.set(one.korean, one));
    const { id: round, lines } = await server.open();
    await server.settle();
    expect(server.asked.map((korean) => korean.length)).toEqual([5]);
    for (const { id } of lines) {
      expect(await server.check({ round, id, ...BUILT })).toMatchObject({ kind: "line" });
    }
    expect((await server.open()).lines).toHaveLength(5);
  });

  it("has no line that Claude writes again at this moment, because it gets a new id", async () => {
    const lines = [...BOUGHT, ...MORE_BOUGHT];
    server.readyLines(lines.map(beforeParticles));
    lines.forEach((one) => server.known.set(one.korean, one));
    const go = hold();
    const first = await server.open();
    await vi.waitFor(() => expect(server.asked).toHaveLength(1));
    await server.goTo(first.id, null);
    // Six others are ready, so it does not wait.
    const second = await server.open();
    const asked = lines.filter(({ korean }) => server.asked[0]!.includes(korean)).map(({ meaning }) => meaning);
    expect(second.lines).toHaveLength(5);
    expect(meaningsOf(second).filter((one) => asked.includes(one))).toEqual([]);
    go();
    await server.settle();
    expect(idsOf(await server.open())).toEqual(idsOf(second));
  });

  it("an edited line whose old answer is in the round waits until the round is over", async () => {
    const lines = BOUGHT.slice(0, 5);
    const [edited] = server.readyLines(lines);
    // The same text stands in another lesson too, so its answer still counts.
    server.heardLines([lines[0]!]);
    server.known.set(GOOD_EXERCISES.umbrella.korean, GOOD_EXERCISES.umbrella);
    run("UPDATE content_blocks SET korean = ? WHERE id = ?", GOOD_EXERCISES.umbrella.korean, edited);
    server.mean(edited!, GOOD_EXERCISES.umbrella);

    const first = await server.open();
    await server.settle();
    expect(server.asked).toEqual([]);
    expect((await server.open()).lines).toHaveLength(5);
    expect(await server.goTo(first.id, null)).toEqual({ more: null });
    expect(meaningsOf(await server.open())).toContain(GOOD_EXERCISES.umbrella.meaning);
  });

  it("starts with the lines of the last round when there are no others", async () => {
    server.readyLines(BOUGHT.slice(0, 3));
    const first = await server.open();
    expect(await server.goTo(first.id, null)).toEqual({ more: 0 });
    expect(meaningsOf(await server.open())).toEqual(meaningsOf(first));
    expect(server.asked).toEqual([]);
  });
});

describe("a failure in the background", () => {
  it.each([
    ["Claude does not answer", () => claudeFailure(529), "unreachable"],
    ["the answer cannot be read", () => claudeAnswer("no text"), "failed"],
  ])("%s: only the reason is in the log, and the next round tries again", async (_name, answer, reason) => {
    const log = vi.fn();
    server.services.exerciseService.log = log;
    server.readyLines(BOUGHT.slice(0, 10));
    server.heardLines(BOUGHT.slice(10, 12));
    server.pretend.before = async () => answer();
    const first = await server.open();
    await server.settle();
    expect(first.lines).toHaveLength(5);
    expect(log.mock.calls).toEqual([[{ reason }]]);
    expect(server.asked).toHaveLength(1);

    server.pretend.before = async () => undefined;
    await server.goTo(first.id, null);
    await server.open();
    await server.settle();
    expect(server.asked).toHaveLength(2);
    expect(server.asked[1]!.toSorted()).toEqual(server.asked[0]!.toSorted());
  });

  it("does not come directly after a failure that the page waited for", async () => {
    server.readyLines(BOUGHT.slice(0, 3));
    server.heardLines(BOUGHT.slice(3, 5));
    server.pretend.before = async () => claudeFailure(529);
    expect((await server.open()).lines).toHaveLength(3);
    await server.settle();
    expect(server.asked).toHaveLength(1);
  });
});
