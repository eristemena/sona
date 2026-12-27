import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { HOST } from "../setup/web-server.js";
import { createMeanings, type Meanings } from "../setup/meanings.js";

let server: Meanings;
let line: string;
let lesson: string;
beforeEach(async () => {
  server = await createMeanings();
  ({ id: lesson, blockIds: [line] } = server.lesson(["비가 많이 와요."]) as { id: string; blockIds: [string] });
  // Everything here has only Indonesian.
  server.addCards(["우산이", "배가", "바다가"], INDONESIAN, "id");
  await server.api("reading/ensureLineText", { blockId: line, language: "id" });
  await server.api("reading/ensureBlockAudio", { blockId: line, speed: "slow" });
  await server.api("reading/flushExposureLog", { entries: [{ blockId: line, token: "비가", seenAt: 1 }] });
  await server.api("settings/setMeaningLanguage", "id");
});
afterEach(() => server.close());

const INDONESIAN = { meaning: "payung", grammarPattern: "akhiran 요", grammarDetails: "Sopan.", sentenceTranslation: "Ini payungnya." };
const word = () => ({ blockId: line, token: "비가", tokenIndex: 0, sentenceContext: "비가 많이 와요." });

/** Each request that asks for a text: as a page from before sends it, and with a language. */
const ASKING: Array<[string, () => unknown, (language: string) => unknown]> = [
  ["review/getQueue", () => 5, (language) => ({ limit: 5, language })],
  ["shell/getHomeDashboard", () => undefined, (language) => ({ language })],
  ["reading/getReadingSession", () => lesson, (language) => ({ contentItemId: lesson, language })],
  ["listen/getRound", () => ({ without: [] }), (language) => ({ without: [], language })],
  ["content/getCardWords", () => undefined, (language) => ({ language })],
  ["reading/lookupWord", word, (language) => ({ ...word(), language })],
  ["reading/explainGrammar", word, (language) => ({ ...word(), language })],
];
const WRITTEN = /payung|sopan|kalimat|arti|akhiran/i;

describe("a request", () => {
  it.each(ASKING)("%s without a language gets English only, also when the switch is on Indonesian", async (method, old) => {
    const response = await server.post(method, old());
    expect(response.statusCode).toBe(200);
    expect(response.body).not.toMatch(WRITTEN);
  });

  it.each(ASKING)("%s with Indonesian gets it", async (method, _old, next) => {
    // Three rated cards, so there are words for a lesson.
    if (method === "content/getCardWords") {
      for (const { id } of server.rowsOf("review_cards") as Array<{ id: string }>) {
        await server.api("review/submitRating", { reviewCardId: id, rating: "good" });
      }
    }
    const response = await server.post(method, next("id"));
    expect(response.statusCode).toBe(200);
    expect(response.body).toMatch(WRITTEN);
  });

  it.each(ASKING)("%s with a language that Sona does not know is refused", async (method, _old, next) => {
    expect((await server.post(method, next("fr"))).statusCode).toBe(400);
  });

  it.each([
    ["settings/setMeaningLanguage", "fr"],
    ["settings/setMeaningLanguage", "chosen"],
    ["settings/setMeaningLanguage", undefined],
    ["review/startCardTexts", "chosen"],
    ["review/startCardTexts", undefined],
  ])("%s with %s is refused", async (method, input) => {
    expect((await server.post(method, input)).statusCode).toBe(400);
    expect(await server.api("settings/getStudyPreferences")).toMatchObject({ meaningLanguage: "id" });
  });

  it("that saves a text without a language saves English", async () => {
    const [id] = server.addCards(["새말"], null);
    await server.api("review/updateCardDetails", { reviewCardId: id, meaning: "new word", grammarPattern: null, grammarDetails: null });
    expect(server.sides(id!)).toMatchObject({ en: { meaning: "new word" }, id: { meaning: null } });
    await server.api("reading/addToDeck", { ...word(), canonicalForm: "비", meaning: "rain", tokenIndex: undefined });
    const rain = server.database.prepare("SELECT id FROM review_cards WHERE canonical_form = '비'").pluck().get() as string;
    expect(server.sides(rain)).toMatchObject({ en: { meaning: "rain" }, id: { meaning: null } });
  });

  it.each(["settings/setMeaningLanguage", "review/getCardTexts", "review/startCardTexts", "review/closeCardTexts", "reading/ensureLineText"])(
    "%s needs the login",
    async (method) => {
      const asked = server.requests.length;
      const response = await server.app.inject({ method: "POST", url: `/api/${method}`, headers: { host: HOST }, payload: { input: "id" } });
      expect(response.statusCode).toBe(401);
      expect(server.requests).toHaveLength(asked);
    },
  );
});
