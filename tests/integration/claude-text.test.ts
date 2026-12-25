import { describe, expect, it, vi } from "vitest";

import { GeneratedContentService } from "../../packages/services/src/content/generated-content-service.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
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
    const request = { token: "봄이에요", sentenceContext: "봄이에요.", canonicalForm: "봄" };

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
      expect(body!.messages[0].content).toContain("meaning is the English of the word in this sentence, at most 6 words");
    }
    expect(requests[0]!.body!.output_config.format.schema.properties).not.toHaveProperty("grammarExplanation");
  });

  it("does not take an explanation without a meaning, so it is never saved", async () => {
    const request = { token: "봄이에요", sentenceContext: "봄이에요.", canonicalForm: "봄" };
    await expect(setup(() => claudeAnswer({ ...word, meaning: " " })).text.lookupWord(request)).rejects.toThrow(FAILED);
    await expect(setup(() => claudeAnswer(word)).text.explainGrammar(request)).rejects.toThrow(FAILED);
  });
});
