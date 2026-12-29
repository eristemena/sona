import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { withoutKoreanBrackets } from "../../packages/domain/src/content/korean-text.js";
import { createMeanings, goodAnswer, type Meanings } from "../setup/meanings.js";

describe("a meaning without Korean in brackets", () => {
  it.each([
    ["a round bracket", "foto (사진 찍다: memotret)", "foto"],
    ["a square bracket", "foto [사진]", "foto"],
    ["no space before it", "foto(사진)", "foto"],
    ["one of two stays", "kamu (sopan) (당신)", "kamu (sopan)"],
    ["in the middle", "foto (사진) keluarga", "foto keluarga"],
    ["at the start", "(사진) foto", "foto"],
    ["before a comma", "foto (사진), gambar", "foto, gambar"],
    ["a bracket in the bracket", "foto (사진을(를) 찍다: memotret)", "foto"],
    ["only letters", "foto (ㅅ)", "foto"],
  ])("%s", (_what, meaning, shown) => {
    expect(withoutKoreanBrackets(meaning)).toBe(shown);
  });

  it.each([
    ["no Korean", "kamu (sopan)"],
    ["no Korean, and odd spaces", " you  (polite) "],
    ["Korean outside a bracket", "foto, dari 사진 찍다"],
    ["only a bracket", "(사진 찍다: memotret)"],
    ["only Korean is left", "사진 (사진: foto)"],
    ["a bracket that does not close", "foto (사진"],
    ["nothing", ""],
  ])("stays letter for letter: %s", (_what, meaning) => {
    expect(withoutKoreanBrackets(meaning)).toBe(meaning);
  });
});

describe.each([
  { language: "en", table: "annotations", column: "english_gloss", written: "photo (사진 찍다: to take a photo)", shown: "photo" },
  { language: "id", table: "annotations_indonesian", column: "meaning", written: "foto (사진 찍다: memotret)", shown: "foto" },
] as const)("the note of a word, in $language", ({ column, language, shown, table, written }) => {
  const SENTENCE = "공원에서 사진을 찍었어요.";
  let server: Meanings;
  let word: Record<string, unknown>;

  beforeEach(async () => {
    server = await createMeanings();
    const [blockId] = server.lesson([SENTENCE]).blockIds;
    word = { blockId, token: "사진을", tokenIndex: 1, sentenceContext: SENTENCE, language };
    server.answerWith((asked) => (asked.kind === "word" ? { ...goodAnswer(asked), meaning: written } : goodAnswer(asked)));
  });
  afterEach(() => server.close());

  const look = () => server.api("reading/lookupWord", word);
  const explain = () => server.api("reading/explainGrammar", word);
  /** All but the time of the last tap, which each tap changes. */
  const saved = () => {
    const { last_served_at: _time, ...row } = server.rowsOf(table)[0] as Record<string, unknown>;
    return row;
  };

  it("is clean in a new and in a saved answer, and the saved text stays", async () => {
    expect((await look()).meaning).toBe(shown);
    const before = saved();
    expect(before[column]).toBe(written);
    expect((await look()).meaning).toBe(shown);
    expect(saved()).toEqual(before);
    expect(server.requests).toHaveLength(1);
  });

  it("is clean with the grammar, new and saved", async () => {
    await look();
    expect((await explain()).meaning).toBe(shown);
    const before = saved();
    expect(before[column]).toBe(written);
    expect((await explain()).meaning).toBe(shown);
    expect(saved()).toEqual(before);
    expect(server.requests).toHaveLength(2);
  });

  it("goes clean on a card", async () => {
    const { canonicalForm, meaning } = await look();
    const { tokenIndex: _place, ...tapped } = word;
    const { reviewCardId } = await server.api("reading/addToDeck", { ...tapped, canonicalForm, meaning });
    expect(server.sides(reviewCardId)[language]?.meaning).toBe(shown);
  });
});
