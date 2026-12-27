import { describe, expect, it } from "vitest";

import {
  buildGrammarDetails,
  partsOf,
  type CardTexts,
  type CardToWrite,
} from "../../packages/domain/src/content/card-texts.js";
import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { CLAUDE_KEY, claudeAnswer, pretendClaude } from "../setup/claude.js";

const FAILED = "Claude could not give a good answer. Try again.";
const ALL = { pattern: true, register: true, explanation: true };

const card = (word: string, change: Partial<CardToWrite> = {}): CardToWrite => ({
  word,
  sentence: `${word} 좋아요.`,
  otherMeaning: "umbrella",
  parts: ALL,
  ...change,
});
const CARDS = [card("우산이"), card("배가", { otherMeaning: "pear" }), card("바다가"), card("집이")];

/** What Claude writes for a card. */
const writtenFor = ({ word }: CardToWrite, index: number, change: Record<string, unknown> = {}) => ({
  number: index + 1,
  word,
  meaning: `arti ${index + 1}`,
  pattern: "kata benda + 이/가",
  register: "sopan",
  explanation: "이/가 menandai kata yang dibicarakan di kalimat ini.",
  sentence: "Aku suka yang ini.",
  ...change,
});

async function write(cards: CardToWrite[], answers: unknown[], language: MeaningLanguage = "id") {
  const { fetch, requests } = pretendClaude(() => claudeAnswer({ cards: answers }));
  const text = new ClaudeText(new Claude({ getKey: () => CLAUDE_KEY, fetch }), "claude-sonnet-5-6");
  const result = await text.writeCardTexts(cards, language).catch((error: Error) => error.message);
  const { messages, output_config, system } = requests[0]!.body!;
  return { result, requests, system: system as string, question: messages[0].content as string, schema: output_config.format.schema };
}
const writeWith = async (edit: (answers: any[]) => unknown[]) => (await write(CARDS, edit(CARDS.map((one, index) => writtenFor(one, index))))).result;
const meaningsOf = (result: Array<CardTexts | null> | string) =>
  typeof result === "string" ? result : result.map((texts) => texts && texts.meaning);

describe("what Claude gets for cards", () => {
  it("the word, its sentence, the other meaning and which parts to write, in one request", async () => {
    const { question, requests, schema, system } = await write(CARDS, CARDS.map((one, index) => writtenFor(one, index)));
    expect(requests).toHaveLength(1);
    expect(question).toContain("1. 우산이\nsentence: 우산이 좋아요.\nmeaning in English: umbrella\nwrite: meaning, sentence, pattern, register, explanation");
    expect(question).toContain("2. 배가\nsentence: 배가 좋아요.\nmeaning in English: pear");
    expect(system).toContain("The meaning in English is there only to choose the same sense");
    expect(system).toContain("Indonesian");
    expect(schema.properties.cards.items.required).toEqual([
      "number", "word", "meaning", "pattern", "register", "explanation", "sentence",
    ]);
  });

  it("asks only for the parts that the card has", async () => {
    const none = { pattern: false, register: false, explanation: false };
    const { question, result } = await write(
      [
        card("하나", { parts: none }),
        card("둘", { parts: { ...none, register: true } }),
        card("셋", { sentence: null, otherMeaning: null, parts: { ...none, pattern: true } }),
      ],
      ["하나", "둘", "셋"].map((word, index) => writtenFor(card(word), index)),
    );
    const [first, second, third] = question.split(/\n(?=\d+\. )/).slice(-3);
    expect(first).toMatch(/write: meaning, sentence$/);
    expect(second).toMatch(/write: meaning, sentence, register$/);
    expect(third).toBe("3. 셋\nwrite: meaning, pattern");
    // Also when Claude writes more.
    expect(result).toEqual([
      { meaning: "arti 1", grammarPattern: null, grammarDetails: null, sentenceTranslation: "Aku suka yang ini." },
      { meaning: "arti 2", grammarPattern: null, grammarDetails: "Sopan.", sentenceTranslation: "Aku suka yang ini." },
      { meaning: "arti 3", grammarPattern: "kata benda + 이/가", grammarDetails: null, sentenceTranslation: null },
    ]);
  });

  it("works for English too, with the Indonesian to choose the sense", async () => {
    const english = { meaning: "pear", pattern: "noun + 이/가", register: "polite", explanation: "It is the subject.", sentence: "I like the pear." };
    const { question, result, system } = await write([card("배가", { otherMeaning: "buah pir" })], [writtenFor(card("배가"), 0, english)], "en");
    expect(question).toContain("meaning in Indonesian: buah pir");
    expect(system).not.toContain("kamu");
    expect(result).toEqual([
      { meaning: "pear", grammarPattern: "noun + 이/가", grammarDetails: "polite register. It is the subject.", sentenceTranslation: "I like the pear." },
    ]);
  });
});

describe("the parts of a card", () => {
  it.each([
    ["nothing", null, "en", false, false],
    ["only the politeness", "polite register.", "en", true, false],
    ["only the politeness, longer", "casual, between friends register.", "en", true, false],
    ["more", "polite register. 이에요 follows a noun.", "en", true, true],
    ["typed by the owner", "My own note.", "en", true, true],
    ["only the politeness", "Sopan.", "id", true, false],
    ["only the politeness, longer", "Santai antar teman.", "id", true, false],
    ["more", "Sopan. 이에요 dipakai setelah kata benda.", "id", true, true],
    ["typed by the owner", "Mirip bahasa Jawa, jangan lupa", "id", true, true],
  ] as const)("%s: %s", (_name, grammarDetails, language, register, explanation) => {
    expect(partsOf({ meaning: "x", grammarPattern: null, grammarDetails }, language)).toEqual({ pattern: false, register, explanation });
  });

  it("a card without any text gets what a tapped word gets", () => {
    expect(partsOf(null, "en")).toEqual({ pattern: true, register: true, explanation: false });
  });

  it("puts the explanation together without an English word in the Indonesian", () => {
    expect(buildGrammarDetails({ register: "polite", grammarExplanation: " It is so. " }, "en")).toBe("polite register. It is so.");
    expect(buildGrammarDetails({ register: "sopan", grammarExplanation: "Begitu." }, "id")).toBe("Sopan. Begitu.");
    expect(buildGrammarDetails({ register: "Sopan.", grammarExplanation: null }, "id")).toBe("Sopan.");
    expect(buildGrammarDetails({ register: " ", grammarExplanation: "Begitu." }, "id")).toBe("Begitu.");
    expect(buildGrammarDetails({ register: "", grammarExplanation: null }, "en")).toBeNull();
  });
});

describe("what Claude gives for cards", () => {
  it("a good answer, in the order of the cards", async () => {
    const result = await writeWith((answers) => answers.reverse());
    expect(meaningsOf(result)).toEqual(["arti 1", "arti 2", "arti 3", "arti 4"]);
    expect((result as CardTexts[])[0]).toEqual({
      meaning: "arti 1",
      grammarPattern: "kata benda + 이/가",
      grammarDetails: "Sopan. 이/가 menandai kata yang dibicarakan di kalimat ini.",
      sentenceTranslation: "Aku suka yang ini.",
    });
  });

  it.each<[string, (answers: any[]) => unknown[], Array<string | null>]>([
    ["two cards changed with each other", ([a, b, ...rest]) => [{ ...a, number: 2 }, { ...b, number: 1 }, ...rest], [null, null, "arti 3", "arti 4"]],
    ["a number twice", ([a, ...rest]) => [a, { ...a, meaning: "lain" }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["a number that is not there", ([a, ...rest]) => [{ ...a, number: 9 }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["a card without an answer", ([, ...rest]) => rest, [null, "arti 2", "arti 3", "arti 4"]],
    ["another word", ([a, ...rest]) => [{ ...a, word: "우산" }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["no meaning", ([a, ...rest]) => [{ ...a, meaning: " " }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["a meaning in Korean", ([a, ...rest]) => [{ ...a, meaning: "우산" }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["no sentence", ([a, ...rest]) => [{ ...a, sentence: "" }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["no explanation", ([a, ...rest]) => [{ ...a, explanation: "" }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["an English sentence", ([a, ...rest]) => [{ ...a, sentence: "I like the one over there." }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["an English explanation", ([a, ...rest]) => [{ ...a, explanation: "It marks the subject of the sentence." }, ...rest], [null, "arti 2", "arti 3", "arti 4"]],
    ["not an answer at all", (answers) => [null, "x", ...answers], ["arti 1", "arti 2", "arti 3", "arti 4"]],
  ])("%s: only that card is not used", async (_name, edit, expected) => {
    expect(meaningsOf(await writeWith(edit))).toEqual(expected);
  });

  it("nothing is used when more than half are in the wrong language", async () => {
    const english = { sentence: "I like the one over there." };
    expect(meaningsOf(await writeWith((all) => all.map((one, index) => (index < 2 ? { ...one, ...english } : one))))).toEqual([null, null, "arti 3", "arti 4"]);
    expect(await writeWith((all) => all.map((one, index) => (index < 3 ? { ...one, ...english } : one)))).toBe(FAILED);
  });

  it("an empty pattern or politeness is left out, without the word Unknown", async () => {
    const [first] = (await writeWith(([a, ...rest]) => [{ ...a, pattern: "", register: "" }, ...rest])) as CardTexts[];
    expect(first).toMatchObject({ grammarPattern: null, grammarDetails: "이/가 menandai kata yang dibicarakan di kalimat ini." });
  });

  it("no good card at all is a failure", async () => {
    expect(await writeWith(() => [])).toBe(FAILED);
  });
});
