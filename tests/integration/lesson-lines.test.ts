// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { addKnownWord, addLineTexts, currentLines, forgetLines, loadLines } from "../../apps/renderer/lib/lesson-lines.js";
import { readSearch } from "../../packages/domain/src/content/word-search.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";

const answerWith = (korean: string) => ({
  language: "en",
  lines: [{ lessonId: "a", number: 1, korean, text: null }],
  words: [],
});
const settle = () => new Promise((resolve) => setTimeout(resolve, 5));
const shown = () => currentLines().index?.lines.map(({ korean }) => korean);

/** Each request waits until the test answers it. */
let waiting: Array<(answer: unknown) => void>;
let server: ReturnType<typeof pretendServer>;
beforeEach(() => {
  forgetLines();
  waiting = [];
  server = pretendServer({ "content/listLines": () => new Promise((resolve) => waiting.push(resolve)) });
});
afterEach(() => {
  forgetLines();
  endPretendServer();
});
const answer = async (index: number, value: unknown) => {
  await settle();
  waiting[index]!(value);
  await settle();
};

describe("the lines in the browser", () => {
  it("come with one request, and only its language goes out", async () => {
    loadLines();
    loadLines();
    expect(currentLines().status).toBe("loading");
    await answer(0, answerWith("우산이 있어요."));
    loadLines();
    await settle();
    expect(shown()).toEqual(["우산이 있어요."]);
    expect(server.requests).toEqual([{ method: "content/listLines", input: { language: "chosen" } }]);
  });

  it("stay while newer ones are on their way, also when those do not come", async () => {
    loadLines();
    await answer(0, answerWith("우산이 있어요."));
    loadLines({ again: true });
    expect(shown()).toEqual(["우산이 있어요."]);
    await answer(1, new TypeError("no network"));
    expect(shown()).toEqual(["우산이 있어요."]);
    loadLines({ again: true });
    await answer(2, answerWith("비가 와요."));
    expect(shown()).toEqual(["비가 와요."]);
  });

  it("throws away an older answer that comes after a change", async () => {
    loadLines();
    await settle();
    forgetLines();
    loadLines();
    await answer(0, answerWith("old"));
    expect(currentLines().status).toBe("loading");
    await answer(1, answerWith("new"));
    expect(shown()).toEqual(["new"]);
  });

  it("says why there are none, and can be asked again", async () => {
    loadLines();
    await answer(0, new TypeError("no network"));
    expect(currentLines()).toMatchObject({ status: "failed", message: "Sona cannot reach the server. Check that it is running." });
    loadLines();
    await answer(1, answerWith("우산이 있어요."));
    expect(currentLines().status).toBe("ready");
  });

  it("says the same when an older version of the server runs again", async () => {
    loadLines();
    await answer(0, new Refusal(404, "This address does not exist in Sona."));
    expect(currentLines()).toMatchObject({ status: "failed", message: "Sona cannot reach the server. Check that it is running." });
  });

  it("learns a word and a translation, also while the answer is on its way", async () => {
    const before = currentLines();
    loadLines();
    addKnownWord({ word: "들어요", basicForm: "듣다", kind: "verb", lines: [{ lessonId: "a", number: 1 }] });
    addLineTexts("a", "en", [{ number: 1, korean: "음악을 들어요.", text: "I listen to music." }]);
    await answer(0, answerWith("음악을 들어요."));
    const first = currentLines();
    expect(first).not.toBe(before);
    expect(first.index!.lines[0]!.text).toBe("I listen to music.");
    expect(readSearch("들어요", first.index!)!.names).toEqual(["듣다"]);

    addLineTexts("a", "en", [{ number: 1, korean: "음악을 듣고 자요.", text: "Another line." }]);
    addLineTexts("a", "id", [{ number: 1, korean: "음악을 들어요.", text: "Saya mendengarkan musik." }]);
    expect(currentLines().index!.lines[0]!.text).toBe("I listen to music.");
    expect(currentLines()).not.toBe(first);
  });
});
