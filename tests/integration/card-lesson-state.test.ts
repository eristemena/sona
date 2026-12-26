import { afterEach, describe, expect, it, vi } from "vitest";

import type { CardLessonState } from "../../packages/domain/src/content/card-lesson.js";
import { checkAnswer, lessonAnswer, WORDS } from "../setup/card-lesson.js";
import { CLAUDE_KEY, claudeAnswer, claudeFailure, pretendClaude } from "../setup/claude.js";
import { createTestServer } from "../setup/web-server.js";

let close: () => Promise<void> = async () => {};
afterEach(async () => {
  await close();
  vi.useRealTimers();
});

const ALL = Object.keys(WORDS);

/** A server with six reviewed cards. */
async function open(...answers: Array<() => Response | Promise<Response>>) {
  const claude = pretendClaude(...answers);
  const server = await createTestServer(undefined, undefined, {
    services: { getTextKey: () => CLAUDE_KEY, claude: { fetch: claude.fetch } },
  });
  close = () => server.close();

  const ask = async <Result = CardLessonState>(method: string, input?: unknown): Promise<Result> => {
    const response = await server.post(method, input);
    expect(response.statusCode, response.body).toBe(200);
    return response.json().result;
  };
  const lesson = await ask<{ blocks: Array<{ id: string }> }>("content/createArticleFromPaste", { text: "문장.", difficulty: 1 });
  for (const word of ALL) {
    const { reviewCardId } = await ask<{ reviewCardId: string }>("reading/addToDeck", {
      blockId: lesson.blocks[0]!.id,
      token: word,
      canonicalForm: word,
      sentenceContext: "문장.",
    });
    await ask("review/submitRating", { reviewCardId, rating: "hard" });
  }
  const { words } = await ask<{ words: Array<{ reviewCardId: string; word: string }> }>("content/getCardWords");
  const reviewCardIds = words.map(({ reviewCardId }) => reviewCardId);

  return {
    ...server,
    ask,
    claude,
    reviewCardIds,
    start: () => ask("content/startCardLesson", { reviewCardIds }),
    words: words.map(({ word }) => word),
    lessons: async () => (await ask<unknown[]>("content/listLibraryItems")).length - 1,
  };
}

/** Claude waits until the test lets it answer. */
function slowly(answer: () => Response) {
  let finish = () => {};
  const waiting = new Promise<void>((resolve) => (finish = resolve));
  return { answer: () => waiting.then(answer), finish: () => finish() };
}

describe("the state of a lesson from cards", () => {
  it("answers at once, makes one lesson for two clicks, and ends without a page", async () => {
    let words: string[] = [];
    const slow = slowly(() => claudeAnswer(lessonAnswer(words)));
    const server = await open(slow.answer, () => claudeAnswer(checkAnswer()));
    words = server.words;
    expect([...words].sort()).toEqual([...ALL].sort());

    expect(await server.ask("content/getCardLesson")).toEqual({ status: "none" });
    const making = await server.start();
    expect(making).toEqual({ status: "making", startedAt: expect.any(Number) });
    expect(await server.start()).toEqual(making);
    expect(await server.ask("content/getCardLesson")).toEqual(making);

    slow.finish();
    await server.services.cardLessonService.whenDone();
    expect(server.claude.requests).toHaveLength(2);
    expect(await server.lessons()).toBe(1);
    const ready = await server.ask("content/getCardLesson");
    expect(ready).toMatchObject({ status: "ready" });
    // "Close" is only for a failure.
    expect(await server.ask("content/closeCardLesson")).toEqual(ready);
  });

  it("remembers a failure until it is closed or tried again, also after a restart", async () => {
    const server = await open(() => claudeFailure(500));
    await server.start();
    await server.services.cardLessonService.whenDone();
    const failed = { status: "failed", message: "Claude does not answer. Try again later.", canTryAgainNow: false };
    expect(await server.ask("content/getCardLesson")).toEqual(failed);

    await server.close(true);
    const again = await createTestServer(server.directory);
    close = () => again.close();
    expect((await again.post("content/getCardLesson")).json().result).toEqual(failed);
    expect((await again.post("content/closeCardLesson")).json().result).toEqual({ status: "none" });
    expect((await again.post("content/getCardLesson")).json().result).toEqual({ status: "none" });
  });

  it("counts as failed when the server stopped in the middle, and a new start works", async () => {
    const server = await open(() => claudeFailure(500));
    const save = (startedAt: number) =>
      server.database
        .prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES ('cards.lesson', ?, 'x')")
        .run(JSON.stringify({ status: "making", startedAt }));

    save(Date.now() - 140_000);
    expect(await server.ask("content/getCardLesson")).toMatchObject({ status: "making" });
    save(Date.now() - 151_000);
    expect(await server.ask("content/getCardLesson")).toEqual({
      status: "failed",
      message: "Sona stopped before the lesson was ready.",
      canTryAgainNow: true,
    });
    expect(await server.start()).toMatchObject({ status: "making", startedAt: expect.any(Number) });
    await server.services.cardLessonService.whenDone();
    expect(server.claude.requests).toHaveLength(1);
  });

  it("does not break when the server closes the database first", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const slow = slowly(() => claudeFailure(500));
    const server = await open(slow.answer);
    await server.start();
    await server.close();
    close = async () => {};
    slow.finish();
    await expect(server.services.cardLessonService.whenDone()).resolves.toBeUndefined();
    log.mockRestore();
  });

  it("refuses a wrong number of cards, and cards that are gone", async () => {
    const server = await createTestServer(undefined, undefined, { services: { getTextKey: () => null } });
    close = () => server.close();
    expect((await server.post("content/startCardLesson", { reviewCardIds: ["a", "b"] })).statusCode).toBe(400);
    expect((await server.post("content/startCardLesson", { reviewCardIds: ["1", "2", "3", "4", "5", "6", "7"] })).statusCode).toBe(400);
    const changed = await server.post("content/startCardLesson", { reviewCardIds: ["a", "b", "c"] });
    expect(changed.statusCode).toBe(409);
    expect(changed.json().error.message).toBe("Your cards have changed. Reload the page.");
  });

  it("gives the state of the card for a word in the lesson", async () => {
    let words: string[] = [];
    const server = await open(() => claudeAnswer(lessonAnswer(words)), () => claudeAnswer(checkAnswer()));
    words = server.words;
    await server.start();
    await server.services.cardLessonService.whenDone();
    const { contentItemId } = (await server.ask("content/getCardLesson")) as { contentItemId: string };
    const { blocks } = await server.ask<{ blocks: Array<{ id: string }> }>("reading/getReadingSession", contentItemId);
    const word = { canonicalForm: "우산을", surface: "우산을" };
    expect(await server.ask("reading/getWordStudyStatus", { ...word, blockId: blocks[2]!.id })).toMatchObject({ lessonCardWord: "우산" });
    // An open page from before this version sends no sentence.
    expect(await server.ask("reading/getWordStudyStatus", word)).toMatchObject({ eligibility: "eligible" });
  });

  it("has its own address", async () => {
    const server = await open(() => claudeFailure(500));
    const page = await server.inject({ method: "GET", url: "/library/add/cards", headers: { accept: "text/html" } });
    expect(page.statusCode).toBe(200);
  });
});
