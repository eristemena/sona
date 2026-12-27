import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { claudeFailure } from "../setup/claude.js";
import { createMeanings, goodAnswer, goodCard, hold, wordsOf, type Asked, type Meanings } from "../setup/meanings.js";
import { PaidLimitError } from "../../packages/services/src/limits/paid-limit.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await server.close();
});

const NOT_GOOD = "Claude could not give a good answer.";
const snapshot = () => server.api("review/getCardTexts");
const start = (language: string) => server.api("review/startCardTexts", language);
const done = () => server.services.cardTextService.whenDone();
const missing = () => server.services.contentRepository.cardTexts.count().missing;

describe("one tap", () => {
  it("makes 25 cards with 3 requests, one after the other, and saves each group at once", async () => {
    server.addCards(wordsOf(25));
    const gates = [hold(), hold(), hold()];
    server.answerWith(async (asked) => {
      await gates[server.requests.length - 1]!.gate;
      return goodAnswer(asked);
    });
    expect(await snapshot()).toEqual({ all: 25, missing: { en: 0, id: 25 }, empty: 0, work: { status: "none" } });

    // It answers at once. Nobody has to wait with an open page.
    expect((await start("id")).work).toEqual({ status: "writing", language: "id", total: 25, done: 0 });
    for (const [index, ready] of [10, 20].entries()) {
      gates[index]!.release();
      await vi.waitFor(() => expect(server.requests).toHaveLength(index + 2));
      expect(await snapshot()).toMatchObject({ missing: { id: 25 - ready }, work: { status: "writing", total: 25, done: ready } });
    }
    gates[2]!.release();
    await done();

    expect(server.requests.map(({ items, kind, language }) => [kind, language, items.length])).toEqual([
      ["cards", "id", 10],
      ["cards", "id", 10],
      ["cards", "id", 5],
    ]);
    expect(await snapshot()).toEqual({ all: 25, missing: { en: 0, id: 0 }, empty: 0, work: { status: "none" } });
    const [first] = server.services.contentRepository.cardTexts.find([server.database.prepare("SELECT id FROM review_cards WHERE surface = '낱말13'").pluck().get() as string]).values();
    expect(first!.id).toEqual({
      meaning: "arti 낱말13",
      grammarPattern: "akhiran 요",
      grammarDetails: "Sopan. Ini tentang akhiran kata itu.",
      sentenceTranslation: "Ini kalimat yang bagus.",
    });
  });

  it("asks nothing when nothing is missing", async () => {
    server.addCards(wordsOf(2));
    expect((await start("en")).work).toEqual({ status: "none" });
    expect(server.requests).toEqual([]);
  });

  it("counts once: a second tap, also for the other language, changes nothing", async () => {
    server.addCards(wordsOf(3));
    server.addCards(["새말"], undefined, "id");
    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await start("id");
    expect((await start("id")).work).toMatchObject({ language: "id", total: 3 });
    expect((await start("en")).work).toMatchObject({ language: "id", total: 3 });
    // The switch says only which language opens next.
    await server.api("settings/setMeaningLanguage", "en");
    release();
    await done();
    expect(server.requests).toHaveLength(1);
    expect(missing()).toEqual({ en: 1, id: 0 });
  });

  it("skips a card that was typed or deleted in the meantime", async () => {
    const ids = server.addCards(wordsOf(13));
    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await start("id");
    const [typed, late] = [ids[0]!, ids[11]!];
    for (const reviewCardId of [typed, late]) {
      await server.api("review/updateCardDetails", { reviewCardId, language: "id", meaning: "ketikan", grammarPattern: null, grammarDetails: null });
    }
    server.database.prepare("DELETE FROM review_cards WHERE id IN (?, ?)").run(ids[1], ids[12]);
    release();
    await done();

    expect(server.requests.map(({ items }) => items.map(({ korean }) => korean))[1]).toEqual(["낱말11"]);
    expect([typed, late].map((id) => server.sides(id).id.meaning)).toEqual(["ketikan", "ketikan"]);
    expect(await snapshot()).toMatchObject({ all: 11, missing: { id: 0 }, work: { status: "none" } });
  });
});

describe("a stop", () => {
  it.each([
    ["Claude does not answer. Try again later.", () => Promise.reject(new TypeError("no network"))],
    ["There is no credit left for Claude.", () => claudeFailure(400, "Your credit balance is too low", "billing_error")],
    ["Claude refused the key.", () => claudeFailure(401)],
    ["You reached the limit for new AI and audio requests. Try again in 23 minutes.", () => ({})],
    [NOT_GOOD, () => ({ cards: "nothing" })],
  ])("in the second group keeps the first one and says why: %s", async (reason, fail) => {
    server.addCards(wordsOf(25));
    if (reason.startsWith("You reached")) {
      // The limit is asked before the request goes out.
      const { text } = server.services.cardTextService["options"];
      const write = text.writeCardTexts.bind(text);
      vi.spyOn(text, "writeCardTexts")
        .mockImplementationOnce(write)
        .mockRejectedValueOnce(new PaidLimitError(23 * 60_000));
    } else {
      server.answerWith((asked) => (server.requests.length === 2 ? (fail() as object) : goodAnswer(asked)));
    }
    const { missing: left, work } = await server.make("id");
    expect(work).toEqual({ status: "stopped", language: "id", total: 25, done: 10, reason });
    expect(left).toEqual({ en: 0, id: 15 });
  });

  it("makes only the rest with the next tap", async () => {
    server.addCards(wordsOf(12));
    server.answerWith((asked) => (server.requests.length === 2 ? claudeFailure(500) : goodAnswer(asked)));
    await server.make("id");
    const before = server.requests.length;
    server.answerWith(goodAnswer);
    const { work } = await server.make("id");
    expect(work).toEqual({ status: "none" });
    expect(server.requests.slice(before).map(({ items }) => items.length)).toEqual([2]);
  });

  it("goes on after a group with some answers that are not good, and then says how many are left", async () => {
    server.addCards(wordsOf(12));
    server.answerWith((asked) => ({
      cards: asked.items.map((item, index) =>
        server.requests.length === 1 && index < 2 ? { ...goodCard(item, "id"), sentence: "This is the English one." } : goodCard(item, "id"),
      ),
    }));
    const { work } = await server.make("id");
    expect(server.requests).toHaveLength(2);
    expect(work).toEqual({ status: "stopped", language: "id", total: 12, done: 10, reason: NOT_GOOD });
    // The next tap asks for these two.
    await server.make("id");
    expect(server.requests[2]!.items.map(({ korean }) => korean)).toEqual(["낱말1", "낱말2"]);
  });

  it("never shows a text of the service or of an error inside Sona", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.addCards(wordsOf(1));
    vi.spyOn(server.services.contentRepository.cardTexts, "fill").mockImplementation(() => {
      throw new Error("a secret path");
    });
    expect((await server.make("id")).work).toMatchObject({ status: "stopped", reason: "Something went wrong in Sona." });
    expect(error).toHaveBeenCalledOnce();
  });

  it("is over when the owner has read it, and not while Claude writes", async () => {
    server.addCards(wordsOf(2));
    server.answerWith(() => claudeFailure(401));
    await server.make("id");
    expect((await server.api("review/closeCardTexts")).work).toEqual({ status: "none" });
    expect(missing().id).toBe(2);

    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await start("id");
    expect((await server.api("review/closeCardTexts")).work).toMatchObject({ status: "writing" });
    release();
    await done();
  });

  it("loses its reason after an hour, because it can be wrong by then", async () => {
    server.addCards(wordsOf(2));
    server.answerWith(() => claudeFailure(401));
    await server.make("id");
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 59 * 60_000);
    expect(server.services.cardTextService.getSnapshot().work).toMatchObject({ reason: "Claude refused the key." });
    clock.mockReturnValue(now + 61 * 60_000);
    expect(server.services.cardTextService.getSnapshot().work).toMatchObject({ status: "stopped", reason: null });
  });
});

describe("a server that stops", () => {
  it("keeps the ready cards, says where it stopped, and asks nothing by itself", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.addCards(wordsOf(25));
    const { gate, release } = hold();
    server.answerWith(async (asked) => {
      if (server.requests.length === 2) {
        await gate;
      }
      return goodAnswer(asked);
    });
    await start("id");
    await vi.waitFor(() => expect(server.requests).toHaveLength(2));
    const { directory, services } = server;
    await server.close(true);
    release();
    await services.cardTextService.whenDone();
    expect(error).toHaveBeenCalled();

    server = await createMeanings(directory);
    expect(await snapshot()).toEqual({
      all: 25,
      missing: { en: 0, id: 15 },
      empty: 0,
      work: { status: "stopped", language: "id", total: 25, done: 10, reason: null },
    });
    expect(server.requests).toEqual([]);
    expect((await server.make("id")).work).toEqual({ status: "none" });
    expect(server.requests.map(({ items }) => items.length)).toEqual([10, 5]);
  });
});

describe("the way back to English", () => {
  const INDONESIAN = { meaning: "payung", grammarPattern: null, grammarDetails: "Sopan.", sentenceTranslation: "Ini payungnya." };

  it("offers and makes only the new cards, in the old place, and their Indonesian stays", async () => {
    const old = server.addCards(wordsOf(5));
    await server.make("id");
    const ids = server.addCards(["하나", "둘", "셋"], INDONESIAN, "id");
    const before = { indonesian: server.rowsOf("card_indonesian"), old: old.map((id) => server.sides(id)) };
    await server.api("settings/setMeaningLanguage", "en");
    const { cards } = await server.api("review/getQueue", { language: "chosen" });
    expect(cards.map(({ back }: any) => back.language).sort()).toEqual(["en", "en", "en", "en", "en", "id", "id", "id"].slice(0, cards.length).sort());
    expect((await snapshot()).missing).toEqual({ en: 3, id: 0 });

    server.requests.length = 0;
    await server.make("en");
    expect(server.requests).toHaveLength(1);
    // The same parts as in the Indonesian: no pattern, and only the politeness.
    expect(server.requests[0]!.question).toContain("meaning in Indonesian: payung\nwrite: meaning, sentence, register");
    expect(ids.map((id) => server.sides(id).en)).toEqual(
      ["하나", "둘", "셋"].map((word) => ({
        meaning: `meaning ${word}`,
        grammarPattern: null,
        grammarDetails: "polite register.",
        sentenceTranslation: "This is the good sentence.",
      })),
    );
    expect({ indonesian: server.rowsOf("card_indonesian"), old: old.map((id) => server.sides(id)) }).toEqual(before);
  });

  it("does not save Indonesian as English", async () => {
    server.addCards(["하나"], INDONESIAN, "id");
    server.answerWith(({ items }: Asked) => ({ cards: items.map((item) => goodCard(item, "id")) }));
    expect((await server.make("en")).work).toMatchObject({ status: "stopped", done: 0, reason: NOT_GOOD });
    expect(missing().en).toBe(1);
  });
});

describe("the wrong language", () => {
  const wrong = (count: number) => (asked: Asked) => ({
    cards: asked.items.map((item, index) => goodCard(item, index < count ? "en" : "id")),
  });

  it.each([
    [2, 8],
    [5, 5],
    // More than half: then the short ones are wrong too, and nobody could see it.
    [6, 0],
    [10, 0],
  ])("in %i of 10 cards saves %i", async (bad, saved) => {
    server.addCards(wordsOf(10));
    server.answerWith(wrong(bad));
    expect((await server.make("id")).work).toMatchObject({ done: saved, reason: NOT_GOOD });
    expect(server.rowsOf("card_indonesian")).toHaveLength(saved);
  });

  it("two cards that were changed with each other are both not saved", async () => {
    server.addCards(wordsOf(4));
    server.answerWith((asked) => {
      const [first, second, ...rest] = asked.items.map((item) => goodCard(item, "id"));
      return { cards: [{ ...first!, number: 2 }, { ...second!, number: 1 }, ...rest] };
    });
    await server.make("id");
    expect(server.services.contentRepository.cardTexts.listMissing("id").map(({ word }) => word)).toEqual(["낱말1", "낱말2"]);
  });

  it("Korean is not saved", async () => {
    server.addCards(wordsOf(1));
    server.answerWith((asked) => ({ cards: asked.items.map((item) => ({ ...goodCard(item, "id"), sentence: "낱말1 좋아요." })) }));
    expect((await server.make("id")).work).toMatchObject({ reason: NOT_GOOD });
  });
});
