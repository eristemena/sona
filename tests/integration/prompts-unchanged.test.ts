import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { CLAUDE_KEY, claudeAnswer, pretendClaude } from "../setup/claude.js";

/** The requests as they were before Sona knew Indonesian. Never made again from the code: then this test says nothing. */
const BEFORE = JSON.parse(
  readFileSync(path.join(import.meta.dirname, "../fixtures/english-requests.json"), "utf8"),
) as Record<string, unknown>;

const word = { token: "봄이에요", sentenceContext: "오늘은 봄이에요.", canonicalForm: "봄", language: "en" as const };
const cards = {
  words: [
    { word: "우산", meaning: "umbrella", language: "en" as const },
    { word: "걸어요", meaning: null, language: "en" as const },
  ],
  level: "topik-i-core" as const,
  easyWords: ["비", "집"],
};
const written = {
  sentences: ["우산이 있어요.", "집에 걸어가요."],
  links: [
    { sentenceIndex: 0, wordIndex: 0, inSentence: "우산이" },
    { sentenceIndex: 1, wordIndex: 1, inSentence: "걸어가요" },
  ],
};

const JOBS: Record<string, (text: ClaudeText) => Promise<unknown>> = {
  word: (text) => text.lookupWord(word),
  "word without its form": (text) => text.lookupWord({ token: "봄이에요", sentenceContext: "오늘은 봄이에요.", language: "en" }),
  "word with grammar": (text) => text.explainGrammar(word),
  lines: (text) =>
    text.writeLineTexts({
      lines: [
        { korean: "비가 와요.", isAsked: false },
        { korean: "우산이  없어요.", isAsked: true },
        { korean: "집에 가요.", isAsked: true },
      ],
    }, "en"),
  topic: (text) => text.generateSentences({ topic: " a  walk in spring ", sentenceCount: 5, difficulty: 1 }),
  "level of a topic": (text) =>
    text.validateDifficulty({ topic: "a walk", requestedDifficulty: 2, sentences: ["봄이에요.", " 걸어요. "] }),
  "lesson from cards": (text) => text.writeCardSentences(cards),
  "lesson from cards, second try": (text) =>
    text.writeCardSentences({ ...cards, level: "topik-ii-core", easyWords: [] }, { sentences: ["비."], problems: ["short"] }),
  "check of a lesson from cards": (text) => text.checkCardSentences(cards, written),
};

/** What goes to Claude. The pretend answer is no good, and that does not matter here. */
async function requestOf(job: (text: ClaudeText) => Promise<unknown>) {
  const { fetch, requests } = pretendClaude(() => claudeAnswer({}));
  await job(new ClaudeText(new Claude({ getKey: () => CLAUDE_KEY, fetch }), "claude-sonnet-5-6")).catch(() => undefined);
  return requests[0]!.body;
}

describe("the requests to Claude in the position English", () => {
  it("covers each kind", () => {
    expect(Object.keys(BEFORE)).toEqual(Object.keys(JOBS));
  });

  it.each(Object.entries(JOBS))("%s is letter for letter the same", async (name, job) => {
    expect(JSON.stringify(await requestOf(job), null, 1)).toBe(JSON.stringify(BEFORE[name], null, 1));
  });
});
