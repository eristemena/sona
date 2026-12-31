import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createMeanings, goodAnswer, hold, type Asked, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(() => server.close());

const LINES = ["비가 와요.", "우산이 있어요.", "같이 가요."];
const FAILED = "Claude could not give a good answer. Try again.";
const wordOf = (blockId: string, language: string) => ({ blockId, token: "비가", tokenIndex: 0, sentenceContext: LINES[0]!, language });
const look = (blockId: string, language: string) => server.api("reading/lookupWord", wordOf(blockId, language));
const lines = (blockId: string, language: string) => server.api("reading/ensureLineText", { blockId, language });
const asked = () => server.requests.map(({ kind, language }) => `${kind} ${language}`);
const count = (table: string) => server.rowsOf(table).length;

describe("a word", () => {
  it("is asked and saved in its own language, and the second tap asks nothing", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    expect(await look(blockId!, "id")).toMatchObject({ meaning: "arti 비가", register: "sopan", sentenceTranslation: "Ini kalimat yang bagus." });
    expect(await look(blockId!, "en")).toMatchObject({ meaning: "meaning 비가", register: "polite" });
    expect(await look(blockId!, "id")).toMatchObject({ meaning: "arti 비가" });
    expect(await look(blockId!, "en")).toMatchObject({ meaning: "meaning 비가" });
    expect(asked()).toEqual(["word id", "word en"]);
    expect([count("annotations"), count("annotations_indonesian")]).toEqual([1, 1]);
  });

  it("gets its grammar in the language of the note", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    await look(blockId!, "id");
    const { grammarExplanation } = await server.api("reading/explainGrammar", wordOf(blockId!, "id"));
    expect(grammarExplanation).toBe("Ini tentang akhiran kata itu.");
    expect((await look(blockId!, "en")).grammarExplanation).toBeNull();
    expect((await look(blockId!, "id")).grammarExplanation).toBe(grammarExplanation);
  });

  it("both languages at the same time are two requests, each with its own answer", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, goodAnswer(one)));
    const both = Promise.all([look(blockId!, "id"), look(blockId!, "en")]);
    release();
    expect((await both).map(({ meaning }) => meaning)).toEqual(["arti 비가", "meaning 비가"]);
  });

  it("an answer of an old model is made again only in the language that was opened", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    await look(blockId!, "id");
    await look(blockId!, "en");
    server.database.exec("UPDATE annotations SET model_id = 'old'; UPDATE annotations_indonesian SET model_id = 'old'");
    expect((await look(blockId!, "id")).meaning).toBe("arti 비가");
    await server.services.readingSessionService["options"].annotationCacheService.drainRefreshQueue();
    expect(asked()).toEqual(["word id", "word en", "word id"]);
    const modelOf = (table: string) => server.database.prepare(`SELECT model_id FROM ${table}`).pluck().get();
    expect(modelOf("annotations")).toBe("old");
    expect(modelOf("annotations_indonesian")).not.toBe("old");
  });

  it("in both languages is never asked again because of its age", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    await look(blockId!, "id");
    await look(blockId!, "en");
    server.database.exec("UPDATE annotations SET refreshed_at = 1, stale_after = 1; UPDATE annotations_indonesian SET refreshed_at = 1, stale_after = 1");
    expect([(await look(blockId!, "id")).meaning, (await look(blockId!, "en")).meaning]).toEqual(["arti 비가", "meaning 비가"]);
    await server.services.readingSessionService["options"].annotationCacheService.drainRefreshQueue();
    expect(asked()).toEqual(["word id", "word en"]);
  });

  it("answers of an old model in both languages at the same time are both made again", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    await look(blockId!, "id");
    await look(blockId!, "en");
    server.database.exec("UPDATE annotations SET model_id = 'old'; UPDATE annotations_indonesian SET model_id = 'old'");
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, goodAnswer(one)));
    await look(blockId!, "id");
    await look(blockId!, "en");
    release();
    await server.services.readingSessionService["options"].annotationCacheService.drainRefreshQueue();
    expect(asked()).toEqual(["word id", "word en", "word id", "word en"]);
    expect([(await look(blockId!, "id")).meaning, (await look(blockId!, "en")).meaning]).toEqual(["arti 비가", "meaning 비가"]);
  });

  it("in the wrong language is not saved, and the next tap asks again", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    server.answerWith((one) => goodAnswer({ ...one, language: "en" }));
    const refused = await server.post("reading/lookupWord", wordOf(blockId!, "id"));
    expect(refused.json().error.message).toBe(FAILED);
    expect([count("annotations"), count("annotations_indonesian")]).toEqual([0, 0]);

    server.answerWith(goodAnswer);
    expect((await look(blockId!, "id")).meaning).toBe("arti 비가");
  });
});

describe("a line", () => {
  it("is asked and saved in its own language, and the English stays", async () => {
    const { blockIds, id } = server.lesson(LINES);
    await lines(blockIds[0]!, "en");
    const english = server.rowsOf("line_english");
    const answer = await lines(blockIds[0]!, "id");
    expect(answer.map(({ text }: any) => text)).toEqual([1, 2, 3].map((number) => `Ini kalimat yang bagus. (${number})`));
    await lines(blockIds[2]!, "id");
    expect(asked()).toEqual(["lines en", "lines id"]);
    expect(server.rowsOf("line_english")).toEqual(english);

    const open = async (language?: string) =>
      (await server.api("reading/getReadingSession", language ? { contentItemId: id, language } : id)).blocks[0].translation;
    expect([await open("en"), await open("id"), await open()]).toEqual([
      "This is the good sentence. (1)",
      "Ini kalimat yang bagus. (1)",
      "This is the good sentence. (1)",
    ]);
  });

  it("the same line in both languages at the same time is two requests, and each waits for its own", async () => {
    const { blockIds } = server.lesson(LINES);
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, goodAnswer(one)));
    const all = Promise.all(["en", "id", "en", "id"].map((language) => lines(blockIds[0]!, language)));
    release();
    expect((await all).map(([line]) => line.text)).toEqual([
      "This is the good sentence. (1)",
      "Ini kalimat yang bagus. (1)",
      "This is the good sentence. (1)",
      "Ini kalimat yang bagus. (1)",
    ]);
    expect(asked().sort()).toEqual(["lines en", "lines id"]);
  });

  it("of a very long lesson costs at most 3 requests for one tap", async () => {
    const { blockIds } = server.lesson(Array.from({ length: 200 }, (_, index) => `단어${index + 1}는 좋아요.`));
    await lines(blockIds[0]!, "id");
    await server.services.lineTextService.whenDone();
    expect(asked()).toEqual(["lines id", "lines id", "lines id"]);
    expect(count("line_indonesian")).toBe(120);
  });

  it("does not show the Indonesian of an old text after an edit", async () => {
    const { blockIds, id } = server.lesson(LINES);
    await lines(blockIds[0]!, "id");
    server.database.prepare("UPDATE content_blocks SET korean = '눈이 와요.' WHERE id = ?").run(blockIds[0]);
    const { blocks } = await server.api("reading/getReadingSession", { contentItemId: id, language: "id" });
    expect(blocks.map(({ translation }: any) => Boolean(translation))).toEqual([false, true, true]);
    await lines(blockIds[0]!, "id");
    expect(server.requests[1]!.items.map(({ korean }) => korean)).toEqual(["눈이 와요."]);
  });

  it.each([
    [1, 2, 200],
    [2, 0, 502],
  ])("%i of 3 in the wrong language: %i are saved", async (bad, saved, status) => {
    const { blockIds } = server.lesson(LINES);
    server.answerWith((one: Asked) => ({
      lines: (goodAnswer(one) as { lines: Array<{ number: number; firstWord: string }> }).lines.map((line) => ({
        ...line,
        indonesian: line.number > 3 - bad ? "This is the wrong one." : "Ini yang benar.",
      })),
    }));
    const response = await server.post("reading/ensureLineText", { blockId: blockIds[0], language: "id" });
    expect(response.statusCode === 200).toBe(status === 200);
    expect(count("line_indonesian")).toBe(saved);
  });
});

describe("Listen and build", () => {
  it("shows the saved text in the language of the round, or none", async () => {
    const { blockIds, id } = server.lesson(["오늘은 비가 많이 와요."]);
    await server.api("reading/ensureBlockAudio", { blockId: blockIds[0], speed: "slow" });
    await server.api("reading/flushExposureLog", { entries: [{ blockId: blockIds[0], token: "비가", seenAt: 1 }] });
    await lines(blockIds[0]!, "id");
    const round = async (input: object) => {
      const { language, lines: found } = await server.api("listen/getRound", { without: [], ...input });
      return [language, found[0].translation];
    };
    expect(await round({ language: "id" })).toEqual(["id", "Ini kalimat yang bagus. (1)"]);
    expect(await round({ language: "chosen" })).toEqual(["en", null]);
    expect(await round({})).toEqual(["en", null]);
    await server.api("settings/setMeaningLanguage", "id");
    expect(await round({ language: "chosen" })).toEqual(["id", "Ini kalimat yang bagus. (1)"]);
    expect(id).toBeTruthy();
  });

  it("takes the copy of a line that has the text of the round", async () => {
    const both = [server.lesson(["오늘은 비가 많이 와요."]), server.lesson(["오늘은 비가 많이 와요."])];
    for (const { blockIds } of both) {
      await server.api("reading/ensureBlockAudio", { blockId: blockIds[0], speed: "slow" });
      await server.api("reading/flushExposureLog", { entries: [{ blockId: blockIds[0], token: "비가", seenAt: 1 }] });
    }
    await lines(both[0]!.blockIds[0]!, "en");
    await lines(both[1]!.blockIds[0]!, "id");
    for (const [language, index] of [["en", 0], ["id", 1]] as const) {
      const { id, lines: found } = await server.api("listen/getRound", { without: [], language });
      expect(found.map(({ blockId }: any) => blockId)).toEqual([both[index]!.blockIds[0]]);
      // A round that waits keeps its copy, also in the other language.
      await server.api("listen/goTo", { round: id, line: null, isShown: false });
    }
  });
});

describe("Clear", () => {
  it("empties words and lines in both languages, and cards stay", async () => {
    const [blockId] = server.lesson(LINES).blockIds;
    server.addCards(["우산이"]);
    await server.make("id");
    for (const language of ["en", "id"]) {
      await look(blockId!, language);
      await lines(blockId!, language);
    }
    const cards = [server.rowsOf("review_cards"), server.rowsOf("card_indonesian")];
    await server.api("settings/clearAnnotationCache");
    expect(["annotations", "annotations_indonesian", "line_english", "line_indonesian"].map(count)).toEqual([0, 0, 0, 0]);
    expect([server.rowsOf("review_cards"), server.rowsOf("card_indonesian")]).toEqual(cards);
  });
});

describe("a lesson from cards", () => {
  it("shows and sends the chosen language, or the other one", async () => {
    const texts = { meaning: "payung", grammarPattern: null, grammarDetails: null, sentenceTranslation: null };
    const ids = [...server.addCards(["하나", "둘"], texts, "id"), ...server.addCards(["셋"])];
    for (const reviewCardId of ids) {
      await server.api("review/submitRating", { reviewCardId, rating: "good" });
    }
    await server.api("settings/setMeaningLanguage", "id");
    const choice = await server.api("content/getCardWords", { language: "chosen" });
    expect(choice.language).toBe("id");
    expect(choice.words.map(({ language, meaning }: any) => `${language} ${meaning}`).sort()).toEqual(["en umbrella", "id payung", "id payung"]);
    const old = await server.api("content/getCardWords");
    expect(old.words.map(({ meaning }: any) => meaning).sort()).toEqual(["umbrella", null, null].sort());

    server.answerWith(() => ({ sentences: [] }));
    await server.api("content/startCardLesson", { reviewCardIds: ids, language: "id" });
    await server.services.cardLessonService.whenDone();
    expect(server.requests[0]!.question).toContain("payung");
    expect(server.requests[0]!.question).toContain("umbrella");
  });
});
