import { describe, expect, it, vi } from "vitest";

import { GeneratedContentService } from "../../packages/services/src/content/generated-content-service.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { changed, GOOD_BREAKDOWNS } from "../setup/breakdowns.js";
import { CLAUDE_KEY, claudeAnswer, claudeFailure, pretendClaude } from "../setup/claude.js";

const MODEL = "claude-sonnet-5-6";
const FAILED = "Claude could not give a good answer. Try again.";
const lesson = { topic: " a  walk in spring ", sentenceCount: 5, difficulty: 1 as const };
const sentences = (count: number) => Array.from({ length: count }, (_, index) => `봄이에요 ${index + 1}.`);
const word = {
  surface: "봄이에요",
  meaning: "it is spring",
  romanization: "bomieyo",
  pattern: "noun + 이에요",
  register: "polite",
  sentence_translation: "It is spring.",
};

function setup(...answers: Parameters<typeof pretendClaude>) {
  const claude = pretendClaude(...answers);
  return { ...claude, text: new ClaudeText(new Claude({ getKey: () => CLAUDE_KEY, fetch: claude.fetch }), MODEL) };
}

/** What the docs do not allow in the form of an answer. */
function checkForm(schema: any): void {
  if (schema.type === "object") {
    expect(schema.additionalProperties).toBe(false);
    expect(schema.required).toEqual(Object.keys(schema.properties));
    Object.values(schema.properties).forEach(checkForm);
  }
  for (const name of ["minItems", "maxItems", "minimum", "maximum", "minLength", "maxLength", "nullable"]) {
    expect(schema).not.toHaveProperty(name);
  }
}

describe("the four text jobs", () => {
  it("makes sentences, and asks again once when the number is wrong", async () => {
    const good = setup(() => claudeAnswer({ sentences: [" 봄이에요.  ", "", ...sentences(4)] }));
    expect((await good.text.generateSentences(lesson)).sentences).toEqual(["봄이에요.", ...sentences(4)]);
    expect(good.requests).toHaveLength(1);
    expect(good.requests[0]!.body!.model).toBe(MODEL);
    expect(good.requests[0]!.body!.messages[0].content).toContain("a walk in spring");
    checkForm(good.requests[0]!.body!.output_config.format.schema);

    const second = setup(
      () => claudeAnswer({ sentences: sentences(2) }),
      () => claudeAnswer({ sentences: sentences(5) }),
    );
    expect((await second.text.generateSentences(lesson)).sentences).toHaveLength(5);

    const onlyFirst = setup(() => claudeAnswer({ sentences: sentences(2) }), () => claudeFailure(529));
    expect((await onlyFirst.text.generateSentences(lesson)).sentences).toHaveLength(2);
    expect(onlyFirst.requests).toHaveLength(2);

    await expect(setup(() => claudeAnswer({ sentences: [""] })).text.generateSentences(lesson)).rejects.toThrow(FAILED);
    await expect(good.text.generateSentences({ ...lesson, sentenceCount: 31 })).rejects.toThrow("between 5 and 30");
  });

  it("checks the difficulty", async () => {
    const input = { topic: "spring", requestedDifficulty: 1 as const, sentences: sentences(3) };
    const { text, requests } = setup(
      () => claudeAnswer({ validationOutcome: "Relabeled", validatedDifficulty: 2, explanation: "Harder." }),
      () => claudeAnswer({ validationOutcome: "accepted", validatedDifficulty: 9, explanation: "" }),
    );
    expect(await text.validateDifficulty(input)).toEqual({
      validationOutcome: "relabeled",
      validatedDifficulty: 2,
      explanation: "Harder.",
    });
    checkForm(requests[0]!.body!.output_config.format.schema);
    await expect(text.validateDifficulty(input)).rejects.toThrow(FAILED);
  });

  it("stops a whole lesson in time, and sends no request after that", async () => {
    const slowly = (value: unknown) => () =>
      new Promise<Response>((resolve) => setTimeout(() => resolve(claudeAnswer(value)), 150));
    const { text, requests } = setup(
      slowly({ sentences: sentences(2) }),
      slowly({ sentences: sentences(5) }),
      slowly({ validationOutcome: "accepted", validatedDifficulty: 1, explanation: "" }),
    );
    const make = (lessonLimitMs?: number) =>
      new GeneratedContentService(text, { now: () => 1, ...(lessonLimitMs && { lessonLimitMs }) }).createFromTopic(lesson);

    const timeout = vi.spyOn(AbortSignal, "timeout");
    expect((await make()).blocks).toHaveLength(5);
    expect(timeout.mock.calls[0]).toEqual([120_000]);
    expect(requests).toHaveLength(3);

    requests.length = 0;
    await expect(make(225)).rejects.toThrow("Claude does not answer. Try again later.");
    expect(requests).toHaveLength(2);
  });

  it("explains a word, with a grammar explanation only when it was asked", async () => {
    const { text, requests } = setup(
      () => claudeAnswer(word),
      () => claudeAnswer({ ...word, grammarExplanation: "이에요 follows a noun." }),
    );
    const request = { token: "봄이에요", sentenceContext: "봄이에요.", canonicalForm: "봄", language: "en" as const };

    const found = await text.lookupWord(request);
    expect(found).toMatchObject({
      canonicalForm: "봄",
      meaning: "it is spring",
      sentenceTranslation: "It is spring.",
      grammarExplanation: null,
      modelId: MODEL,
    });
    expect(JSON.parse(found.responseJson)).toMatchObject({ meaning: "it is spring" });
    expect((await text.explainGrammar(request)).grammarExplanation).toBe("이에요 follows a noun.");

    for (const { body } of requests) {
      checkForm(body!.output_config.format.schema);
      // The meaning goes on a review card, so it must be a few words.
      expect(body!.messages[0].content).toContain("meaning is the English of the tapped word as it is used in this sentence, at most 6 words, without Korean letters");
    }
    expect(requests[0]!.body!.output_config.format.schema.properties).not.toHaveProperty("grammarExplanation");
  });

  it("does not take an explanation without a meaning, so it is never saved", async () => {
    const request = { token: "봄이에요", sentenceContext: "봄이에요.", canonicalForm: "봄", language: "en" as const };
    await expect(setup(() => claudeAnswer({ ...word, meaning: " " })).text.lookupWord(request)).rejects.toThrow(FAILED);
    await expect(setup(() => claudeAnswer(word)).text.explainGrammar(request)).rejects.toThrow(FAILED);
  });

  describe("in Indonesian", () => {
    const request = { token: "봄이에요", sentenceContext: "봄이에요.", canonicalForm: "봄", language: "id" as const };
    const indonesian = {
      ...word,
      meaning: "musim semi",
      pattern: "kata benda + 이에요",
      register: "sopan",
      sentence_translation: "Sekarang sudah musim semi.",
    };

    it("explains a word, and Claude knows how the Indonesian must sound", async () => {
      const { requests, text } = setup(() => claudeAnswer(indonesian));
      expect(await text.lookupWord(request)).toMatchObject({
        meaning: "musim semi",
        romanization: "bomieyo",
        register: "sopan",
        sentenceTranslation: "Sekarang sudah musim semi.",
      });
      const { messages, output_config, system } = requests[0]!.body!;
      expect(messages[0].content).toContain("meaning is the Indonesian of the tapped word as it is used in this sentence, at most 6 words, without Korean letters");
      expect(messages[0].content).not.toContain("English");
      expect(system).not.toContain("English");
      for (const rule of ["everyday", "kamu", "Anda", "aku", "saya", "kita", "kami", "say no more than it says", "Never use slang", "with respect"]) {
        expect(system).toContain(rule);
      }
      checkForm(output_config.format.schema);
    });

    it("leaves out a pattern or a politeness that is not there, without an English word", async () => {
      const { text } = setup(() => claudeAnswer({ ...indonesian, pattern: " ", register: "" }));
      expect(await text.lookupWord(request)).toMatchObject({ pattern: "", register: "" });
      const english = setup(() => claudeAnswer({ ...word, pattern: " ", register: "" }));
      expect(await english.text.lookupWord({ ...request, language: "en" })).toMatchObject({
        pattern: "Unknown pattern",
        register: "Unknown register",
      });
    });

    it.each([
      ["the sentence is English", { sentence_translation: "It is the first day of spring." }],
      ["the explanation is English", { grammarExplanation: "It is used after a noun." }],
      ["the meaning is Korean", { meaning: "봄" }],
    ])("does not take an answer where %s", async (_name, change) => {
      const answer = { ...indonesian, grammarExplanation: "이에요 dipakai setelah kata benda.", ...change };
      await expect(setup(() => claudeAnswer(answer)).text.explainGrammar(request)).rejects.toThrow(FAILED);
    });

    it("English words are not checked, as before", async () => {
      const { text } = setup(() => claudeAnswer(indonesian));
      expect((await text.lookupWord({ ...request, language: "en" })).meaning).toBe("musim semi");
    });

    const LINES = ["비가 와요.", "우산이 없어요.", "집에 가요."];
    const lines = { lines: LINES.map((korean) => ({ korean, isAsked: true })) };
    const writeLines = (texts: string[], field = "indonesian") =>
      setup(() =>
        claudeAnswer({
          lines: texts.map((text, index) => ({ number: index + 1, firstWord: LINES[index]!.split(" ")[0], [field]: text })),
        }),
      );

    it("writes lines, and leaves out an English one", async () => {
      const { requests, text } = writeLines(["Lagi hujan.", "I do not have an umbrella.", "Aku mau ke rumah."]);
      expect(await text.writeLineTexts(lines, "id")).toEqual(["Lagi hujan.", null, "Aku mau ke rumah."]);
      const { messages, output_config, system } = requests[0]!.body!;
      expect(output_config.format.schema.properties.lines.items.required).toEqual(["number", "firstWord", "indonesian"]);
      expect(system + messages[0].content).not.toMatch(/English/);
      expect(system).toContain("kamu");
    });

    it("takes no line when more than half are English", async () => {
      const { text } = writeLines(["It is raining and I am cold.", "I do not have an umbrella.", "Pulang."]);
      await expect(text.writeLineTexts(lines, "id")).rejects.toThrow(FAILED);
    });

    it("English lines are not checked, as before", async () => {
      const { text } = writeLines(["Lagi hujan di sini dan dingin.", "No umbrella.", "Home."], "english");
      expect(await text.writeLineTexts(lines, "en")).toHaveLength(3);
    });

    it("a lesson from cards says the language of the meanings only when one is Indonesian", async () => {
      const ask = async (language: "en" | "id") => {
        const { requests, text } = setup(() => claudeAnswer({}));
        const words = [{ word: "우산", meaning: "payung", language }, { word: "비", meaning: null, language: "id" as const }];
        await text.writeCardSentences({ words, level: "topik-i-core", easyWords: [] }).catch(() => undefined);
        await text
          .checkCardSentences({ words, level: "topik-i-core" }, { sentences: ["우산이 있어요."], links: [] })
          .catch(() => undefined);
        return requests.map(({ body }) => body!.system as string);
      };
      for (const system of await ask("id")) {
        expect(system).toContain("The meanings of the card words can be in Indonesian or in English.");
      }
      for (const system of await ask("en")) {
        expect(system).not.toContain("Indonesian");
      }
    });
  });
});

describe("breaking down a line", () => {
  const { dinner } = GOOD_BREAKDOWNS;
  const line = { korean: dinner.korean, meaning: dinner.meaning, before: [], after: [] };

  it("gives a checked breakdown with one request", async () => {
    const { requests, text } = setup(() => claudeAnswer(dinner.answer));
    const result = await text.writeBreakdown(line, "id");
    expect(result).toMatchObject({ isGood: true, isForExercise: true });
    expect(requests).toHaveLength(1);
    expect(requests[0]!.body!.model).toBe(MODEL);
    checkForm(requests[0]!.body!.output_config.format.schema);
  });

  it("says when there is nothing to break down", async () => {
    const { text } = setup(() => claudeAnswer({ good: false, words: [], verbs: [], rows: [], note: "", exercise: false }));
    expect(await text.writeBreakdown(line, "id")).toEqual({ isGood: false });
  });

  it("takes nothing of an answer with a mistake, knows which check failed, and never asks again", async () => {
    const wrong = changed(dinner, ({ words }) => (words[0]!.pieces[0]!.text = "점심"));
    const { requests, text } = setup(() => claudeAnswer(wrong.answer));
    const error = await text.writeBreakdown(line, "id").catch((reason: unknown) => reason);
    expect(error).toMatchObject({ message: FAILED, reason: "failed", failedCheck: 1 });
    expect(requests).toHaveLength(1);
  });

  it("knows which name of a fact was refused", async () => {
    const wrong = changed(dinner, ({ words }) => (words[1]!.pieces[2]!.fact = "past"));
    const { text } = setup(() => claudeAnswer(wrong.answer));
    const error = await text.writeBreakdown(line, "id").catch((reason: unknown) => reason);
    expect(error).toMatchObject({ failedCheck: 9, refusedFact: "past" });
  });

  it("does not use an answer that was cut", async () => {
    const { requests, text } = setup(() => claudeAnswer(dinner.answer, "max_tokens"));
    const error = await text.writeBreakdown(line, "id").catch((reason: unknown) => reason);
    expect(error).toMatchObject({ message: FAILED, failedCheck: undefined });
    expect(requests).toHaveLength(1);
  });
});
