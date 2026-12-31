import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { UpdateContentBlockOp } from "../../packages/domain/src/contracts/content-library.js";
import {
  askedWords,
  checkAnswer,
  createStudy,
  lessonAnswer,
  madeLesson,
  reviewSix,
  type Request,
  type Study,
} from "../setup/card-lesson.js";
import { claudeAnswer } from "../setup/claude.js";

let study: Study;
let lessonId: string;
let cardIds: string[];

beforeEach(async () => {
  study = createStudy([
    () => claudeAnswer(lessonAnswer(askedWords(study.claude.requests[0]!.body as Request))),
    () => claudeAnswer(checkAnswer()),
  ]);
  cardIds = reviewSix(study);
  study.cardLessonService.start(cardIds);
  const state = await madeLesson(study);
  if (state.status !== "ready") {
    throw new Error(JSON.stringify(state));
  }
  lessonId = state.contentItemId;
});
afterEach(() => {
  expect(study.database.pragma("foreign_key_check")).toEqual([]);
  study.database.close();
});

const open = () => study.readingSessionService.getReadingSession(lessonId);
const block = (number: number) => open().blocks[number - 1]!;
const marks = (number: number) => block(number).cardWords ?? [];
const status = (number: number, word: string) =>
  study.knownWordService.getWordStudyStatus({ blockId: block(number).id, canonicalForm: word, surface: word });
const add = (number: number, word: string) =>
  study.readingSessionService.addToDeck({
    blockId: block(number).id,
    token: word,
    canonicalForm: word,
    sentenceContext: block(number).korean,
  });
const change = (...blockOps: UpdateContentBlockOp[]) =>
  study.contentActions.updateContent({ contentItemId: lessonId, blockOps, acknowledgeReviewCardDeletion: true });
const count = (table: string) => study.database.prepare(`SELECT COUNT(*) FROM ${table}`).pluck().get();
const deleteCard = (id: string) => study.database.prepare("DELETE FROM review_cards WHERE id = ?").run(id);

describe("the words of a card in a lesson", () => {
  it("keeps them with their sentence, and other lessons have none", () => {
    expect(marks(1)).toEqual(["젖었어요"]);
    expect(marks(3)).toEqual(["우산을", "빌려줘요"]);
    expect(open().cards).toEqual({ wordCount: 6, missing: [] });
    expect(study.readingSessionService.getReadingSession("l1").cards).toBeUndefined();
  });

  it("knows the card of a word with another ending, and makes no second card", () => {
    expect(status(3, "우산을")).toMatchObject({ eligibility: "already-in-deck", canonicalForm: "우산", lessonCardWord: "우산" });
    expect(add(3, "우산을")).toMatchObject({ disposition: "duplicate-blocked", reviewCardId: cardIds[0] });
    expect(count("review_cards")).toBe(6);

    // A word without a line, and the same word in another lesson, are as before.
    expect(status(3, "친구가")).toMatchObject({ eligibility: "eligible" });
    expect(status(3, "친구가")).not.toHaveProperty("lessonCardWord");
    expect(study.knownWordService.getWordStudyStatus({ blockId: "b1", canonicalForm: "우산을", surface: "우산을" })).toMatchObject({
      eligibility: "eligible",
    });
  });

  it("shows a card that waits", () => {
    study.database.prepare("UPDATE review_cards SET activation_state = 'deferred' WHERE id = ?").run(cardIds[0]);
    expect(status(3, "우산을")).toMatchObject({ eligibility: "deferred", lessonCardWord: "우산" });
    expect(add(3, "우산을")).toMatchObject({ disposition: "deferred", reviewCardId: cardIds[0] });
  });

  it("stays when the sentence is edited around it, goes with the word, and comes back with it", () => {
    const { id } = block(3);
    change({ op: "edit", blockId: id, korean: "동생이 우산을 써요." });
    expect(marks(3)).toEqual(["우산을"]);
    change({ op: "edit", blockId: id, korean: "동생이 모자를 써요." });
    expect(marks(3)).toEqual([]);
    change({ op: "edit", blockId: id, korean: "우산을 빌려줘요." });
    expect(marks(3)).toEqual(["우산을", "빌려줘요"]);
  });

  it("goes to the new sentence at the place of a deleted one, and only when its word is there", () => {
    const deleted = [3, 10].map((number) => block(number).id);
    change(
      ...deleted.map((blockId) => ({ op: "delete" as const, blockId })),
      { op: "add", korean: "우산을 접어요.", insertAfterOrdinal: 2 },
    );
    expect(marks(3)).toEqual(["우산을"]);
    expect(open().cards).toEqual({ wordCount: 6, missing: ["빌려주세요"] });
    expect(
      study.database.prepare("SELECT COUNT(*) FROM lesson_card_marks WHERE block_id IN (?, ?)").pluck().get(...deleted),
    ).toBe(0);
  });

  it("says nothing about cards when no word is left", () => {
    const [first, ...others] = open().blocks;
    change({ op: "edit", blockId: first!.id, korean: "비가 와요." }, ...others.map(({ id }) => ({ op: "delete" as const, blockId: id })));
    expect(open().cards).toBeUndefined();
  });

  it("stays when the card is known, and Undo gives the card back", () => {
    study.knownWordService.markKnownWord({ canonicalForm: "우산", surface: "우산", source: "review-promoted", reviewCardId: cardIds[0]! });
    expect(marks(3)).toContain("우산을");
    const known = status(3, "우산을");
    expect(known).toMatchObject({ eligibility: "known-word", canonicalForm: "우산", lessonCardWord: "우산" });
    // The page did not know it yet.
    expect(add(3, "우산을")).toMatchObject({ reviewCardId: null, message: "You know this word." });

    study.knownWordService.clearKnownWord({ canonicalForm: known.canonicalForm, reviewCardId: known.reviewCardId });
    expect(status(3, "우산을")).toMatchObject({ eligibility: "already-in-deck", reviewCardId: cardIds[0] });
    expect(count("review_cards")).toBe(6);
  });

  it("stays when the card is deleted, and a new card belongs to all its places", () => {
    deleteCard(cardIds[0]!);
    expect(marks(3)).toContain("우산을");
    const free = status(3, "우산을");
    expect(free).toMatchObject({ eligibility: "eligible" });
    expect(free).not.toHaveProperty("lessonCardWord");

    const added = add(3, "우산을");
    expect(added.disposition).toBe("created");
    expect(status(2, "우산이")).toMatchObject({ eligibility: "already-in-deck", reviewCardId: added.reviewCardId, lessonCardWord: "우산을" });
    expect(add(2, "우산이").reviewCardId).toBe(added.reviewCardId);
  });

  it("finds the card again when the word was saved in another lesson", () => {
    deleteCard(cardIds[0]!);
    const again = study.review("우산", null);
    expect(status(3, "우산을")).toMatchObject({ eligibility: "already-in-deck", reviewCardId: again });
  });

  it("goes with its lesson, and the cards stay as they were", () => {
    const cards = () => study.database.prepare("SELECT * FROM review_cards ORDER BY id").all();
    const before = cards();
    study.contentActions.deleteContent(lessonId);
    expect([count("lesson_card_words"), count("lesson_card_marks")]).toEqual([0, 0]);
    expect(cards()).toEqual(before);
  });

  it("changes no card and makes none", () => {
    expect(count("review_cards")).toBe(6);
    expect(count("review_events")).toBe(6);
    expect(study.database.prepare("SELECT DISTINCT reps FROM review_cards").pluck().all()).toEqual([1]);
  });
});

describe("the red words of a line that was cut", () => {
  const save = (lines: string[]) => {
    const { title } = study.database.prepare("SELECT title FROM content_library_items WHERE id = ?").get(lessonId) as { title: string };
    return study.contentActions.updateContent({
      contentItemId: lessonId,
      blockOps: [],
      lines: lines.map((korean) => ({ korean })),
      expected: { title, difficulty: 1, sentences: open().blocks.map(({ korean }) => korean) },
      acknowledgeReviewCardDeletion: true,
    });
  };

  it("go to each piece that has them, also with a longer ending, and not to other lines", () => {
    const lines = open().blocks.map(({ korean }) => korean);
    expect(save([...lines.slice(0, 2), "친구가 우산을요", "빌려줘요 네", ...lines.slice(3), "우산을 또 사요."])).toMatchObject({ ok: true });
    expect(marks(3)).toEqual(["우산을요"]);
    expect(marks(4)).toEqual(["빌려줘요"]);
    expect(marks(12)).toEqual([]);
    expect(status(3, "우산을요")).toMatchObject({ eligibility: "already-in-deck", reviewCardId: cardIds[0], lessonCardWord: "우산" });
    expect(count("review_cards")).toBe(6);
  });

  it("go to a new line when the old one is gone", () => {
    const lines = open().blocks.map(({ korean }) => korean);
    save([...lines.slice(0, 2), "바람이 불어요", "우산을 접어요", ...lines.slice(3)]);
    expect(marks(3)).toEqual([]);
    expect(marks(4)).toEqual(["우산을"]);
  });
});
