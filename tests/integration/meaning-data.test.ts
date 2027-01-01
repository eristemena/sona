import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pickCardTexts } from "../../packages/domain/src/content/card-texts.js";
import { createMeanings, MIGRATION, wordsOf, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(() => server.close());

const INDONESIAN = {
  meaning: "payung",
  grammarPattern: "kata benda + 이/가",
  grammarDetails: "Sopan. 이/가 menandai subjek.",
  sentenceTranslation: "Payungnya bagus.",
};
const NOTHING = { meaning: null, grammarPattern: null, grammarDetails: null, sentenceTranslation: null };
const cardTexts = () => server.services.contentRepository.cardTexts;
const setLanguage = (language: string) => server.api("settings/setMeaningLanguage", language);

describe("the new tables", () => {
  it("are really there, with the old rows as they were", () => {
    server.addCards(wordsOf(3));
    const before = server.oldRows();
    const tables = ["card_indonesian", "line_indonesian", "annotations_indonesian"];
    tables.forEach((table) => server.database.exec(`DROP TABLE ${table}`));
    server.database.exec(MIGRATION);

    expect(server.oldRows()).toEqual(before);
    tables.forEach((table) => expect(server.rowsOf(table)).toEqual([]));
    expect(server.database.prepare("SELECT MAX(version) FROM schema_migrations").pluck().get()).toBe(24);
  });

  it("lose the Indonesian together with its card and its line", async () => {
    const [id] = server.addCards(["우산이"], INDONESIAN, "id");
    const lesson = server.lesson(["비가 와요."]);
    await server.api("reading/ensureLineText", { blockId: lesson.blockIds[0], language: "id" });
    expect([server.rowsOf("card_indonesian").length, server.rowsOf("line_indonesian").length]).toEqual([1, 1]);

    server.database.prepare("DELETE FROM review_cards WHERE id = ?").run(id);
    server.database.prepare("DELETE FROM content_library_items WHERE id = ?").run(lesson.id);
    expect([server.rowsOf("card_indonesian").length, server.rowsOf("line_indonesian").length]).toEqual([0, 0]);
  });
});

describe("which side a card shows", () => {
  const english = { ...NOTHING, meaning: "umbrella", grammarPattern: "noun" };
  const indonesian = { ...NOTHING, meaning: "payung", sentenceTranslation: "Ini payung." };

  it.each([
    ["the wanted one", { en: english, id: indonesian }, "id", indonesian, "id"],
    ["the other one, never a mix", { en: english, id: { ...indonesian, meaning: " " } }, "id", english, "en"],
    ["the other one, in the other direction", { en: { ...english, meaning: null }, id: indonesian }, "en", indonesian, "id"],
    ["nothing, in the wanted one", { en: NOTHING, id: NOTHING }, "id", NOTHING, "id"],
    ["never Indonesian on a page from before", { en: NOTHING, id: indonesian }, null, NOTHING, "en"],
  ] as const)("%s", (_name, sides, wanted, texts, language) => {
    expect(pickCardTexts(sides, wanted)).toEqual({ ...texts, language });
  });
});

describe("the missing cards", () => {
  it("are all without a meaning, also the waiting, the known and the empty ones", async () => {
    const [first, known] = server.addCards(wordsOf(52));
    const [empty] = server.addCards(["빈말"], null);
    server.addCards(["새말"], INDONESIAN, "id");
    await server.api("review/markKnownWord", { canonicalForm: "낱말2", surface: "낱말2", source: "manual", reviewCardId: known });
    const states = server.database.prepare("SELECT DISTINCT activation_state FROM review_cards ORDER BY 1").pluck().all();
    expect(states).toEqual(["active", "deferred", "known"]);

    expect(cardTexts().count()).toEqual({ all: 54, missing: { en: 2, id: 53 }, empty: 1 });
    const missing = cardTexts().listMissing("id");
    expect(missing.map(({ id }) => id)).toEqual(expect.arrayContaining([first, known, empty]));
    expect(missing.find(({ id }) => id === first)).toEqual({
      id: first,
      word: "낱말1",
      sentence: "낱말1 좋아요.",
      otherMeaning: "umbrella",
      parts: { pattern: true, register: true, explanation: true },
    });
    expect(missing.find(({ id }) => id === empty)).toMatchObject({ otherMeaning: null, parts: { pattern: true, register: true, explanation: false } });
  });

  it("get a text only where none is, and a typed pattern stays", () => {
    const [full, half] = server.addCards(["하나", "둘"]);
    cardTexts().edit("id", { reviewCardId: full!, meaning: "satu", grammarPattern: null, grammarDetails: null }, 1);
    cardTexts().edit("id", { reviewCardId: half!, meaning: null, grammarPattern: "pola saya", grammarDetails: null }, 1);
    const before = server.oldRows();

    cardTexts().fill("id", [full!, half!, "gone"].map((id, index) => ({ id, sentence: `${["하나", "둘"][index]} 좋아요.`, texts: INDONESIAN })), "m");
    expect(server.sides(full!).id).toEqual({ ...NOTHING, meaning: "satu" });
    expect(server.sides(half!).id).toEqual({ ...INDONESIAN, grammarPattern: "pola saya" });
    expect(server.oldRows()).toEqual(before);
    expect(server.rowsOf("card_indonesian")).toMatchObject([{ written_by: "owner", model_id: null }, { written_by: "claude", model_id: "m" }]);
  });
});

describe("new cards and own changes", () => {
  it("a new card has the texts of the note on its side, and nothing on the other", () => {
    const [id] = server.addCards(["우산이"], INDONESIAN, "id");
    expect(server.sides(id!)).toEqual({ en: NOTHING, id: INDONESIAN });
    const [other] = server.addCards(["배가"]);
    expect(server.sides(other!).id).toEqual(NOTHING);
  });

  it("is saved with its texts, or not at all", () => {
    server.database.exec("CREATE TRIGGER no_texts BEFORE INSERT ON card_indonesian BEGIN SELECT RAISE(ABORT, 'full'); END");
    expect(() => server.addCards(["우산이"], INDONESIAN, "id")).toThrow("full");
    expect(server.rowsOf("review_cards")).toEqual([]);
  });

  it("a card without an answer of Claude has no text on any side", () => {
    const [id] = server.addCards(["우산이"], null, "id");
    expect(server.sides(id!)).toEqual({ en: NOTHING, id: NOTHING });
    expect(server.rowsOf("card_indonesian")).toEqual([]);
  });

  it.each(["en", "id"] as const)("the form changes only the side %s, and the making never takes a typed text away", async (language) => {
    const other = language === "en" ? "id" : "en";
    const [id] = server.addCards(["우산이"]);
    cardTexts().fill("id", [{ id: id!, sentence: "우산이 좋아요.", texts: INDONESIAN }], "m");
    const before = server.sides(id!);
    const typed = { meaning: "my own", grammarPattern: null, grammarDetails: "note" };

    await server.api("review/updateCardDetails", { reviewCardId: id, language, ...typed });
    expect(server.sides(id!)).toEqual({ [other]: before[other], [language]: { ...before[language], ...typed } });
    await server.make(language);
    expect(server.requests).toEqual([]);
    expect(server.sides(id!)[language].meaning).toBe("my own");
  });

  it("a meaning that is deleted in one language is still there in the other, and can be made again", async () => {
    const [id] = server.addCards(["우산이"], INDONESIAN, "id");
    cardTexts().fill("en", [{ id: id!, sentence: "우산이 좋아요.", texts: { ...INDONESIAN, meaning: "umbrella" } }], "m");
    await server.api("review/updateCardDetails", { reviewCardId: id, language: "id", meaning: null, grammarPattern: null, grammarDetails: null });
    const { cards } = await server.api("review/getQueue", { language: "id" });
    expect(cards[0].back).toMatchObject({ meaning: "umbrella", language: "en" });
    expect(cardTexts().count().missing).toEqual({ en: 0, id: 1 });
  });

  it("says that a card is gone", async () => {
    const input = { reviewCardId: "gone", language: "id", meaning: "x", grammarPattern: null, grammarDetails: null };
    expect((await server.post("review/updateCardDetails", input)).statusCode).toBe(404);
    expect(server.rowsOf("card_indonesian")).toEqual([]);
  });
});

describe("the review dates", () => {
  const RATINGS = ["again", "hard", "good", "easy"];

  /** 20 ratings, with everything that the server says about them. */
  async function review(one: Meanings, language: "en" | "id", clock: { now: number }) {
    one.addCards(wordsOf(12));
    await one.make("id");
    await one.api("settings/setMeaningLanguage", language);
    const texts = one.rowsOf("card_indonesian");
    const seen: unknown[] = [];
    for (let index = 0; index < 20; index += 1) {
      clock.now += 24 * 60 * 60_000;
      const { cards, dueCount, roundSize } = await one.api("review/getQueue", { language: "chosen" });
      const [{ front, back }] = cards;
      expect(back.language).toBe(language);
      const result = await one.api("review/submitRating", { reviewCardId: front.id, rating: RATINGS[index % 4], expectedDueAt: front.dueAt });
      const { ratingId: _ratingId, reviewCardId: _id, ...rest } = result;
      seen.push([front.surface, dueCount, roundSize, cards.map((card: any) => card.front.surface), rest]);
    }
    expect(one.rowsOf("card_indonesian")).toEqual(texts);
    return seen;
  }

  it("are the same in both languages, with the same order and the same numbers", async () => {
    const clock = { now: Date.UTC(2026, 11, 1) };
    const now = vi.spyOn(Date, "now").mockImplementation(() => clock.now);
    const english = await review(server, "en", clock);
    clock.now = Date.UTC(2026, 11, 1);
    const second = await createMeanings(undefined, { now: () => clock.now });
    const indonesian = await review(second, "id", clock);
    await second.close();
    now.mockRestore();
    expect(indonesian).toEqual(english);
  });

  it("and all old rows stay the same after the switch, the making and a look at every page", async () => {
    const { blockIds, id } = server.lesson(["비가 와요.", "바람도 불어요."]);
    const word = { blockId: blockIds[0], token: "비가", tokenIndex: 0, sentenceContext: "비가 와요." };
    await server.api("reading/lookupWord", { ...word, language: "en" });
    await server.api("reading/ensureLineText", { blockId: blockIds[0], language: "en" });
    server.addCards(wordsOf(4));
    await server.api("review/getQueue", { language: "chosen" });
    const before = server.oldRows();

    await setLanguage("id");
    await server.make("id");
    await server.api("review/getQueue", { language: "chosen" });
    await server.api("shell/getHomeDashboard", { language: "chosen" });
    await server.api("reading/getReadingSession", { contentItemId: id, language: "chosen" });
    await server.api("reading/lookupWord", { ...word, language: "id" });
    await server.api("reading/explainGrammar", { ...word, language: "id" });
    await server.api("reading/ensureLineText", { blockId: blockIds[1], language: "id" });
    await setLanguage("en");
    expect(server.oldRows()).toEqual(before);
  });
});

describe("Today", () => {
  it.each([
    ["the chosen language", INDONESIAN, "id", ["payung", "id"], [null, "en"]],
    ["the other one", undefined, "en", ["umbrella", "en"], ["umbrella", "en"]],
  ] as const)("shows the first card in %s", async (_name, texts, language, expected, forOldPage) => {
    server.addCards(["우산이"], texts, language);
    await setLanguage("id");
    const cardOf = ({ firstCard }: any) => [firstCard.back.meaning, firstCard.back.language];
    expect(cardOf(await server.api("shell/getHomeDashboard", { language: "chosen" }))).toEqual(expected);
    expect(cardOf(await server.api("shell/getHomeDashboard"))).toEqual(forOldPage);
  });
});
