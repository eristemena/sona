import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createStudy, type Study } from "../setup/card-lesson.js";

let study: Study;

beforeEach(() => {
  study = createStudy();
});
afterEach(() => study.database.close());

const words = () => study.cardLessonService.getCardWords().words.map(({ word }) => word);

describe("the words of a lesson from cards", () => {
  it("takes only active cards that have a rating", () => {
    study.review("우산", "good", 10);
    study.review("창문", null);
    const known = study.review("늦었어요", "good", 11);
    study.knownWordService.markKnownWord({ canonicalForm: "늦었어요", surface: "늦었어요", source: "review-promoted", reviewCardId: known });
    const waiting = study.review("조용해요", "good", 12);
    study.database.prepare("UPDATE review_cards SET activation_state = 'deferred' WHERE id = ?").run(waiting);

    expect(study.cardLessonService.getCardWords().words).toEqual([
      { reviewCardId: expect.any(String), word: "우산", meaning: "umbrella", language: "en", lastRating: "good" },
    ]);
  });

  it("takes the last round before harder words of an earlier one", () => {
    study.review("먼저", "again", 10);
    study.review("그다음", "again", 20);
    study.endRound(5, 25);
    ["하나", "둘", "셋", "넷", "다섯"].forEach((word, index) => study.review(word, "easy", 30 + index));
    study.endRound(28, 40);

    // Five of the round, and the newest one from before. The hard one stands first.
    expect(words()).toEqual(["그다음", "다섯", "넷", "셋", "둘", "하나"]);
  });

  it("takes the hardest ones when the round had more than six, and then the newest", () => {
    study.endRound(1, 2);
    const ratings = ["easy", "good", "good", "hard", "again", "easy", "hard", "again"];
    ratings.forEach((rating, index) => study.review(`${"가나다라마바사아"[index]}요`, rating, 10 + index));

    expect(words()).toEqual(["아요", "마요", "사요", "라요", "다요", "나요"]);
  });

  it("counts a round that has no end yet, and uses the last rating of a card", () => {
    const first = study.review("우산", "again", 10);
    study.endRound(5, 12);
    study.rate(first, "easy", 20);
    study.review("창문", "good", 21);

    expect(study.cardLessonService.getCardWords().words.map(({ word, lastRating }) => [word, lastRating])).toEqual([
      ["창문", "good"],
      ["우산", "easy"],
    ]);
  });

  it("says how many cards the next round has", () => {
    ["하나", "둘", "셋", "넷", "다섯", "여섯", "일곱"].forEach((word) => study.review(word, null));
    expect(study.cardLessonService.getCardWords()).toEqual({ words: [], nextRoundSize: 5, language: "en" });
  });

  it("makes no lesson with fewer than three words, or with a card that is gone", () => {
    const ids = [study.review("우산", "good", 1), study.review("창문", "good", 2), study.review("조용해요", "good", 3)];
    expect(() => study.cardLessonService.start(ids.slice(0, 2))).toThrow("Reload the page");
    study.database.prepare("DELETE FROM review_cards WHERE id = ?").run(ids[0]);
    expect(() => study.cardLessonService.start(ids)).toThrow("Reload the page");
    expect(study.cardLessonService.getState()).toEqual({ status: "none" });
    expect(study.claude.requests).toHaveLength(0);
  });
});
