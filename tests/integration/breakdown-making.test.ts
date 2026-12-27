import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import { claudeFailure } from "../setup/claude.js";
import {
  createMeanings,
  goodAnswer,
  goodBreakdown,
  hold,
  lineOf,
  meaningOfLine,
  type Asked,
  type Meanings,
} from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(() => server.close());

const LINES = ["비가 와요.", "우산이 있어요.", "같이 가요."];
const FAILED = "Claude could not give a good answer. Try again.";
const TABLE = "line_breakdowns";

const breakDown = (blockId: string, language: MeaningLanguage = "id", again = false) =>
  server.api("reading/ensureBreakdown", { blockId, language, again });
const refusal = async (blockId: string, language: MeaningLanguage = "id", again = false) =>
  (await server.post("reading/ensureBreakdown", { blockId, language, again })).json().error?.message;
const asked = () => server.requests.map(({ kind, language }) => `${kind} ${language}`);
const breakdownsAsked = () => server.requests.filter(({ kind }) => kind === "breakdown");
const rows = () => server.rowsOf(TABLE) as any[];
const open = async (contentItemId: string, language: MeaningLanguage = "id") =>
  (await server.api("reading/getReadingSession", { contentItemId, language })).blocks as any[];
/** The lesson with its meanings, as after a tap on "Meaning". */
async function withMeanings(lines = LINES, language: MeaningLanguage = "id") {
  const lesson = server.lesson(lines);
  await server.api("reading/ensureLineText", { blockId: lesson.blockIds[0], language });
  await server.services.lineTextService.whenDone();
  server.requests.length = 0;
  return { ...lesson, first: lesson.blockIds[0]! };
}
const edit = (contentItemId: string, blockId: string, korean: string) =>
  server.api("content/updateContent", { contentItemId, blockOps: [{ op: "edit", blockId, korean }] });
/** The next breakdowns have this reason, so that a test can see which one it got. */
const answerWithReason = (reason: string) =>
  server.answerWith((one) =>
    one.kind === "breakdown"
      ? goodBreakdown(lineOf(one.question), meaningOfLine(one.question), one.language, reason)
      : goodAnswer(one),
  );
/** Claude waits before it answers a breakdown. */
function holdBreakdown(answer: (asked: Asked) => object | Response = goodAnswer) {
  const { gate, release } = hold();
  server.answerWith(async (one) => {
    if (one.kind === "breakdown") {
      await gate;
      return answer(one);
    }
    return goodAnswer(one);
  });
  return release;
}
const untilAsked = async (count = 1) => {
  while (breakdownsAsked().length < count) {
    await new Promise((resolve) => setTimeout(resolve, 2));
  }
};

describe("the table", () => {
  it("is new, and all old rows stay as they were", () => {
    const before = server.oldRows();
    server.database.exec(`DROP TABLE ${TABLE}`);
    server.database.exec(readFileSync("packages/data/src/sqlite/migrations/017_content_library_v6.sql", "utf8"));
    expect(server.oldRows()).toEqual(before);
    expect(rows()).toEqual([]);
    expect(server.database.prepare("SELECT name FROM schema_migrations WHERE version = 17").pluck().get()).toBe(
      "017_content_library_v6",
    );
  });

  it("another Korean does not count, and counts again when the old one is back", async () => {
    const { first, id } = await withMeanings();
    await breakDown(first);
    expect((await open(id))[0].breakdown.rows).toHaveLength(1);

    await edit(id, first, "비가 많이 와요.");
    expect((await open(id))[0]).not.toHaveProperty("breakdown");
    await edit(id, first, LINES[0]!);
    expect((await open(id))[0].breakdown.rows).toHaveLength(1);
  });

  it("another meaning does not count, and counts again when the old one is back", async () => {
    const { first, id } = await withMeanings();
    await breakDown(first);
    const change = (from: string, to: string) =>
      server.database.prepare("UPDATE line_indonesian SET indonesian = ? WHERE indonesian = ?").run(to, from);
    const meaning = "Ini kalimat yang bagus. (1)";
    change(meaning, "Hujan turun.");
    expect((await open(id))[0]).not.toHaveProperty("breakdown");
    change("Hujan turun.", meaning);
    expect((await open(id))[0].breakdown.rows).toHaveLength(1);
  });

  it("goes away with the line and with the lesson", async () => {
    const { blockIds, id } = await withMeanings();
    await breakDown(blockIds[0]!);
    await breakDown(blockIds[1]!);
    await server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: blockIds[0] }] });
    expect(rows().map(({ block_id }) => block_id)).toEqual([blockIds[1]]);
    await server.api("content/deleteContent", id);
    expect(rows()).toEqual([]);
  });

  it("a form that this version does not know, or a broken text, counts as missing until a tap", async () => {
    const { first, id } = await withMeanings();
    await breakDown(first);
    for (const change of ["form = 2", "form = 1, content = 'broken'"]) {
      server.database.exec(`UPDATE ${TABLE} SET ${change}`);
      expect((await open(id))[0]).not.toHaveProperty("breakdown");
      expect(rows()).toHaveLength(1);
    }
    await breakDown(first);
    expect((await open(id))[0].breakdown.rows).toHaveLength(1);
    expect(breakdownsAsked()).toHaveLength(2);
  });
});

describe("one tap", () => {
  it("makes one breakdown from the saved meaning, and saves all of it", async () => {
    const { first, id } = await withMeanings();
    const answer = await breakDown(first);
    expect(answer).toMatchObject({ kind: "breakdown", korean: LINES[0], meaning: "Ini kalimat yang bagus. (1)" });
    expect(asked()).toEqual(["breakdown id"]);
    expect(rows()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ block_id: first, language: "id", korean: LINES[0], is_good: 1, is_for_exercise: 0, form: 1 });
    expect((await open(id)).map(({ breakdown }) => breakdown)).toEqual([answer.breakdown, undefined, undefined]);
  });

  it("gives Claude two lines before and one after, only to read", async () => {
    const { blockIds } = await withMeanings(["하나예요.", "둘이에요.", "셋이에요.", "넷이에요.", "다섯이에요.", "여섯이에요."]);
    await breakDown(blockIds[3]!);
    expect(server.requests[0]!.question.split("\n").slice(0, 4)).toEqual([
      "only to read: 둘이에요.",
      "only to read: 셋이에요.",
      "the line: 넷이에요.",
      "only to read: 다섯이에요.",
    ]);
  });

  it("asks nothing the next time, also after a new start, with an old date and an old model", async () => {
    const { first, id } = await withMeanings();
    const { breakdown } = await breakDown(first);
    server.database.exec(`UPDATE ${TABLE} SET created_at = 1, model_id = 'old'`);

    const again = await createMeanings(server.directory);
    try {
      const saved = await again.api("reading/ensureBreakdown", { blockId: first, language: "id", again: false });
      expect(saved.breakdown).toEqual(breakdown);
      expect((await again.api("reading/getReadingSession", { contentItemId: id, language: "id" })).blocks[0].breakdown).toEqual(breakdown);
      expect(again.requests).toEqual([]);
    } finally {
      await again.app.close();
    }
  });

  it("two taps at the same time are one request, also while the meanings are made first", async () => {
    const [first] = server.lesson(LINES).blockIds;
    const [one, two] = await Promise.all([breakDown(first!), breakDown(first!)]);
    expect(one).toEqual(two);
    expect(asked()).toEqual(["lines id", "breakdown id"]);
  });

  it("both languages at the same time are two requests, each with its own row", async () => {
    const { first } = await withMeanings();
    await server.api("reading/ensureLineText", { blockId: first, language: "en" });
    const [id, en] = await Promise.all([breakDown(first, "id"), breakDown(first, "en")]);
    expect([id.meaning, en.meaning]).toEqual(["Ini kalimat yang bagus. (1)", "This is the good sentence. (1)"]);
    expect(breakdownsAsked()).toHaveLength(2);
    expect(rows().map(({ language }) => language).sort()).toEqual(["en", "id"]);
  });

  it("a line without Korean asks nothing", async () => {
    const [first] = server.lesson(["Hello there."]).blockIds;
    expect((await server.post("reading/ensureBreakdown", { blockId: first, language: "id", again: false })).statusCode).not.toBe(200);
    expect(server.requests).toEqual([]);
  });

  it("a line with 31 Korean words asks nothing, also not for its meaning", async () => {
    const words = (count: number) => Array.from({ length: count }, (_, index) => `낱말${index}`).join(" ");
    const [long, fits] = server.lesson([words(31), words(30)]).blockIds;
    expect(await breakDown(long!)).toEqual({ kind: "too-long" });
    expect(await breakDown(long!, "id", true)).toEqual({ kind: "too-long" });
    expect(server.requests).toEqual([]);
    expect((await breakDown(fits!)).kind).toBe("breakdown");
  });
});

describe("the meaning", () => {
  it("is made first when it is missing, and comes with the answer", async () => {
    const [first] = server.lesson(LINES).blockIds;
    expect(await breakDown(first!)).toMatchObject({ kind: "breakdown", meaning: "Ini kalimat yang bagus. (1)" });
    expect(asked()).toEqual(["lines id", "breakdown id"]);
  });

  it("cannot be made: no breakdown is asked", async () => {
    const [first] = server.lesson(LINES).blockIds;
    server.answerWith(() => claudeFailure(529));
    expect(await refusal(first!)).toBe("Claude does not answer. Try again later.");
    expect(asked()).toEqual(["lines id"]);
  });

  it("stays when the limit comes between the two requests", async () => {
    let calls = 0;
    const { PaidLimitError } = await import("../../packages/services/src/limits/paid-limit.js");
    const limited = await createMeanings(undefined, {
      services: {
        countPaidCall: () => {
          if ((calls += 1) > 1) {
            throw new PaidLimitError(60_000);
          }
        },
      },
    });
    try {
      const { blockIds, id } = limited.lesson(LINES);
      const response = await limited.post("reading/ensureBreakdown", { blockId: blockIds[0], language: "id", again: false });
      expect([response.statusCode, response.json().error.message]).toEqual([429, "You reached the limit for new AI and audio requests. Try again in 1 minute."]);
      expect(limited.requests.map(({ kind }) => kind)).toEqual(["lines"]);
      const { blocks } = await limited.api("reading/getReadingSession", { contentItemId: id, language: "id" });
      expect(blocks[0].translation).toBe("Ini kalimat yang bagus. (1)");
    } finally {
      await limited.close();
    }
  });

  it("is cleared while Claude writes: the page gets the answer, and nothing is saved", async () => {
    const { first } = await withMeanings();
    const release = holdBreakdown();
    const answer = breakDown(first);
    await untilAsked();
    await server.api("settings/clearAnnotationCache");
    release();
    expect((await answer).kind).toBe("breakdown");
    expect(rows()).toEqual([]);
  });
});

describe("a change while Claude writes", () => {
  it.each(["edited", "deleted"])("the line is %s: nothing is saved, and the page says so", async (change) => {
    const { first, id } = await withMeanings();
    const release = holdBreakdown();
    const answer = breakDown(first);
    await untilAsked();
    await (change === "edited"
      ? edit(id, first, "눈이 와요.")
      : server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: first }] }));
    release();
    expect(await answer).toEqual({ kind: "changed" });
    expect(rows()).toEqual([]);
  });

  it.each(["edited", "deleted"])("the line is %s while its meaning is made: no breakdown is asked", async (change) => {
    const { blockIds, id } = server.lesson(LINES);
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, goodAnswer(one)));
    const answer = breakDown(blockIds[0]!);
    while (server.requests.length === 0) {
      await new Promise((resolve) => setTimeout(resolve, 2));
    }
    await (change === "edited"
      ? edit(id, blockIds[0]!, "눈이 와요.")
      : server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: blockIds[0] }] }));
    release();
    expect(await answer).toEqual({ kind: "changed" });
    expect(breakdownsAsked()).toEqual([]);
  });

  it("the line was gone before the tap", async () => {
    expect(await breakDown("gone")).toEqual({ kind: "changed" });
  });

  it("the line moves, the title changes and a word becomes a card: it is saved, and it stays", async () => {
    const { blockIds, id } = await withMeanings();
    const release = holdBreakdown();
    const answer = breakDown(blockIds[1]!);
    await untilAsked();
    await server.api("content/updateContent", { contentItemId: id, title: "Another name", blockOps: [{ op: "delete", blockId: blockIds[0] }] });
    await server.api("reading/addToDeck", {
      blockId: blockIds[1], token: "우산이", canonicalForm: "우산", sentenceContext: LINES[1], language: "id",
    });
    release();
    expect((await answer).kind).toBe("breakdown");
    expect((await open(id))[0]).toMatchObject({ id: blockIds[1], breakdown: { rows: [expect.anything()] } });
  });
});

describe("an answer that is not good", () => {
  it("is not saved, is not asked again by itself, and the log has only the number of the check", async () => {
    const written: string[] = [];
    const logging = await createMeanings(undefined, {
      logger: { level: "warn", stream: { write: (line: string) => void written.push(line) } } as never,
    });
    try {
      const { blockIds } = logging.lesson(LINES);
      await logging.api("reading/ensureLineText", { blockId: blockIds[0], language: "id" });
      logging.answerWith((one) => {
        const answer = goodAnswer(one) as ReturnType<typeof goodBreakdown>;
        return { ...answer, words: answer.words.slice(1) };
      });
      const tap = () => logging.post("reading/ensureBreakdown", { blockId: blockIds[0], language: "id", again: false });
      const response = await tap();
      expect([response.statusCode, response.json().error.message]).toEqual([424, FAILED]);
      expect(logging.rowsOf(TABLE)).toEqual([]);
      expect(logging.requests.filter(({ kind }) => kind === "breakdown")).toHaveLength(1);
      expect(written).toHaveLength(1);
      expect(JSON.parse(written[0]!)).toMatchObject({ failedCheck: 1, msg: "A breakdown did not pass a check." });
      expect(written[0]).not.toMatch(/[가-힣]|kalimat|Error/);

      logging.answerWith((one) => {
        const answer = goodAnswer(one) as ReturnType<typeof goodBreakdown>;
        const pieces = [
          { text: "비", kind: "word", fact: "none" },
          { text: "가", kind: "particle", fact: "past" },
        ];
        return { ...answer, words: [{ text: "비가", pieces }, ...answer.words.slice(1)] };
      });
      await tap();
      expect(JSON.parse(written.pop()!)).toMatchObject({ failedCheck: 9, refusedFact: "past" });

      logging.answerWith(goodAnswer);
      expect((await tap()).json().result.kind).toBe("breakdown");
      expect(written).toHaveLength(1);
    } finally {
      await logging.close();
    }
  });

  it("\"nothing to break down\" is saved, so it is paid once", async () => {
    const { first, id } = await withMeanings();
    server.answerWith(() => ({ good: false, words: [], verbs: [], rows: [], note: "", exercise: false }));
    const answer = { kind: "nothing", korean: LINES[0], meaning: "Ini kalimat yang bagus. (1)" };
    expect(await breakDown(first)).toEqual(answer);
    expect(await breakDown(first)).toEqual(answer);
    expect(breakdownsAsked()).toHaveLength(1);
    expect(rows()[0]).toMatchObject({ is_good: 0, content: null });
    expect((await open(id))[0].breakdown).toBe("nothing");
  });
});

describe("make it again", () => {
  const reasonOf = (answer: any) => answer.breakdown.rows[0].reason;

  it("the new one takes the place of the old one", async () => {
    const { first, id } = await withMeanings();
    await breakDown(first);
    answerWithReason("Ini alasan yang baru.");
    expect(reasonOf(await breakDown(first, "id", true))).toBe("Ini alasan yang baru.");
    expect(rows()).toHaveLength(1);
    expect(reasonOf((await open(id))[0])).toBe("Ini alasan yang baru.");
    // Claude does not see the old one.
    expect(breakdownsAsked()[1]!.question).toBe(breakdownsAsked()[0]!.question);
  });

  it.each([
    ["a wrong one", (one: Asked) => ({ ...(goodAnswer(one) as object), rows: [] }), FAILED],
    ["none", () => claudeFailure(529), "Claude does not answer. Try again later."],
  ] as const)("with %s, the old one stays", async (_name, answer, message) => {
    const { first } = await withMeanings();
    const { breakdown } = await breakDown(first);
    const saved = rows();
    server.answerWith(answer);
    expect(await refusal(first, "id", true)).toBe(message);
    expect(rows()).toEqual(saved);
    expect((await breakDown(first)).breakdown).toEqual(breakdown);
  });

  it("two devices are one request, and a normal tap gets the old one at once", async () => {
    const { first } = await withMeanings();
    await breakDown(first);
    const release = holdBreakdown((one) =>
      goodBreakdown(lineOf(one.question), meaningOfLine(one.question), one.language, "Ini alasan yang baru."),
    );
    const both = Promise.all([breakDown(first, "id", true), breakDown(first, "id", true)]);
    await untilAsked(2);
    expect(reasonOf(await breakDown(first))).toBe("Ini tentang akhiran kata itu.");
    release();
    expect((await both).map(reasonOf)).toEqual(["Ini alasan yang baru.", "Ini alasan yang baru."]);
    expect(breakdownsAsked()).toHaveLength(2);
  });

  it("\"nothing to break down\" can be asked again too", async () => {
    const { first } = await withMeanings();
    server.answerWith(() => ({ good: false, words: [], verbs: [], rows: [], note: "", exercise: false }));
    await breakDown(first);
    server.answerWith(goodAnswer);
    expect((await breakDown(first, "id", true)).kind).toBe("breakdown");
    expect(rows()[0]).toMatchObject({ is_good: 1 });
  });
});

describe("lines that come back in a lesson", () => {
  const CHORUS = ["비가 와요.", "우산이 있어요.", "비가 와요."];
  const RAIN = "Hujan turun.";
  const reasonOf = (answer: any) => answer.breakdown.rows[0].reason;
  const shownReasons = async (id: string, language: MeaningLanguage = "id") =>
    (await open(id, language)).map(({ breakdown }) => (breakdown === "nothing" ? breakdown : breakdown?.rows[0].reason));
  const setMeaning = (blockId: string, meaning: string) =>
    server.database.prepare("UPDATE line_indonesian SET indonesian = ? WHERE block_id = ?").run(meaning, blockId);
  /** The first line and the last one are equal, also in their meaning. */
  async function withChorus(lines = CHORUS) {
    const lesson = await withMeanings(lines);
    const last = lesson.blockIds.at(-1)!;
    setMeaning(lesson.first, RAIN);
    setMeaning(last, RAIN);
    return { ...lesson, last };
  }

  it("share one breakdown, and it is paid once and saved once", async () => {
    const { first, id, last } = await withChorus();
    const answer = await breakDown(first);
    expect(await breakDown(last)).toEqual(answer);
    expect(breakdownsAsked()).toHaveLength(1);
    expect(rows().map(({ block_id }) => block_id)).toEqual([first]);
    expect((await open(id)).map(({ breakdown }) => breakdown)).toEqual([answer.breakdown, undefined, answer.breakdown]);
  });

  it("one from before counts too, also from a later line and from another model", async () => {
    const { first, last } = await withChorus();
    await breakDown(last);
    server.database.exec(`UPDATE ${TABLE} SET created_at = 1, model_id = 'old'`);
    expect((await breakDown(first)).kind).toBe("breakdown");
    expect(breakdownsAsked()).toHaveLength(1);
  });

  it.each<[string, string[], (lesson: { first: string; last: string }) => unknown]>([
    ["another sign", ["비가 와요.", "우산이 있어요.", "비가 와요!"], () => {}],
    ["another meaning", CHORUS, ({ last }) => setMeaning(last, "Hujan.")],
    ["an old form", CHORUS, () => server.database.exec(`UPDATE ${TABLE} SET form = form + 1`)],
  ])("with %s, each line has its own", async (_name, lines, change) => {
    const { first, id, last } = await withChorus(lines);
    await breakDown(first);
    change({ first, last });
    expect((await open(id))[2]).not.toHaveProperty("breakdown");
    await breakDown(last);
    expect(breakdownsAsked()).toHaveLength(2);
    expect(rows()).toHaveLength(2);
  });

  it("each language and each lesson has its own", async () => {
    const { first, id, last } = await withChorus();
    await breakDown(first);
    await server.api("reading/ensureLineText", { blockId: first, language: "en" });
    server.database.exec(`UPDATE line_english SET english = '${RAIN}'`);
    expect(await shownReasons(id, "en")).toEqual([undefined, undefined, undefined]);
    await breakDown(last, "en");
    expect(breakdownsAsked()).toHaveLength(2);

    server.answerWith(goodAnswer);
    const other = server.lesson(CHORUS);
    await server.api("reading/ensureLineText", { blockId: other.blockIds[0], language: "id" });
    setMeaning(other.blockIds[0]!, RAIN);
    expect((await open(other.id))[0]).not.toHaveProperty("breakdown");
    await breakDown(other.blockIds[0]!);
    expect(breakdownsAsked()).toHaveLength(3);
  });

  it("the newest one counts for both, also in the same millisecond", async () => {
    const { first, id, last } = await withChorus();
    await breakDown(first);
    for (const [line, reason] of [[last, "Alasan kedua."], [first, "Alasan ketiga."], [last, "Alasan keempat."]] as const) {
      answerWithReason(reason);
      await breakDown(line, "id", true);
      server.database.exec(`UPDATE ${TABLE} SET created_at = 5`);
      expect(await shownReasons(id)).toEqual([reason, undefined, reason]);
      expect([reasonOf(await breakDown(first)), reasonOf(await breakDown(last))]).toEqual([reason, reason]);
    }
    expect(rows()).toHaveLength(2);

    // The older one counts again when the line of the newest one goes away.
    await server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: last }] });
    expect(await shownReasons(id)).toEqual(["Alasan ketiga.", undefined]);
  });

  it("a newer \"nothing to break down\" counts too, and a newer breakdown after it", async () => {
    const { first, id, last } = await withChorus();
    await breakDown(first);
    server.answerWith(() => ({ good: false, words: [], verbs: [], rows: [], note: "", exercise: false }));
    await breakDown(last, "id", true);
    expect(await shownReasons(id)).toEqual(["nothing", undefined, "nothing"]);
    answerWithReason("Alasan baru.");
    await breakDown(first, "id", true);
    expect(await shownReasons(id)).toEqual(["Alasan baru.", undefined, "Alasan baru."]);
  });

  it("an edit of the first line leaves the breakdown to the other one", async () => {
    const { first, id, last } = await withChorus();
    await breakDown(first);
    await edit(id, first, "눈이 와요.");
    expect(await shownReasons(id)).toEqual([undefined, undefined, expect.any(String)]);
    expect((await breakDown(last)).kind).toBe("breakdown");
    expect(breakdownsAsked()).toHaveLength(1);
  });

  it("without the line that has it, the other one asks once more, and \"Clear\" empties both", async () => {
    const { first, id, last } = await withChorus();
    await breakDown(first);
    await server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: first }] });
    expect(await shownReasons(id)).toEqual([undefined, undefined]);
    await breakDown(last);
    expect(breakdownsAsked()).toHaveLength(2);
    await server.api("settings/clearAnnotationCache");
    expect(await shownReasons(id)).toEqual([undefined, undefined]);
  });

  it.each([false, true])("two taps at the same time are one request, with \"Make it again\": %s", async (again) => {
    const { first, last } = await withChorus();
    if (again) {
      await breakDown(first);
    }
    const before = breakdownsAsked().length;
    const release = holdBreakdown((one) =>
      goodBreakdown(lineOf(one.question), meaningOfLine(one.question), one.language, "Alasan bersama."),
    );
    const both = Promise.all([breakDown(first, "id", again), breakDown(last, "id", again)]);
    await untilAsked(before + 1);
    release();
    expect((await both).map(reasonOf)).toEqual(["Alasan bersama.", "Alasan bersama."]);
    expect(breakdownsAsked()).toHaveLength(before + 1);
    expect(rows().map(({ block_id }) => block_id)).toEqual([first]);
  });

  it("two taps at the same time with another meaning, or in another lesson, are two requests", async () => {
    const { first, last } = await withChorus();
    setMeaning(last, "Hujan.");
    const other = await withChorus();
    const release = holdBreakdown();
    const all = Promise.all([first, last, other.first].map((blockId) => breakDown(blockId)));
    // All three wait already.
    await new Promise((resolve) => setTimeout(resolve, 50));
    release();
    expect((await all).map(({ kind, meaning }) => [kind, meaning])).toEqual([
      ["breakdown", RAIN],
      ["breakdown", "Hujan."],
      ["breakdown", RAIN],
    ]);
    expect(breakdownsAsked()).toHaveLength(3);
    expect(rows().map(({ block_id }) => block_id).sort()).toEqual([first, last, other.first].sort());
  });

  it("two taps before there is a meaning are one request for the meanings and one for the breakdown", async () => {
    const { blockIds } = server.lesson(CHORUS);
    server.answerWith((one) =>
      one.kind === "lines"
        ? { lines: one.items.map(({ korean, number }) => ({ number, firstWord: korean.split(" ")[0], indonesian: RAIN })) }
        : goodAnswer(one),
    );
    const [one, two] = await Promise.all([breakDown(blockIds[0]!), breakDown(blockIds[2]!)]);
    expect(one).toEqual(two);
    expect(asked()).toEqual(["lines id", "breakdown id"]);
  });

  it.each([
    ["edited", false],
    ["deleted", false],
    ["edited", true],
    ["deleted", true],
  ])("the first line is %s while Claude writes: the other one gets it, and it is saved there. Again: %s", async (change, again) => {
    const { first, id, last } = await withChorus();
    if (again) {
      await breakDown(last);
    }
    const before = breakdownsAsked().length;
    const release = holdBreakdown((one) =>
      goodBreakdown(lineOf(one.question), meaningOfLine(one.question), one.language, "Alasan bersama."),
    );
    const one = breakDown(first, "id", again);
    await untilAsked(before + 1);
    const two = breakDown(last, "id", again);
    // The second tap waits already.
    await new Promise((resolve) => setTimeout(resolve, 20));
    await (change === "edited"
      ? edit(id, first, "눈이 와요.")
      : server.api("content/updateContent", { contentItemId: id, blockOps: [{ op: "delete", blockId: first }] }));
    release();
    expect(await one).toEqual({ kind: "changed" });
    expect(reasonOf(await two)).toBe("Alasan bersama.");
    expect(breakdownsAsked()).toHaveLength(before + 1);
    expect(rows().map(({ block_id }) => block_id)).toEqual([last]);
    expect((await shownReasons(id)).at(-1)).toBe("Alasan bersama.");
  });

  it("\"Clear\" while both wait: both get the answer, and nothing is saved", async () => {
    const { first, last } = await withChorus();
    const release = holdBreakdown();
    const both = Promise.all([breakDown(first), breakDown(last)]);
    await untilAsked();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await server.api("settings/clearAnnotationCache");
    release();
    expect((await both).map(({ kind }) => kind)).toEqual(["breakdown", "breakdown"]);
    expect(rows()).toEqual([]);
  });

  it("a request that fails fails for both, and the next tap asks again", async () => {
    const { first, last } = await withChorus();
    server.answerWith(() => claudeFailure(529));
    expect(await Promise.all([refusal(first), refusal(last)])).toEqual(Array(2).fill("Claude does not answer. Try again later."));
    server.answerWith(goodAnswer);
    expect((await breakDown(last)).kind).toBe("breakdown");
  });
});

describe("all other data", () => {
  it("\"Clear\" empties both languages, and cards, ratings and study days never change", async () => {
    server.addCards(["우산이", "비가"]);
    const { first, id } = await withMeanings();
    await server.api("reading/ensureLineText", { blockId: first, language: "en" });
    const study = () => ["review_cards", "review_events", "known_words", "card_indonesian", "content_library_items"].map(server.rowsOf);
    const before = study();

    await breakDown(first, "id");
    await breakDown(first, "en");
    await breakDown(first, "id", true);
    expect(rows()).toHaveLength(2);
    await server.api("settings/clearAnnotationCache");
    expect(rows()).toEqual([]);
    expect((await open(id))[0]).not.toHaveProperty("breakdown");
    expect(study()).toEqual(before);
  });
});
