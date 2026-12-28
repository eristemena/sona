import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildKindsSystemPrompt, buildKindsUserPrompt, checkWrittenKinds, type CardToName } from "../../packages/domain/src/content/card-kinds.js";
import { claudeFailure } from "../setup/claude.js";
import { createMeanings, goodAnswer, goodKind, hold, koreanWords, type Asked, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => {
  server = await createMeanings();
});
afterEach(async () => {
  vi.restoreAllMocks();
  await server.close();
});

const NOT_GOOD = "Claude could not give a good answer.";
const snapshot = () => server.api("review/getCardKinds");
const start = () => server.api("review/startCardKinds");
const done = () => server.services.cardKindService.whenDone();
const BUSY = { wordKind: "adjective", basicForm: "바쁘다", basicMeaningEnglish: "to be busy", basicMeaningIndonesian: "sibuk" };
/** The usual answer, with this one for 바빠요. */
const busy = (change: object = {}) => ({ items }: Asked) => ({
  cards: items.map((item) => ({ ...goodKind(item), ...(item.korean === "바빠요" && { ...BUSY, ...change }) })),
});
const backOf = async (word: string, language = "id") =>
  (await server.api("review/getQueue", { limit: 50, language })).cards.find(({ front }: any) => front.surface === word).back;
const askedWords = () => server.requests.map(({ items }) => items.map(({ korean }) => korean));

describe("the question and its checks", () => {
  const card = (word: string, more: Partial<CardToName> = {}): CardToName => ({ word, sentence: null, meanings: { en: null, id: null }, ...more });
  const answer = (number: number, word: string, change: object = {}) => ({ number, word, ...BUSY, ...change });

  it("has the word, its sentence and the meanings that are there", () => {
    const text = buildKindsUserPrompt([
      card("바빠요", { sentence: "요즘  바빠요?", meanings: { en: "busy", id: "sibuk" } }),
      card("빨리"),
    ]);
    expect(text).toContain("1. 바빠요\nsentence: 요즘 바빠요?\nmeaning in English: busy\nmeaning in Indonesian: sibuk\n2. 빨리");
  });

  it("says that a helping word stands for itself", () => {
    expect(buildKindsSystemPrompt()).toContain("있다 for 있어요 in 자고 있어요");
  });

  it("gives both meanings, and leaves out one that is in the wrong language", () => {
    const cards = [card("바빠요"), card("바빠요")];
    expect(checkWrittenKinds(cards, [answer(1, "바빠요"), answer(2, "바빠요", { basicMeaningIndonesian: "바쁘다" })])).toEqual([
      { kind: "adjective", basicForm: "바쁘다", meanings: { en: "to be busy", id: "sibuk" } },
      { kind: "adjective", basicForm: "바쁘다", meanings: { en: "to be busy", id: null } },
    ]);
  });

  it.each([
    ["unclear", { wordKind: "unclear" }, "unclear"],
    ["a form that cannot be right", { basicForm: "먹다" }, "unclear"],
    ["another word", { word: "빨리" }, null],
    ["another number", { number: 2 }, null],
    ["no basic form at all", { basicForm: undefined }, null],
  ])("%s", (_name, change, expected) => {
    expect(checkWrittenKinds([card("바빠요")], [answer(1, "바빠요", change)])).toEqual([expected]);
  });

  it("does not take a double answer", () => {
    expect(checkWrittenKinds([card("바빠요")], [answer(1, "바빠요"), answer(1, "바빠요")])).toEqual([null]);
  });
});

describe("one tap", () => {
  it("makes 25 cards with 3 requests, one after the other, and saves each group at once", async () => {
    server.addCards(koreanWords(25));
    const gates = [hold(), hold(), hold()];
    server.answerWith(async (asked) => {
      await gates[server.requests.length - 1]!.gate;
      return goodAnswer(asked);
    });
    expect(await snapshot()).toEqual({ all: 25, missing: 25, work: { status: "none" } });
    expect((await start()).work).toEqual({ status: "writing", total: 25, done: 0 });
    for (const [index, ready] of [10, 20].entries()) {
      gates[index]!.release();
      await vi.waitFor(() => expect(server.requests).toHaveLength(index + 2));
      expect(await snapshot()).toMatchObject({ missing: 25 - ready, work: { status: "writing", total: 25, done: ready } });
    }
    gates[2]!.release();
    await done();
    expect(server.requests.map(({ items, kind }) => [kind, items.length])).toEqual([["kinds", 10], ["kinds", 10], ["kinds", 5]]);
    expect(await snapshot()).toEqual({ all: 25, missing: 0, work: { status: "none" } });
  });

  it("puts the line on the back of the card, in both languages", async () => {
    const [id] = server.addCards(["바빠요"]);
    await server.make("id");
    server.answerWith(busy());
    await server.makeKinds();
    expect((await backOf("바빠요", "id")).wordType).toEqual({ kind: "adjective", basicForm: "바쁘다", meaning: "sibuk" });
    expect((await backOf("바빠요", "en")).wordType).toEqual({ kind: "adjective", basicForm: "바쁘다", meaning: "to be busy" });
    // Claude sees which sense the card has.
    expect(server.requests.at(-1)!.question).toContain("meaning in English: umbrella\nmeaning in Indonesian: arti 바빠요");
    expect(server.sides(id!).id.meaning).toBe("arti 바빠요");
  });

  it("changes nothing else of a card: its texts and its review dates stay", async () => {
    server.addCards(koreanWords(12));
    await server.make("id");
    const before = { old: server.oldRows(), indonesian: server.rowsOf("card_indonesian") };
    await server.makeKinds();
    expect({ old: server.oldRows(), indonesian: server.rowsOf("card_indonesian") }).toEqual(before);
    expect(server.rowsOf("card_word_types")).toHaveLength(12);
  });

  it("asks nothing when nothing is missing, and never for a word that is not all Korean", async () => {
    server.addCards(["coffee를", "ㅋㅋ"]);
    expect(await start()).toEqual({ all: 2, missing: 0, work: { status: "none" } });
    expect(server.requests).toEqual([]);
  });

  it("counts once, also with a second tap", async () => {
    server.addCards(koreanWords(3));
    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await start();
    expect((await start()).work).toMatchObject({ status: "writing", total: 3 });
    release();
    await done();
    expect(server.requests).toHaveLength(1);
  });

  it("can run beside the work on the Indonesian texts", async () => {
    server.addCards(koreanWords(12));
    await Promise.all([server.make("id"), server.makeKinds()]);
    expect(await snapshot()).toMatchObject({ missing: 0, work: { status: "none" } });
    expect(await server.api("review/getCardTexts")).toMatchObject({ missing: { id: 0 }, work: { status: "none" } });
  });

  it("skips a deleted card, and keeps a line that came in the meantime", async () => {
    const words = koreanWords(12);
    const ids = server.addCards(words);
    const { gate, release } = hold();
    server.answerWith(async (asked) => (await gate, goodAnswer(asked)));
    await start();
    for (const index of [0, 10]) {
      server.database
        .prepare("INSERT INTO card_word_types VALUES (?, 'verb', '가다', 'to go', NULL, 1, 1)")
        .run(ids[index]);
    }
    server.database.prepare("DELETE FROM review_cards WHERE id IN (?, ?)").run(ids[1], ids[11]);
    release();
    await done();
    // Nothing is left for the second group.
    expect(server.requests).toHaveLength(1);
    expect(server.rowsOf("card_word_types").filter((row: any) => row.kind === "verb")).toHaveLength(2);
    expect(await snapshot()).toEqual({ all: 10, missing: 0, work: { status: "none" } });
  });
});

describe("a card without a clear kind", () => {
  it.each([
    ["unclear", { wordKind: "unclear" }],
    ["a form that cannot be right", { basicForm: "먹다" }],
  ])("(%s) shows no line, and is not paid again", async (_name, change) => {
    server.addCards(["바빠요"]);
    server.answerWith(busy(change));
    expect(await server.makeKinds()).toEqual({ all: 1, missing: 0, work: { status: "none" } });
    expect((await backOf("바빠요")).wordType).toBeNull();
    await server.makeKinds();
    expect(server.requests).toHaveLength(1);
  });

  const tap = (sentence: string, blockId: string, language = "id") => ({ blockId, token: "바빠요", tokenIndex: 1, sentenceContext: sentence, language });

  it("still gets the line when its word is tapped and Claude is sure", async () => {
    const sentence = "바빠요 좋아요.";
    server.addCards(["바빠요"]);
    server.answerWith(busy({ wordKind: "unclear" }));
    await server.makeKinds();
    server.answerWith((asked) => ({ ...goodAnswer(asked), wordKind: "adjective", basicForm: "바쁘다", basicMeaning: "to be busy" }));
    const [blockId] = server.lesson([sentence]).blockIds;
    await server.api("reading/lookupWord", tap(sentence, blockId!, "en"));
    expect((await backOf("바빠요", "en")).wordType).toEqual({ kind: "adjective", basicForm: "바쁘다", meaning: "to be busy" });
  });

  it("is not offered when the word note already knows that it is not clear", async () => {
    const sentence = "요즘 바빠요?";
    const [blockId] = server.lesson([sentence]).blockIds;
    server.answerWith((asked) => ({ ...goodAnswer(asked), wordKind: "unclear" }));
    await server.api("reading/lookupWord", tap(sentence, blockId!));
    await server.api("reading/addToDeck", { ...tap(sentence, blockId!), tokenIndex: undefined, canonicalForm: "바빠요", meaning: "sibuk" });
    expect(await snapshot()).toMatchObject({ all: 1, missing: 0 });
  });

  it("is still offered when nobody ever asked", async () => {
    server.addCards(["바빠요"]);
    expect(await snapshot()).toMatchObject({ all: 1, missing: 1 });
  });
});

describe("a stop", () => {
  it("in the second group keeps the first one, says why, and the next tap makes only the rest", async () => {
    server.addCards(koreanWords(12));
    server.answerWith((asked) => (server.requests.length === 2 ? claudeFailure(401) : goodAnswer(asked)));
    expect(await server.makeKinds()).toEqual({
      all: 12,
      missing: 2,
      work: { status: "stopped", total: 12, done: 10, reason: "Claude refused the key." },
    });
    expect((await server.api("review/closeCardKinds")).work).toEqual({ status: "none" });
    server.answerWith(goodAnswer);
    expect((await server.makeKinds()).work).toEqual({ status: "none" });
    expect(askedWords().at(-1)).toHaveLength(2);
  });

  it("because of some bad answers saves the others", async () => {
    server.addCards(koreanWords(10));
    server.answerWith(({ items }) => ({ cards: items.slice(2).map(goodKind) }));
    expect((await server.makeKinds()).work).toEqual({ status: "stopped", total: 10, done: 8, reason: NOT_GOOD });
  });

  it("without one good answer saves nothing", async () => {
    server.addCards(koreanWords(2));
    server.answerWith(() => ({ cards: "nothing" }));
    expect((await server.makeKinds()).work).toMatchObject({ status: "stopped", done: 0, reason: NOT_GOOD });
    expect(server.rowsOf("card_word_types")).toEqual([]);
  });

  it("of the server asks nothing by itself, and says where it was", async () => {
    server.addCards(koreanWords(3));
    server.services.settingsRepository.saveCardKindsWork({ status: "writing", total: 5, done: 2 }, Date.now());
    const { directory } = server;
    await server.close(true);
    server = await createMeanings(directory);
    expect(await snapshot()).toEqual({ all: 3, missing: 3, work: { status: "stopped", total: 5, done: 2, reason: null } });
    expect(server.requests).toEqual([]);
  });
});
