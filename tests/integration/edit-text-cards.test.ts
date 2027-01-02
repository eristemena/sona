import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { hashSentenceContext } from "../../packages/data/src/sentence-hash.js";
import { createMeanings, goodAnswer, hold, type Meanings } from "../setup/meanings.js";

let server: Meanings;
beforeEach(async () => void (server = await createMeanings()));
afterEach(() => {
  expect(server.database.pragma("foreign_key_check")).toEqual([]);
  return server.close();
});

/** All lines are invented. */
const LONG = "비가 와서 저는 노란 우산을 들고 시장에 갔어요";
const TEXTS = { meaning: "umbrella", grammarPattern: "noun + 을", grammarDetails: "polite register.", sentenceTranslation: "It rained, so I took a yellow umbrella." };

/** Saves a lesson, with its lines as they are. */
const open = (...lines: string[]) => server.lesson(lines);
async function addCard(blockId: string, word: string, { canonicalForm = word, language = "en", ...texts }: any = {}) {
  const sentenceContext = server.database.prepare("SELECT korean FROM content_blocks WHERE id = ?").pluck().get(blockId) as string;
  const { reviewCardId } = await server.api("reading/addToDeck", { blockId, token: word, canonicalForm, sentenceContext, language, ...TEXTS, ...texts });
  return reviewCardId as string;
}
const save = (contentItemId: string, lines: string[], more: object = {}) =>
  server.api("content/updateContent", {
    contentItemId,
    blockOps: [],
    lines: lines.map((korean) => ({ korean })),
    expected: {
      title: `Lesson ${contentItemId}`,
      difficulty: 1,
      sentences: server.database.prepare("SELECT korean FROM content_blocks WHERE content_item_id = ? ORDER BY sentence_ordinal").pluck().all(contentItemId),
    },
    ...more,
  });
const card = (id: string) => server.database.prepare("SELECT * FROM review_cards WHERE id = ?").get(id) as Record<string, any> | undefined;
/** The line that the card belongs to now. */
const lineOf = (id: string) =>
  server.database
    .prepare("SELECT blocks.korean FROM review_cards AS cards JOIN content_blocks AS blocks ON blocks.id = cards.source_block_id WHERE cards.id = ?")
    .pluck()
    .get(id);
/** All but what must change when a card goes to another line. */
const restOf = (id: string) => {
  const { sentence_context, sentence_context_hash, sentence_translation, source_block_id, ...rest } = card(id)!;
  return rest;
};

describe("a card whose line was cut, joined or corrected", () => {
  it("goes to the piece with its word, and keeps its dates and all its other texts", async () => {
    const { blockIds, id } = open("하나", LONG, "둘");
    const cardId = await addCard(blockIds[1]!, "우산을", { canonicalForm: "우산" });
    server.database.prepare("INSERT INTO card_indonesian (review_card_id, meaning, sentence_translation, written_by, created_at, updated_at) VALUES (?, 'payung', 'Hujan.', 'claude', 1, 1)").run(cardId);
    server.database.prepare("INSERT INTO review_events (id, review_card_id, rating, fsrs_grade, reviewed_at, previous_state, next_state, previous_due_at, next_due_at, scheduled_days) VALUES ('e', ?, 'good', 3, 5, 'New', 'Review', 1, 9, 4)").run(cardId);
    server.database.prepare("UPDATE review_cards SET reps = 3, stability = 4.5, due_at = 99, last_review_at = 5, fsrs_state = 'Review', updated_at = 5 WHERE id = ?").run(cardId);
    const before = { rest: restOf(cardId), events: server.rowsOf("review_events"), asked: server.requests.length };

    expect(await save(id, ["하나", "비가 와서 저는", "노란 우산을 들고", "시장에 갔어요", "둘"])).toMatchObject({ ok: true });
    expect(lineOf(cardId)).toBe("노란 우산을 들고");
    expect(card(cardId)).toMatchObject({
      sentence_context: "노란 우산을 들고",
      sentence_context_hash: hashSentenceContext("노란 우산을 들고"),
      sentence_translation: null,
    });
    expect(restOf(cardId)).toEqual(before.rest);
    expect(server.rowsOf("review_events")).toEqual(before.events);
    expect(server.rowsOf("card_indonesian")).toEqual([expect.objectContaining({ meaning: "payung", sentence_translation: null, updated_at: 1 })]);
    expect(server.requests).toHaveLength(before.asked);
    expect((await server.api("review/getQueue", { language: "en" })).cards[0]).toMatchObject({ front: { surface: "우산을" } });
  });

  it.each<[string, string[], string]>([
    ["joined with the line before", [`하나 ${LONG}`, "둘"], `하나 ${LONG}`],
    ["corrected", ["하나", LONG.replace("노란", "빨간"), "둘"], LONG.replace("노란", "빨간")],
    ["with another ending", ["하나", LONG.replace("우산을", "우산을요"), "둘"], LONG.replace("우산을", "우산을요")],
    ["two pieces have it: the one that is more like the old line", ["하나", "우산을 사요", "비가 와서 저는 노란 우산을 들고", "둘"], "비가 와서 저는 노란 우산을 들고"],
    ["a piece at its old place comes before another line", ["하나", "노란 우산을 들고", "둘", "비가 와서 저는 노란 우산을 들고 시장에"], "노란 우산을 들고"],
    ["the same piece two times: the first", ["하나", "노란 우산을 들고", "노란 우산을 들고", "둘"], "노란 우산을 들고"],
    ["moved and corrected", ["하나", "둘", "셋", LONG.replace("시장에", "산에")], LONG.replace("시장에", "산에")],
  ])("%s", async (_name, lines, expected) => {
    const { blockIds, id } = open("하나", LONG, "둘");
    const cardId = await addCard(blockIds[1]!, "우산을");
    expect(await save(id, lines)).toMatchObject({ ok: true });
    expect(card(cardId)!.sentence_context).toBe(expected);
    expect(lineOf(cardId)).toBe(expected);
  });

  it("the basic form counts only when no line has the word of the card", async () => {
    const { blockIds, id } = open("하나", LONG, "둘");
    const cardId = await addCard(blockIds[1]!, "우산을", { canonicalForm: "우산" });
    await save(id, ["하나", "비가 와서 저는 노란 우산이", "우산을 샀어요", "둘"]);
    expect(lineOf(cardId)).toBe("우산을 샀어요");
    await save(id, ["하나", "우산이 없어요", "둘"]);
    expect(lineOf(cardId)).toBe("우산이 없어요");
  });

  it("goes only to a line where its mark has a place", async () => {
    const { blockIds, id } = open("하나", "선물로 물 주세요", "둘");
    const cardId = await addCard(blockIds[1]!, "물");
    await save(id, ["하나", "선물 주세요", "이제 물 주세요", "둘"]);
    expect(lineOf(cardId)).toBe("이제 물 주세요");
  });

  it("a waiting card and a known one go along too", async () => {
    const { blockIds, id } = open(LONG);
    const waits = await addCard(blockIds[0]!, "우산을");
    const known = await addCard(blockIds[0]!, "시장에");
    server.database.prepare("UPDATE review_cards SET activation_state = 'deferred' WHERE id = ?").run(waits);
    server.database.prepare("UPDATE review_cards SET activation_state = 'known' WHERE id = ?").run(known);
    await save(id, ["비가 와서 저는 노란 우산을 들고", "시장에 갔어요"]);
    expect([lineOf(waits), card(waits)!.activation_state]).toEqual(["비가 와서 저는 노란 우산을 들고", "deferred"]);
    expect([lineOf(known), card(known)!.activation_state]).toEqual(["시장에 갔어요", "known"]);
  });

  it("the steps of an old page do the same", async () => {
    const { blockIds, id } = open("하나", LONG);
    const cardId = await addCard(blockIds[1]!, "우산을");
    const steps = (blockOps: object[]) => server.api("content/updateContent", { contentItemId: id, blockOps });
    expect(await steps([{ op: "edit", blockId: blockIds[1], korean: "비가 와서 저는" }, { op: "add", korean: "노란 우산을 들고", insertAfterOrdinal: 2 }])).toMatchObject({ ok: true });
    expect(lineOf(cardId)).toBe("노란 우산을 들고");
    // Only blanks: it is no change for the card.
    const before = card(cardId);
    expect(await steps([{ op: "edit", blockId: before!.source_block_id, korean: " 노란 우산을  들고 " }])).toMatchObject({ ok: true });
    expect(card(cardId)).toEqual(before);
  });
});

describe("a card whose line was deleted or moved", () => {
  it("stays as it is when the line only moved", async () => {
    const { blockIds, id } = open("하나", LONG, "둘");
    const cardId = await addCard(blockIds[1]!, "우산을");
    const before = card(cardId);
    await save(id, ["하나", "둘", LONG]);
    expect(card(cardId)).toEqual(before);
  });

  it("goes to the same line that stands a second time, and keeps its sentence and its translation", async () => {
    const { blockIds, id } = open("우산을 들어요", "하나", "둘", "우산을 들어요", "우산을 들어요 네");
    const cardId = await addCard(blockIds[3]!, "우산을");
    const { source_block_id: _, ...before } = card(cardId)!;
    // A new line at its old place has the word too.
    await save(id, ["우산을 들어요", "하나", "둘", "어제 새 우산을 샀는데 비가 그쳤다", "모자도 샀어요", "우산을 들어요 네"]);
    const { source_block_id, ...after } = card(cardId)!;
    expect(after).toEqual(before);
    expect(source_block_id).toBe(blockIds[0]);
  });

  it("goes to another line with the word", async () => {
    const { blockIds, id } = open("하나", LONG, "둘", "저는 우산을 좋아해요");
    const cardId = await addCard(blockIds[1]!, "우산을");
    expect(await save(id, ["하나", "둘", "저는 우산을 좋아해요"])).toMatchObject({ ok: true });
    expect(card(cardId)).toMatchObject({ source_block_id: blockIds[3], sentence_context: "저는 우산을 좋아해요", sentence_translation: null });
  });
});

describe("a word that is gone", () => {
  it.each<[string, string, string, boolean]>([
    ["one syllable, only at the start of another word", "이불이 좋아요", "이", false],
    ["one syllable, alone", "그 이 하나", "이", true],
    ["written as two words", "비가 와요 네", "비가와요", false],
    ["two syllables at the start of a word", "우산이 있어요", "우산", true],
    ["inside a word, not at its start", "새우산이 있어요", "우산", false],
  ])("%s", async (_name, line, word, stays) => {
    const { blockIds, id } = open("하나", `${word} 셋`);
    const cardId = await addCard(blockIds[1]!, word);
    expect((await save(id, ["하나", line])).ok).toBe(stays);
    expect(Boolean(card(cardId))).toBe(true);
  });

  const WORDS = [..."가나다라마바사아자차카타파하거너더러머버서어저처커터"].slice(0, 24).map((letter) => `낱말${letter}`);
  it.each<[number, string]>([
    [1, "1 card will be lost: 낱말가. Its word is not in the new lines."],
    [3, "3 cards will be lost: 낱말가, 낱말나, 낱말다. Their words are not in the new lines."],
    [12, `12 cards will be lost: ${WORDS.slice(0, 12).join(", ")}. Their words are not in the new lines.`],
    [13, `13 cards will be lost: ${WORDS.slice(0, 12).join(", ")} and 1 more. Their words are not in the new lines.`],
    [24, `24 cards will be lost: ${WORDS.slice(0, 12).join(", ")} and 12 more. Their words are not in the new lines.`],
  ])("asks before %i cards are lost", async (count, message) => {
    const { blockIds, id } = open("하나", LONG, WORDS.slice(0, count).join(" "));
    const kept = await addCard(blockIds[1]!, "우산을");
    for (const word of WORDS.slice(0, count)) {
      await addCard(blockIds[2]!, word);
    }
    const before = JSON.stringify([server.rowsOf("review_cards"), server.rowsOf("content_blocks")]);
    const lines = ["하나", "노란 우산을 들고"];
    expect(await save(id, lines)).toMatchObject({
      ok: false, reason: "block-has-review-cards", reviewCardCount: count, lostWords: WORDS.slice(0, count), message,
    });
    expect(JSON.stringify([server.rowsOf("review_cards"), server.rowsOf("content_blocks")])).toBe(before);

    expect(await save(id, lines, { acknowledgeReviewCardDeletion: true })).toMatchObject({ ok: true });
    expect((server.rowsOf("review_cards") as any[]).map(({ id }) => id)).toEqual([kept]);
    expect(lineOf(kept)).toBe("노란 우산을 들고");
  });
});

describe("the translation on a card", () => {
  const translate = (blockId: string, korean: string, text: string, table: "english" | "indonesian" = "english") =>
    server.database.prepare(`INSERT OR REPLACE INTO line_${table} (block_id, korean, ${table}, model_id, created_at) VALUES (?, ?, ?, 'm', 1)`).run(blockId, korean, text);

  it("is the one of its line when the lesson has it, in each language, and nothing is written", async () => {
    const { blockIds, id } = open(LONG);
    const cardId = await addCard(blockIds[0]!, "우산을");
    server.database.prepare("INSERT INTO card_indonesian (review_card_id, meaning, written_by, created_at, updated_at) VALUES (?, 'payung', 'owner', 1, 1)").run(cardId);
    await save(id, ["노란 우산을 들고", "시장에 갔어요"]);
    const sides = () => [server.sides(cardId).en.sentenceTranslation, server.sides(cardId).id.sentenceTranslation];
    expect(sides()).toEqual([null, null]);

    const line = card(cardId)!.source_block_id;
    translate(line, LONG, "Of the old line.");
    expect(sides()).toEqual([null, null]);
    const before = JSON.stringify([card(cardId), server.rowsOf("card_indonesian")]);
    translate(line, "노란 우산을 들고", "With a yellow umbrella.");
    translate(line, "노란 우산을 들고", "Dengan payung kuning.", "indonesian");
    expect(sides()).toEqual(["With a yellow umbrella.", "Dengan payung kuning."]);
    const back = async (language: string) => (await server.api("review/getQueue", { language })).cards[0].back;
    expect(await back("en")).toMatchObject({ sentenceTranslation: "With a yellow umbrella.", language: "en" });
    expect(await back("id")).toMatchObject({ sentenceTranslation: "Dengan payung kuning.", language: "id" });
    expect(JSON.stringify([card(cardId), server.rowsOf("card_indonesian")])).toBe(before);

    // "Clear" in Settings takes away the texts of the lines.
    server.database.exec("DELETE FROM line_english");
    expect(sides()).toEqual([null, "Dengan payung kuning."]);
  });

  it("its own translation comes first", async () => {
    const { blockIds } = open(LONG);
    const cardId = await addCard(blockIds[0]!, "우산을");
    translate(blockIds[0]!, LONG, "Another one.");
    expect(server.sides(cardId).en.sentenceTranslation).toBe(TEXTS.sentenceTranslation);
  });

  it.each(["en", "id"] as const)("an answer of Claude for the old sentence does not come on the card (%s)", async (language) => {
    const { blockIds, id } = open(LONG, "모자가 좋아요");
    const other = language === "en" ? "id" : "en";
    const cut = await addCard(blockIds[0]!, "우산을", { language: other });
    const stays = await addCard(blockIds[1]!, "모자가", { language: other });
    const { gate, release } = hold();
    server.answerWith(async (asked) => {
      await gate;
      return goodAnswer(asked);
    });
    const work = server.make(language);
    await save(id, ["노란 우산을 들고", "시장에 갔어요", "모자가 좋아요"]);
    release();
    await work;
    expect(server.sides(cut)[language]).toMatchObject({ meaning: expect.any(String), sentenceTranslation: null });
    expect(server.sides(stays)[language]).toMatchObject({ meaning: expect.any(String), sentenceTranslation: expect.any(String) });
  });
});

describe("only the ending of the word changed", () => {
  const nameWord = (cardId: string, kind: string, basicForm: string) =>
    server.database.prepare("INSERT INTO card_word_types VALUES (?, ?, ?, NULL, NULL, 1, 1)").run(cardId, kind, basicForm);
  async function addNoun(blockId: string, word = "우산을", basicForm = "우산") {
    const cardId = await addCard(blockId, word);
    nameWord(cardId, "noun", basicForm);
    return cardId;
  }

  it("the card goes along, and keeps its word, its dates and all its other texts, without a request", async () => {
    const { blockIds, id } = open("하나", LONG, "둘");
    const cardId = await addNoun(blockIds[1]!);
    server.database.prepare("UPDATE review_cards SET reps = 3, stability = 4.5, due_at = 99, last_review_at = 5, fsrs_state = 'Review' WHERE id = ?").run(cardId);
    const before = { rest: restOf(cardId), kinds: server.rowsOf("card_word_types"), asked: server.requests.length };
    const text = LONG.replace("우산을", "우산이");
    expect(await save(id, ["하나", text, "둘"])).toMatchObject({ ok: true });
    expect(lineOf(cardId)).toBe(text);
    expect(card(cardId)).toMatchObject({
      surface: "우산을",
      sentence_context: text,
      sentence_context_hash: hashSentenceContext(text),
      sentence_translation: null,
    });
    expect({ rest: restOf(cardId), kinds: server.rowsOf("card_word_types"), asked: server.requests.length }).toEqual(before);
  });

  it("again and again", async () => {
    const { blockIds, id } = open("하나", LONG);
    const cardId = await addNoun(blockIds[1]!);
    for (const word of ["우산이", "우산도", "우산입니다", "우산을"]) {
      expect(await save(id, ["하나", `이제 노란 ${word}`])).toMatchObject({ ok: true });
      expect(lineOf(cardId)).toBe(`이제 노란 ${word}`);
    }
  });

  it("the steps of an old page do the same", async () => {
    const { blockIds, id } = open("하나", LONG);
    const cardId = await addNoun(blockIds[1]!);
    const blockOps = [{ op: "edit", blockId: blockIds[1], korean: "노란 우산이 좋아요" }];
    expect(await server.api("content/updateContent", { contentItemId: id, blockOps })).toMatchObject({ ok: true });
    expect(lineOf(cardId)).toBe("노란 우산이 좋아요");
  });

  it("a waiting card and a known one go along too", async () => {
    const { blockIds, id } = open("우산을 모자를 사요");
    const waits = await addNoun(blockIds[0]!);
    const known = await addNoun(blockIds[0]!, "모자를", "모자");
    server.database.prepare("UPDATE review_cards SET activation_state = 'deferred' WHERE id = ?").run(waits);
    server.database.prepare("UPDATE review_cards SET activation_state = 'known' WHERE id = ?").run(known);
    await save(id, ["우산이 모자가 좋아요"]);
    expect([lineOf(waits), card(waits)!.activation_state]).toEqual(["우산이 모자가 좋아요", "deferred"]);
    expect([lineOf(known), card(known)!.activation_state]).toEqual(["우산이 모자가 좋아요", "known"]);
  });

  it("a rating from before the edit can be taken back", async () => {
    const { blockIds, id } = open("하나", LONG);
    const cardId = await addNoun(blockIds[1]!);
    const { due_at } = card(cardId)!;
    const { ratingId } = await server.api("review/submitRating", { reviewCardId: cardId, rating: "good" });
    await save(id, ["하나", "노란 우산이 좋아요"]);
    await server.api("review/undoRating", { reviewCardId: cardId, ratingId });
    expect(card(cardId)).toMatchObject({ due_at, reps: 0, sentence_context: "노란 우산이 좋아요" });
  });

  it.each<[string, string[], string]>([
    ["the word itself in another line comes first, as before", ["하나", "노란 우산이 좋아요", "둘", "저는 우산을 사요"], "저는 우산을 사요"],
    ["two pieces have it: the one that is more like the old line", ["하나", "우산도 사요", "비가 와서 저는 노란 우산이", "둘", "셋"], "비가 와서 저는 노란 우산이"],
    ["the same piece two times: the first", ["하나", "노란 우산이", "노란 우산이", "둘", "셋"], "노란 우산이"],
    ["a longer word is not it", ["하나", "비가 와서 저는 노란 우산꽂이", "우산이 좋아요", "둘", "셋"], "우산이 좋아요"],
  ])("%s", async (_name, lines, expected) => {
    const { blockIds, id } = open("하나", LONG, "둘", "셋");
    const cardId = await addNoun(blockIds[1]!);
    expect(await save(id, lines)).toMatchObject({ ok: true });
    expect(lineOf(cardId)).toBe(expected);
  });

  it.each<[string, string[]]>([
    ["only another line has it", ["하나", "비가 와요", "둘", "저는 우산이 좋아요"]],
    ["only a longer word has it", ["하나", "노란 우산꽂이", "둘", "저는 우산이 좋아요"]],
  ])("the question comes when %s", async (_name, lines) => {
    const { blockIds, id } = open("하나", LONG, "둘", "저는 우산이 좋아요");
    await addNoun(blockIds[1]!);
    expect(await save(id, lines)).toMatchObject({ ok: false, lostWords: ["우산을"] });
  });

  it.each<[string, string, string, ((cardId: string) => void) | null]>([
    ["a verb", "먹었어요", "먹어요", (cardId) => nameWord(cardId, "verb", "먹다")],
    ["one syllable", "물을", "물이", (cardId) => nameWord(cardId, "noun", "물")],
    ["a kind that is not clear", "우산을", "우산이", (cardId) => nameWord(cardId, "unclear", "")],
    ["a card without a kind", "우산을", "우산이", null],
    ["a word with Latin letters", "coffee를", "coffee가", null],
  ])("the question comes for %s, and Claude is not asked", async (_name, word, other, prepare) => {
    const { blockIds, id } = open("하나", `오늘 ${word}`);
    const cardId = await addCard(blockIds[1]!, word);
    prepare?.(cardId);
    const asked = server.requests.length;
    expect(await save(id, ["하나", `오늘 ${other}`])).toMatchObject({
      ok: false,
      message: `1 card will be lost: ${word}. Its word is not in the new lines.`,
    });
    expect(server.requests).toHaveLength(asked);
  });

  it("the question names only the card that really goes", async () => {
    const { blockIds, id } = open("하나", "우산을 모자를 사요");
    const kept = await addNoun(blockIds[1]!);
    const lost = await addNoun(blockIds[1]!, "모자를", "모자");
    const lines = ["하나", "우산이 좋아요"];
    expect(await save(id, lines)).toMatchObject({ ok: false, reviewCardCount: 1, lostWords: ["모자를"] });
    expect(await save(id, lines, { acknowledgeReviewCardDeletion: true })).toMatchObject({ ok: true });
    expect([lineOf(kept), card(lost)]).toEqual(["우산이 좋아요", undefined]);
  });

  it("a card of the new word stays beside it, and a tap finds that one", async () => {
    const { blockIds, id } = open("우산을 사요", "우산이 좋아요");
    const old = await addNoun(blockIds[0]!);
    const other = await addNoun(blockIds[1]!, "우산이");
    await save(id, ["우산이 예뻐요", "우산이 좋아요"]);
    expect([lineOf(old), lineOf(other)]).toEqual(["우산이 예뻐요", "우산이 좋아요"]);
    const statusOf = (word: string) => server.api("reading/getWordStudyStatus", { canonicalForm: word, surface: word, blockId: blockIds[0]! });
    expect(await statusOf("우산이")).toMatchObject({ reviewCardId: other });
    expect(await statusOf("우산도")).toMatchObject({ eligibility: "eligible" });
  });
});
