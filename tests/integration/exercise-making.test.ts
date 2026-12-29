import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PaidLimitError } from "../../packages/services/src/limits/paid-limit.js";
import { claudeAnswer, claudeFailure } from "../setup/claude.js";
import { BOUGHT, createExerciseServer, GOOD_EXERCISES } from "../setup/exercise-server.js";
import { withoutParticles, type ExerciseCase, type WrittenExercise } from "../setup/exercises.js";

let server: Awaited<ReturnType<typeof createExerciseServer>>;
beforeEach(async () => {
  server = await createExerciseServer();
});
afterEach(() => server.close());

const meaningsOf = (round: any): string[] => round.lines.map(({ meaning }: any) => meaning).sort();
const idsOf = (round: any): string[] => round.lines.map(({ id }: any) => id);
const meanings = (cases: ExerciseCase[]) => cases.map(({ meaning }) => meaning).sort();
const run = (sql: string, ...values: unknown[]) => server.database.prepare(sql).run(...values);
const tooNear = (one: ExerciseCase): WrittenExercise => ({ ...one.answer, extra: { text: "를", does: "yang dibeli" } });
const doesNotFit = (one: ExerciseCase): WrittenExercise => ({ ...one.answer, fits: false });
const [umbrella, hat] = BOUGHT as [ExerciseCase, ExerciseCase];

describe("what comes to the page", () => {
  it("has the mixed pieces and forms, and nothing of the answer", async () => {
    server.heardLines([withoutParticles(GOOD_EXERCISES.umbrella, ["changes", "Kemarin saya membeli payung stasiun."], "same")]);
    const answer = await server.call("build/getRound", { without: [], language: "id" });
    const round = answer.json().result;
    expect(round).toEqual({
      speed: "slow",
      language: "id",
      more: 0,
      isNothingGood: false,
      lines: [
        {
          id: expect.any(String),
          meaning: "Kemarin saya membeli payung di stasiun.",
          words: expect.arrayContaining(["어제", "역", "우산"]),
          particles: expect.arrayContaining(["에", "에서", "을"]),
          basicForm: "사다",
          forms: expect.arrayContaining(["사고 싶어요", "살 거예요", "샀어요"]),
        },
      ],
    });
    const [{ forms, particles, words }] = round.lines;
    expect([words.length, particles.length, forms.length]).toEqual([3, 3, 3]);
    for (const secret of [GOOD_EXERCISES.umbrella.korean, "Lesson 1", "lesson:1", ".mp3", "menandai", "akan membeli", "extra", "without", "changes", "payung stasiun"]) {
      expect(answer.body).not.toContain(secret);
    }
  });

  it("never has the words in the order of the line", async () => {
    await server.readyLines([GOOD_EXERCISES.umbrella]);
    const orders = new Set<string>();
    for (let count = 0; count < 40; count += 1) {
      orders.add((await server.round()).lines[0].words.join(" "));
    }
    expect(orders.has("어제 역 우산")).toBe(false);
    expect(orders.size).toBeGreaterThan(2);
  });
});

describe("the lines of a round", () => {
  it("are up to five new ones with one request, and later the ready ones for free", async () => {
    const cases = BOUGHT.slice(0, 7);
    server.heardLines(cases);
    const first = await server.round();
    expect(first.lines).toHaveLength(5);
    expect(first.more).toBeNull();
    expect(server.asked).toHaveLength(1);
    expect(server.asked[0]).toHaveLength(5);

    const second = await server.round(idsOf(first));
    // The two new ones. All others were in the round before.
    expect(meaningsOf(second)).toHaveLength(2);
    expect([...meaningsOf(first), ...meaningsOf(second)].sort()).toEqual(meanings(cases));
    expect(second.more).toBe(5);

    const third = await server.round(idsOf(second));
    expect(meaningsOf(third)).toEqual(meaningsOf(first));
    expect(server.asked).toHaveLength(2);
  });

  it("have new lines first, and ready ones in the empty places", async () => {
    await server.readyLines(BOUGHT.slice(0, 6));
    server.heardLines(BOUGHT.slice(6, 8));
    const round = await server.round();
    expect(round.lines).toHaveLength(5);
    expect(meaningsOf(round)).toEqual(expect.arrayContaining(meanings(BOUGHT.slice(6, 8))));
    expect(server.asked.map((lines) => lines.length)).toEqual([2]);
    expect(round.more).toBe(3);
  });

  it("go from few pieces to many, by chance", async () => {
    await server.readyLines(BOUGHT.slice(0, 10));
    const rounds = [];
    for (let count = 0; count < 12; count += 1) rounds.push(await server.round());
    for (const { lines } of rounds) {
      const counts = lines.map(({ particles, words }: any) => words.length + particles.length);
      expect(counts).toEqual([...counts].sort((a, b) => a - b));
    }
    expect(new Set(rounds.map((round) => meaningsOf(round).join())).size).toBeGreaterThan(1);
  });

  it("are three when there are three, and none without any", async () => {
    expect(await server.round()).toEqual({ speed: "slow", language: "id", lines: [], more: 0, isNothingGood: false });
    expect(await server.hasMeanings()).toBe(false);
    server.heardLines(BOUGHT.slice(0, 3));
    expect(await server.hasMeanings()).toBe(true);
    expect(server.asked).toEqual([]);
    expect((await server.round()).lines).toHaveLength(3);
    expect(await server.hasMeanings()).toBe(true);
  });

  it("have the same text of two lessons once, also in the next round, and it is paid once", async () => {
    server.heardLines([umbrella, hat]);
    server.heardLines([umbrella]);
    const first = await server.round();
    expect(first.lines).toHaveLength(2);
    expect(first.more).toBe(0);
    expect((await server.round(idsOf(first))).lines).toEqual([]);
    expect(server.asked).toHaveLength(1);
  });

  it.each<[string, () => unknown]>([
    ["that nobody heard", () => { server.heardLines([umbrella]); run("DELETE FROM exposure_log"); }],
    ["of a song", () => { server.heardLines([umbrella]); run("UPDATE content_library_items SET is_song = 1"); }],
    ["without a meaning", () => { server.heardLines([umbrella]); run("DELETE FROM line_indonesian"); }],
    ["with a meaning in the other language only", () => { const [id] = server.heardLines([umbrella]); run("DELETE FROM line_indonesian"); server.mean(id!, umbrella, "en"); }],
    ["with a meaning of its old text", () => { server.heardLines([umbrella]); run("UPDATE content_blocks SET korean = ?", hat.korean); }],
    ["that ends with a noun", () => server.heardLines([{ ...umbrella, korean: "저는 학생이에요." }])],
    [
      "that a breakdown keeps out of exercises",
      () => {
        const [id] = server.heardLines([umbrella]);
        run("INSERT INTO line_breakdowns VALUES (?, 'id', ?, ?, 1, 0, '{}', 1, 'm', 1)", id, umbrella.korean, umbrella.meaning);
      },
    ],
  ])("never have one %s", async (_name, prepare) => {
    prepare();
    expect((await server.round()).lines).toEqual([]);
    expect(await server.hasMeanings()).toBe(false);
    expect(server.asked).toEqual([]);
  });

  it("each language has its own", async () => {
    server.heardLines([umbrella, GOOD_EXERCISES.onlyBread]);
    expect(meaningsOf(await server.round([], "id"))).toEqual([umbrella.meaning]);
    expect(meaningsOf(await server.round([], "en"))).toEqual([GOOD_EXERCISES.onlyBread.meaning]);
    expect(server.asked).toEqual([[umbrella.korean], [GOOD_EXERCISES.onlyBread.korean]]);
  });
});

describe("a line that did not come in", () => {
  it("is never asked again when Claude says that it does not fit", async () => {
    server.pretend.write = (one) => (one.korean === umbrella.korean ? doesNotFit(one) : one.answer);
    server.heardLines([umbrella, hat]);
    expect(meaningsOf(await server.round())).toEqual([hat.meaning]);
    expect((await server.round()).more).toBe(0);
    expect(server.asked).toHaveLength(1);
    expect(server.rows()).toHaveLength(2);
  });

  it("gets one second try when Sona refused it, and it can come in then", async () => {
    server.pretend.write = (one, time) => (one.korean === umbrella.korean && time === 1 ? tooNear(one) : one.answer);
    server.heardLines([umbrella, hat]);
    const first = await server.round();
    expect(meaningsOf(first)).toEqual([hat.meaning]);
    expect(first.more).toBeNull();
    expect(await server.round()).toMatchObject({ more: 0, lines: [{}, {}] });
    expect(server.asked[1]).toEqual([umbrella.korean]);
  });

  it("is out after the second try", async () => {
    server.pretend.write = (one) => tooNear(one);
    server.heardLines([umbrella]);
    expect(await server.round()).toMatchObject({ lines: [], isNothingGood: true });
    expect(await server.hasMeanings()).toBe(true);
    expect(await server.round()).toMatchObject({ lines: [], isNothingGood: false, more: 0 });
    await server.round();
    expect(server.asked).toHaveLength(2);
    expect(await server.hasMeanings()).toBe(false);
  });

  it("waits behind the new ones", async () => {
    server.pretend.write = (one) => (one.korean === umbrella.korean ? tooNear(one) : one.answer);
    server.heardLines([umbrella]);
    await server.round();
    server.heardLines(BOUGHT.slice(1, 6));
    await server.round();
    expect(server.asked[1]).not.toContain(umbrella.korean);
    await server.round();
    expect(server.asked[2]).toEqual([umbrella.korean]);
  });

  it("does not stop the others, and only the number of the check comes into the log", async () => {
    const warn = vi.spyOn(server.services.exerciseService, "getRound");
    server.pretend.write = (one) => (one.korean === umbrella.korean ? tooNear(one) : one.answer);
    server.heardLines(BOUGHT.slice(0, 5));
    expect((await server.round()).lines).toHaveLength(4);
    expect((await warn.mock.results[0]!.value).failedChecks).toEqual([6]);
  });

  it("stays new when it is missing in the answer", async () => {
    server.pretend.write = (one, time) => (one.korean === umbrella.korean && time === 1 ? null : one.answer);
    server.heardLines([umbrella, hat]);
    expect(await server.round()).toMatchObject({ more: null, lines: [{ meaning: hat.meaning }] });
    expect(server.rows()).toHaveLength(1);
    expect((await server.round()).lines).toHaveLength(2);
  });

  it("nothing fits, and other lines are new", async () => {
    server.pretend.write = doesNotFit;
    server.heardLines(BOUGHT.slice(0, 7));
    expect(await server.round()).toMatchObject({ lines: [], isNothingGood: true });
    expect(server.asked).toHaveLength(1);
    expect(await server.round()).toMatchObject({ lines: [], isNothingGood: false });
  });
});

describe("a line that changed", () => {
  it("is new with another Korean or another meaning, and costs once", async () => {
    const [id] = await server.readyLines([umbrella]);
    server.known.set(hat.korean, hat);
    run("UPDATE content_blocks SET korean = ? WHERE id = ?", hat.korean, id);
    server.mean(id!, hat);
    expect(meaningsOf(await server.round())).toEqual([hat.meaning]);
    server.mean(id!, { ...hat, meaning: "Topi saya beli." });
    expect(meaningsOf(await server.round())).toEqual(["Topi saya beli."]);
    await server.round();
    expect(server.asked).toHaveLength(2);
    expect(server.rows()).toMatchObject([{ tries: 1 }]);
  });

  it("while Claude writes: nothing is saved for its old text", async () => {
    const [id] = server.heardLines([umbrella]);
    server.pretend.before = async () => void run("UPDATE content_blocks SET korean = ? WHERE id = ?", "비가 와요.", id);
    expect((await server.round()).lines).toEqual([]);
    expect(server.rows()).toEqual([]);
  });

  it("an open round goes on with the old text, until the line is prepared again", async () => {
    const [blockId] = await server.readyLines([umbrella]);
    const [{ id }] = (await server.round()).lines;
    run("UPDATE content_blocks SET korean = ? WHERE id = ?", hat.korean, blockId);
    expect(await server.show(id)).toMatchObject({ kind: "line", lesson: { text: umbrella.korean } });
    server.known.set(hat.korean, hat);
    server.mean(blockId!, hat);
    await server.round();
    expect(await server.show(id)).toEqual({ kind: "changed" });
    expect(await server.next({ id, pieces: [], form: null })).toEqual({ kind: "changed" });
  });

  it("goes away with its line, its lesson and with Clear", async () => {
    const [first] = await server.readyLines([umbrella, hat]);
    run("DELETE FROM content_blocks WHERE id = ?", first);
    expect(server.rows()).toHaveLength(1);
    await server.post("settings/clearAnnotationCache");
    expect(server.rows()).toEqual([]);
    expect(await server.hasMeanings()).toBe(false);
  });

  it("a saved answer is checked with the checks of now", async () => {
    await server.readyLines([umbrella]);
    const [row] = server.rows();
    run("UPDATE line_exercises SET answer = ?", JSON.stringify(tooNear(umbrella)));
    expect((await server.round()).lines).toHaveLength(1);
    expect(server.asked).toHaveLength(1);
    run("UPDATE line_exercises SET answer = 'x', tries = 2");
    expect((await server.round()).lines).toEqual([]);
    run("UPDATE line_exercises SET answer = ?", row!.answer);
    expect((await server.round()).lines).toHaveLength(1);
    expect(server.asked).toHaveLength(1);
  });
});

describe("the request", () => {
  it("is one for two rounds at the same time, and no line is paid two times", async () => {
    server.heardLines(BOUGHT.slice(0, 5));
    const rounds = await Promise.all([server.round(), server.round(), server.round()]);
    expect(rounds.map(({ lines }) => lines.length)).toEqual([5, 5, 5]);
    expect(server.asked).toHaveLength(1);
  });

  it("fails: the reason, and the next one asks again", async () => {
    server.heardLines([umbrella]);
    server.pretend.before = async () => claudeFailure(529);
    const failed = await server.call("build/getRound", { without: [], language: "id" });
    expect(failed.statusCode).toBe(424);
    expect(failed.json().error.message).toMatch(/Claude/);
    expect(server.rows()).toEqual([]);
    server.pretend.before = async () => undefined;
    expect((await server.round()).lines).toHaveLength(1);
  });

  it("fails, and ready lines are there: the round has only these", async () => {
    await server.readyLines([umbrella]);
    server.heardLines([hat]);
    server.pretend.before = async () => claudeFailure(529);
    expect(await server.round()).toMatchObject({ lines: [{ meaning: umbrella.meaning }], more: null });
  });

  it.each([
    ["no text", () => claudeAnswer("no text")],
    ["cut off", () => claudeAnswer({ lines: [] }, "max_tokens")],
    ["no line", () => claudeAnswer({ lines: [] })],
  ])("has a bad answer (%s): nothing is saved", async (_name, answer) => {
    server.heardLines([umbrella]);
    server.pretend.before = async () => answer();
    expect((await server.call("build/getRound", { without: [], language: "id" })).statusCode).toBe(424);
    expect(server.rows()).toEqual([]);
  });

  it("needs a key only for new lines", async () => {
    const other = await createExerciseServer({ hasKey: false });
    other.heardLines([umbrella]);
    const failed = await other.call("build/getRound", { without: [], language: "id" });
    expect([failed.statusCode, failed.json().error.message]).toEqual([424, "Sona has no key for Claude yet."]);
    await other.close();
  });

  it("asks nobody for Check, Next piece and Today", async () => {
    await server.readyLines([umbrella]);
    const [{ id }] = (await server.round()).lines;
    await server.next({ id, pieces: [], form: null });
    await server.show(id);
    await server.hasMeanings();
    expect(server.asked).toEqual([]);
    expect(server.speak).not.toHaveBeenCalled();
  });
});

describe("a line that was prepared before 034", () => {
  const old = BOUGHT.slice(0, 12).map((one) => {
    const { answer, ...line } = structuredClone(one);
    answer.words.forEach(({ particles }) => particles.forEach((particle) => { delete particle.without; delete particle.newMeaning; }));
    return { ...line, answer };
  });
  const [oldUmbrella] = old as [ExerciseCase];
  /** Saved without the new part, and asked with it from now on. */
  async function oldLines(cases = [oldUmbrella]) {
    server.pretend.write = (one) => old.find(({ korean }) => korean === one.korean)!.answer;
    server.heardLines(cases);
    for (let done = 0; done < cases.length; done += 5) await server.round();
    // The rounds above asked some lines again. Now all are as after the first time.
    run("UPDATE line_exercises SET tries = 1");
    server.asked.length = 0;
    BOUGHT.forEach((one) => server.known.set(one.korean, one));
    server.pretend.write = (one) => one.answer;
  }
  const answerOf = () => JSON.parse(server.rows()[0]!.answer);
  const WITHOUT = { pieces: [{ kind: "word", text: "오늘" }, { kind: "word", text: "우산" }], form: "샀어요" };

  it("is ready, and Today asks nobody", async () => {
    await oldLines();
    expect(await server.hasMeanings()).toBe(true);
    expect(server.asked).toEqual([]);
  });

  it("is asked once more in a round, and is complete then", async () => {
    await oldLines();
    const round = await server.round();
    expect(server.asked).toEqual([[umbrella.korean]]);
    expect(server.rows()).toMatchObject([{ tries: 2 }]);
    expect(answerOf()).toEqual(umbrella.answer);
    expect(await server.check({ id: idsOf(round)[0], ...WITHOUT })).toMatchObject({ result: "right-too", missing: null });
    await server.round();
    expect(server.asked).toHaveLength(1);
  });

  it("waits behind the new lines and the second tries", async () => {
    await oldLines(old.slice(0, 5));
    const refused = BOUGHT[5]!;
    server.pretend.write = (one) => (one.korean === refused.korean ? { ...one.answer, extra: { text: "을", does: "yang dibeli" } } : one.answer);
    server.heardLines([refused]);
    await server.round();
    // One new line, and four old ones beside it.
    expect(server.asked[0]).toHaveLength(5);
    expect(server.asked[0]![0]).toBe(refused.korean);
    server.heardLines(BOUGHT.slice(6, 9));
    await server.round();
    expect(server.asked[1]!.slice(0, 3).sort()).toEqual(BOUGHT.slice(6, 9).map(({ korean }) => korean).sort());
    expect(server.asked[1]![3]).toBe(refused.korean);
    expect(server.asked[1]).toHaveLength(5);
  });

  it.each<[string, (one: ExerciseCase) => WrittenExercise | null]>([
    ["fails a check", tooNear],
    ["says that the line does not fit", doesNotFit],
    ["has another line only", () => null],
  ])("stays when the new answer %s, and is asked at most two more times", async (_name, write) => {
    await oldLines();
    server.pretend.write = (one) => (one.korean === umbrella.korean ? write(one) : one.answer);
    const before = server.rows()[0]!;
    server.heardLines([hat]);
    expect(meaningsOf(await server.round())).toEqual(meanings([umbrella, hat]));
    const rowOf = () => server.rows().find(({ korean }) => korean === umbrella.korean);
    expect(rowOf()).toEqual({ ...before, tries: 2 });
    for (let count = 0; count < 3; count += 1) {
      // Alone in its request, an answer without it is no answer.
      expect(meaningsOf(await server.round())).toContain(umbrella.meaning);
    }
    expect(rowOf()).toEqual({ ...before, tries: 3 });
    expect(server.asked.filter((lines) => lines.includes(umbrella.korean))).toHaveLength(2);
  });

  it("starts the round when Claude cannot be reached, and this is no try", async () => {
    await oldLines();
    server.pretend.before = async () => claudeFailure(529);
    expect((await server.round()).lines).toHaveLength(1);
    expect(server.rows()).toMatchObject([{ tries: 1 }]);
  });

  it("starts the round at the limit, and this is no try", async () => {
    await oldLines();
    const limited = vi.spyOn(server.services.exerciseService as any, "prepare").mockRejectedValue(new PaidLimitError(60_000));
    expect((await server.round()).lines).toHaveLength(1);
    expect(limited).toHaveBeenCalled();
    expect(server.rows()).toMatchObject([{ tries: 1 }]);
  });

  it("an answer that is cut off was paid, so it is a try", async () => {
    await oldLines();
    server.pretend.before = async () => claudeAnswer({ lines: [] }, "max_tokens");
    for (let count = 0; count < 4; count += 1) expect((await server.round()).lines).toHaveLength(1);
    expect(server.asked).toHaveLength(2);
    expect(server.rows()).toMatchObject([{ tries: 3 }]);
  });

  it("without a particle it is complete", async () => {
    const { noParticle } = GOOD_EXERCISES;
    await server.readyLines([noParticle]);
    await server.round();
    expect(server.asked).toEqual([]);
  });

  it("an open round says that the line changed, when it was prepared again", async () => {
    await oldLines();
    server.pretend.before = async () => claudeFailure(529);
    const [id] = idsOf(await server.round());
    server.pretend.before = async () => undefined;
    await server.round();
    expect(await server.show(id!)).toEqual({ kind: "changed" });
  });
});

describe("after Check", () => {
  it("has both lines, the lesson, the clip and the saved breakdown", async () => {
    const [blockId] = await server.readyLines([umbrella]);
    const [{ id }] = (await server.round()).lines;
    const pieces = [{ kind: "word", text: "우산" }, { kind: "particle", text: "을" }];
    expect(await server.check({ id, pieces, form: "샀어요" })).toMatchObject({
      kind: "line", result: "other", blockId, contentItemId: "lesson:1", lessonTitle: "Lesson 1", clip: null, breakdown: null,
      yours: { text: "우산을 샀어요." }, lesson: { text: umbrella.korean },
    });
    await server.say(blockId!);
    run("INSERT INTO line_breakdowns VALUES (?, 'id', ?, ?, 0, 1, NULL, 1, 'm', 1)", blockId, umbrella.korean, umbrella.meaning);
    expect(await server.show(id)).toMatchObject({
      result: "shown", breakdown: "nothing", clip: { state: "ready", audioUrl: expect.stringMatching(/^\/audio\//) },
    });
  });

  it("an id that is not there says changed, and odd input is refused", async () => {
    expect(await server.show("nobody")).toEqual({ kind: "changed" });
    expect((await server.call("build/check", { id: "x", pieces: [{ kind: "verb", text: "x" }], form: null })).statusCode).toBe(400);
  });
});

describe("a whole round with ready lines", () => {
  it("changes no row of any table", async () => {
    await server.readyLines(BOUGHT.slice(0, 5));
    const before = server.tables();
    const { lines } = await server.round();
    for (const { id } of lines) {
      await server.next({ id, pieces: [], form: null });
      await server.check({ id, pieces: [{ kind: "word", text: "우산" }], form: "샀어요" });
    }
    await server.round(lines.map(({ id }: any) => id));
    await server.hasMeanings();
    expect(server.tables()).toEqual(before);
  });
});
