import { readFileSync } from "node:fs";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { claudeFailure } from "../setup/claude.js";
import { createMeanings, goodAnswer, hold, type Asked, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
  server.answerWith(busy);
});
afterEach(() => server.close());

const SENTENCE = "요즘 바빠요?";
const LINE = {
  en: { kind: "adjective", basicForm: "바쁘다", meaning: "to be busy" },
  id: { kind: "adjective", basicForm: "바쁘다", meaning: "sibuk" },
} as const;
type Language = keyof typeof LINE;
const written = (language: Language) => ({ wordKind: "adjective", basicForm: "바쁘다", basicMeaning: LINE[language].meaning });
/** The usual answer, with the line of 바빠요. */
const busy = (asked: Asked) => ({ ...goodAnswer(asked), ...((asked.kind === "word" || asked.kind === "type") && written(asked.language)) });

const lesson = () => server.lesson([SENTENCE]).blockIds[0]!;
const wordIn = (blockId: string, language?: Language) => ({ blockId, token: "바빠요", tokenIndex: 1, sentenceContext: SENTENCE, ...(language && { language }) });
const look = (blockId: string, language: Language = "id") => server.api("reading/lookupWord", wordIn(blockId, language));
const askLine = (blockId: string, language: Language = "id") => server.api("reading/ensureWordType", wordIn(blockId, language));
const explain = (blockId: string, language: Language = "id") => server.api("reading/explainGrammar", wordIn(blockId, language));
const add = (blockId: string, language: Language = "id") =>
  server.api("reading/addToDeck", { blockId, token: "바빠요", sentenceContext: SENTENCE, language, canonicalForm: "바빠요", meaning: "sibuk?" });
const asked = () => server.requests.map(({ kind, language }) => `${kind} ${language}`);
const TABLES = { en: "annotations", id: "annotations_indonesian" };
/** The saved answers as they were before this line. */
function forgetLines() {
  for (const table of Object.values(TABLES)) {
    server.database.exec(`UPDATE ${table} SET response_json = json_remove(response_json, '$.wordKind', '$.basicForm', '$.basicMeaning')`);
  }
}
const savedAnswer = (language: Language = "id") => {
  const { response_json, last_served_at, ...row } = server.rowsOf(TABLES[language])[0] as any;
  const { basicForm, basicMeaning, wordKind, ...texts } = JSON.parse(response_json);
  return { row, texts, line: { wordKind, basicForm, basicMeaning } };
};
const backOf = async (language: Language = "id") =>
  (await server.api("review/getQueue", { language })).cards.find(({ front }: any) => front.surface === "바빠요").back;
const drain = () => server.services.readingSessionService["options"].annotationCacheService.drainRefreshQueue();

describe("a new word", () => {
  it.each(["en", "id"] as const)("has its line in the same answer, in %s", async (language) => {
    const blockId = lesson();
    expect((await look(blockId, language)).wordType).toEqual(LINE[language]);
    expect((await look(blockId, language)).wordType).toEqual(LINE[language]);
    expect(await askLine(blockId, language)).toEqual(LINE[language]);
    expect(asked()).toEqual([`word ${language}`]);
  });

  it("without a clear kind has none, and is not asked again", async () => {
    server.answerWith((one) => ({ ...busy(one), wordKind: "unclear" }));
    const blockId = lesson();
    expect((await look(blockId)).wordType).toBeNull();
    expect(await askLine(blockId)).toBeNull();
    expect(asked()).toEqual(["word id"]);
  });
});

describe("a word that was saved without a line", () => {
  it("shows at once, and one small question adds only the line", async () => {
    const blockId = lesson();
    await explain(blockId);
    forgetLines();
    const before = savedAnswer();

    const old = await look(blockId);
    expect(old).toMatchObject({ meaning: "arti 바빠요", grammarExplanation: "Ini tentang akhiran kata itu." });
    expect(old).not.toHaveProperty("wordType");
    expect(await askLine(blockId)).toEqual(LINE.id);

    expect(savedAnswer()).toEqual({ ...before, line: written("id") });
    expect((await look(blockId)).wordType).toEqual(LINE.id);
    expect(asked()).toEqual(["word id", "type id"]);
    expect(server.requests[1]!.question).toContain("arti 바빠요");
  });

  it.each([
    ["unclear", { wordKind: "unclear" }],
    ["a form that cannot be right", { basicForm: "먹다" }],
  ])("%s is saved with the refused answer, and is not paid again", async (_why, change) => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    server.answerWith((one) => ({ ...busy(one), ...change }));
    expect(await askLine(blockId)).toBeNull();
    expect((await look(blockId)).wordType).toBeNull();
    expect(await askLine(blockId)).toBeNull();
    expect(asked()).toEqual(["word id", "type id"]);
    expect(savedAnswer().line).toEqual({ ...written("id"), ...change });
  });

  it("is asked again at the next tap when Claude did not answer", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    const before = savedAnswer();
    server.answerWith(() => claudeFailure(529));
    expect((await server.post("reading/ensureWordType", wordIn(blockId, "id"))).statusCode).not.toBe(200);
    expect(savedAnswer()).toEqual(before);
    expect(await look(blockId)).not.toHaveProperty("wordType");

    server.answerWith(busy);
    expect(await askLine(blockId)).toEqual(LINE.id);
  });

  it("two taps at the same time make one request, and each language has its own", async () => {
    const blockId = lesson();
    await look(blockId, "id");
    await look(blockId, "en");
    forgetLines();
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, busy(one)));
    const all = Promise.all([askLine(blockId, "id"), askLine(blockId, "id"), askLine(blockId, "en")]);
    release();
    expect(await all).toEqual([LINE.id, LINE.id, LINE.en]);
    expect(asked().slice(2).sort()).toEqual(["type en", "type id"]);
  });

  it("of an old model gets the line from the new answer, for no extra request", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    server.database.exec("UPDATE annotations_indonesian SET model_id = 'old'");
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, busy(one)));
    expect(await look(blockId)).not.toHaveProperty("wordType");
    const line = askLine(blockId);
    release();
    expect(await line).toEqual(LINE.id);
    expect(asked()).toEqual(["word id", "word id"]);
  });

  it("keeps a line that came while the answer of an old model could not be made again", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    const { gate, release } = hold();
    server.answerWith(async (one) => (await gate, busy(one)));
    const line = askLine(blockId);
    await expect.poll(() => server.requests.length).toBe(2);
    server.database.exec("UPDATE annotations_indonesian SET model_id = 'old'");
    const second = hold();
    server.answerWith(async () => (await second.gate, claudeFailure(529)));
    await look(blockId);
    release();
    expect(await line).toEqual(LINE.id);
    second.release();
    await drain();
    expect(savedAnswer().line).toEqual(written("id"));
  });

  it("is not asked for a word that is not all Korean", async () => {
    const sentence = "coffee를 마셔요.";
    const [blockId] = server.lesson([sentence]).blockIds;
    const word = { blockId, token: "coffee를", tokenIndex: 0, sentenceContext: sentence, language: "id" };
    await server.api("reading/lookupWord", word);
    forgetLines();
    expect((await server.api("reading/lookupWord", word)).wordType).toBeNull();
    expect(await server.api("reading/ensureWordType", word)).toBeNull();
    expect(asked()).toEqual(["word id"]);
  });

  it("is not asked for a word that has no saved answer any more", async () => {
    expect(await askLine(lesson())).toBeNull();
    expect(asked()).toEqual([]);
  });
});

describe("Explain grammar", () => {
  it("does not change a line that is there", async () => {
    const blockId = lesson();
    await look(blockId);
    server.answerWith((one) => ({ ...busy(one), wordKind: "noun", basicForm: "바" }));
    expect(await explain(blockId)).toMatchObject({ wordType: LINE.id, grammarExplanation: "Ini tentang akhiran kata itu." });
    expect((await look(blockId)).wordType).toEqual(LINE.id);
  });

  it("brings the line when there was none", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    expect((await explain(blockId)).wordType).toEqual(LINE.id);
    expect(await askLine(blockId)).toEqual(LINE.id);
    expect(asked()).toEqual(["word id", "word id"]);
  });

  it("and the small question at the same time lose nothing of each other", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    const { gate, release } = hold();
    server.answerWith(async (one) => (one.kind === "type" && (await gate), { ...busy(one), ...(one.kind === "word" && { basicMeaning: "repot" }) }));
    const late = askLine(blockId);
    expect((await explain(blockId)).wordType).toEqual({ ...LINE.id, meaning: "repot" });
    release();
    expect(await late).toEqual({ ...LINE.id, meaning: "repot" });
    expect(await look(blockId)).toMatchObject({ wordType: { meaning: "repot" }, grammarExplanation: "Ini tentang akhiran kata itu." });
  });
});

describe("a card", () => {
  it("gets the line with Add to deck, also from a page of before", async () => {
    const blockId = lesson();
    await look(blockId);
    await add(blockId);
    expect((await backOf()).wordType).toEqual(LINE.id);
  });

  it("that was added before the line came gets it too", async () => {
    const blockId = lesson();
    await look(blockId);
    forgetLines();
    await add(blockId);
    expect((await backOf()).wordType).toBeNull();
    await askLine(blockId);
    expect((await backOf()).wordType).toEqual(LINE.id);
  });

  it("from before gets it when its word is tapped again in its sentence, and only then", async () => {
    const blockId = lesson();
    const [other] = server.lesson(["정말 바빠요."]).blockIds;
    await add(blockId);
    await server.api("reading/lookupWord", { ...wordIn(other!, "id"), sentenceContext: "정말 바빠요." });
    expect((await backOf()).wordType).toBeNull();
    await look(blockId);
    expect((await backOf()).wordType).toEqual(LINE.id);
  });

  it("has one kind and one basic form, and a meaning for each language", async () => {
    const blockId = lesson();
    await look(blockId, "id");
    await add(blockId, "id");
    // The side of the card that shows is Indonesian, so the brackets are too.
    expect((await backOf("en")).wordType).toEqual(LINE.id);

    await server.api("review/updateCardDetails", {
      reviewCardId: (await server.api("review/getQueue", { language: "id" })).cards[0].front.id,
      language: "en", meaning: "busy?", grammarPattern: null, grammarDetails: null,
    });
    expect((await backOf("en")).wordType).toEqual({ ...LINE.id, meaning: null });
    server.answerWith((one) => ({ ...busy(one), wordKind: "verb" }));
    await look(blockId, "en");
    expect((await backOf("en")).wordType).toEqual(LINE.en);
    expect((await backOf("id")).wordType).toEqual(LINE.id);
  });

  it("does not get the meaning of another basic form", async () => {
    const blockId = lesson();
    await look(blockId, "id");
    await add(blockId, "id");
    server.answerWith((one) => ({ ...busy(one), basicForm: "바르다", basicMeaning: "to be right" }));
    await look(blockId, "en");
    expect(server.rowsOf("card_word_types")).toMatchObject([{ basic_form: "바쁘다", meaning_en: null, meaning_id: "sibuk" }]);
  });

  it("gets both meanings at once when the word was tapped in both languages", async () => {
    const blockId = lesson();
    await look(blockId, "id");
    await look(blockId, "en");
    await add(blockId, "id");
    expect(server.rowsOf("card_word_types")).toMatchObject([{ meaning_en: "to be busy", meaning_id: "sibuk" }]);
  });

  it("keeps the line after a rating, Edit card and Clear, and loses it only with the card", async () => {
    const blockId = lesson();
    await look(blockId);
    const { reviewCardId } = await add(blockId);
    const line = server.rowsOf("card_word_types");
    await server.api("review/updateCardDetails", { reviewCardId, language: "id", meaning: "repot", grammarPattern: null, grammarDetails: null });
    await server.api("review/submitRating", { reviewCardId, rating: "again" });
    await server.api("settings/clearAnnotationCache");
    expect(server.rowsOf("card_word_types")).toEqual(line);
    server.database.prepare("DELETE FROM review_cards WHERE id = ?").run(reviewCardId);
    expect(server.rowsOf("card_word_types")).toEqual([]);
  });
});

describe("the new table", () => {
  it("comes empty, and all old rows stay as they were", async () => {
    const blockId = lesson();
    await look(blockId);
    await add(blockId);
    const before = server.oldRows();
    server.database.exec("DROP TABLE card_word_types");
    server.database.exec(readFileSync("packages/data/src/sqlite/migrations/019_content_library_v8.sql", "utf8"));
    expect(server.oldRows()).toEqual(before);
    expect(server.rowsOf("card_word_types")).toEqual([]);
    expect(server.database.prepare("SELECT name FROM schema_migrations WHERE version = 19").pluck().get()).toBe("019_content_library_v8");
  });
});
