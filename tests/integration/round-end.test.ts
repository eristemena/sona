import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SqliteCardLessonRepository } from "../../packages/data/src/sqlite/card-lesson-repository.js";
import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import type { ReviewRating, RoundEnd } from "../../packages/domain/src/content/review-card.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";
import { KnownWordService } from "../../packages/services/src/content/known-word-service.js";
import { ReviewCardService } from "../../packages/services/src/content/review-card-service.js";

const MINUTE = 60_000;
/** When the round of the test starts. */
let start: number;
let now: number;
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;
let lessons: SqliteCardLessonRepository;
let review: DailyReviewService;
let deck: ReviewCardService;
let knownWords: KnownWordService;

beforeEach(() => {
  setTime(new Date(2027, 0, 2, 12));
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  database.exec(`
    INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at)
      VALUES ('l', 'L', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
    INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
      VALUES ('b', 'l', 1, '문장', 1, 'article', 1);
  `);
  repository = new SqliteContentLibraryRepository(database);
  lessons = new SqliteCardLessonRepository(database, repository);
  const clock = { repository, now: () => now };
  review = new DailyReviewService({ ...clock, settingsRepository: new SqliteSettingsRepository(database) });
  deck = new ReviewCardService(clock);
  knownWords = new KnownWordService(clock);
});

afterEach(() => database.close());

function setTime(date: Date) {
  start = now = date.getTime();
}

const add = (...words: string[]) =>
  words.map((word) => deck.addToDeck({ blockId: "b", token: word, canonicalForm: word, sentenceContext: "문장" }).reviewCardId!);

/** One minute after the action before. */
const rate = (id: string, rating: ReviewRating = "good", sessionCompletion?: RoundEnd) => {
  now += MINUTE;
  return review.submitRating({ reviewCardId: id, rating, ...(sessionCompletion && { sessionCompletion }) });
};
const know = (word: string, reviewCardId: string, sessionCompletion?: RoundEnd) => {
  now += MINUTE;
  return knownWords.markKnownWord({
    canonicalForm: word,
    surface: word,
    source: "manual",
    reviewCardId,
    ...(sessionCompletion && { sessionCompletion }),
  });
};
const forget = (word: string, reviewCardId: string, studySessionId?: string | null) =>
  knownWords.clearKnownWord({ canonicalForm: word, reviewCardId, ...(studySessionId && { studySessionId }) });

const rows = (sql: string) => database.prepare(sql).all() as Array<Record<string, any>>;
const ends = () => rows("SELECT started_at, cards_reviewed FROM study_sessions ORDER BY rowid").map((row) => [row.started_at, row.cards_reviewed]);
const days = () => rows("SELECT study_date, ratings FROM study_days ORDER BY study_date").map((row) => [row.study_date, row.ratings]);
const everything = () => ({
  cards: rows("SELECT * FROM review_cards ORDER BY id").map(({ updated_at: _, ...card }) => card),
  ratings: rows("SELECT * FROM review_events ORDER BY rowid"),
  days: rows("SELECT * FROM study_days ORDER BY study_date"),
  ends: rows("SELECT * FROM study_sessions ORDER BY rowid"),
  known: rows("SELECT * FROM known_words ORDER BY canonical_form"),
  lastRatings: rows("SELECT * FROM last_ratings ORDER BY review_card_id"),
});
const breakAt = (when: string) =>
  database.exec(`CREATE TRIGGER broken BEFORE ${when} BEGIN SELECT RAISE(ABORT, 'broken'); END`);

describe("a known word as the last card", () => {
  it("saves the end, with the time of the last rating", () => {
    const [bread, water] = add("빵", "물") as [string, string];
    const { reviewedAt } = rate(bread);
    const { studySessionId } = know("물", water, { startedAt: start, cardsReviewed: 1 });
    expect(rows("SELECT * FROM study_sessions")).toEqual([
      {
        id: studySessionId,
        started_at: start,
        ended_at: reviewedAt,
        study_date: "2027-01-02",
        cards_reviewed: 1,
        minutes_studied: 1,
        source: "review-session",
      },
    ]);
  });

  it("without the end, as from Reading or an old page, saves none", () => {
    const [bread, water] = add("빵", "물") as [string, string];
    rate(bread);
    expect(know("물", water).studySessionId).toBeNull();
    expect(ends()).toEqual([]);
  });

  it("saves no end and no day when no card was rated since the start", () => {
    const [bread, water, house] = add("빵", "물", "집") as [string, string, string];
    expect(know("빵", bread, { startedAt: start, cardsReviewed: 0 }).studySessionId).toBeNull();
    expect(days()).toEqual([]);
    rate(water);
    // The rated card of this round was deleted.
    expect(know("집", house, { startedAt: now + 1, cardsReviewed: 1 }).studySessionId).toBeNull();
    expect(ends()).toEqual([]);
    expect(repository.getKnownWord("집")).not.toBeNull();
  });

  it("after midnight makes no study day, and the round is still the last one", () => {
    const [old, bread, water] = add("문", "빵", "물") as [string, string, string];
    rate(old, "again", { startedAt: start, cardsReviewed: 1 });
    setTime(new Date(2027, 0, 2, 23, 57, 30));
    rate(bread);
    now += 2 * MINUTE;
    know("물", water, { startedAt: start, cardsReviewed: 1 });
    expect(new Date(now).getDate()).toBe(3);
    expect(days()).toEqual([["2027-01-02", 2]]);
    expect(rows("SELECT study_date FROM study_sessions")).toEqual([{ study_date: "2027-01-02" }, { study_date: "2027-01-02" }]);
    expect(lessons.getLastRoundStart()).toBe(start);
  });
});

describe("Undo of it", () => {
  it("takes back this end and no other one, and then the end comes once", () => {
    const [old, bread, water] = add("문", "빵", "물") as [string, string, string];
    const before = start - MINUTE;
    rate(old, "good", { startedAt: before, cardsReviewed: 1 });
    rate(bread);
    const saved = everything();
    const { studySessionId } = know("물", water, { startedAt: start, cardsReviewed: 1 });
    expect(ends()).toEqual([[before, 1], [start, 1]]);

    forget("물", water, studySessionId);
    expect(everything()).toEqual(saved);
    // The answer got lost: the same request again.
    forget("물", water, studySessionId);
    expect(everything()).toEqual(saved);

    rate(water, "good", { startedAt: start, cardsReviewed: 2 });
    expect(ends()).toEqual([[before, 1], [start, 2]]);
  });

  it("after midnight changes no day", () => {
    setTime(new Date(2027, 0, 2, 23, 57, 30));
    const [bread, water] = add("빵", "물") as [string, string];
    rate(bread);
    now += 2 * MINUTE;
    forget("물", water, know("물", water, { startedAt: start, cardsReviewed: 1 }).studySessionId);
    expect(days()).toEqual([["2027-01-02", 1]]);
  });
});

describe("one end for each round", () => {
  it("the same known word twice, and then a rating because the answers got lost", () => {
    const [bread, water] = add("빵", "물") as [string, string];
    rate(bread);
    const end = { startedAt: start, cardsReviewed: 1 };
    know("물", water, end);
    const { studySessionId } = know("물", water, end);
    expect(rows("SELECT id FROM study_sessions")).toEqual([{ id: studySessionId }]);
    rate(water, "good", { startedAt: start, cardsReviewed: 2 });
    expect(ends()).toEqual([[start, 2]]);
  });

  it("an old page whose round opened again after its end", () => {
    const [bread, water] = add("빵", "물") as [string, string];
    rate(bread, "good", { startedAt: start, cardsReviewed: 1 });
    rate(water, "good", { startedAt: start, cardsReviewed: 2 });
    expect(ends()).toEqual([[start, 2]]);
    expect(lessons.getLastRoundStart()).toBe(start);
  });
});

describe("a last card that is gone", () => {
  it("the end is saved by itself, also twice, and with the time of the last rating", () => {
    const [bread] = add("빵") as [string];
    const { reviewedAt } = rate(bread);
    now += 5 * MINUTE;
    review.endRound({ startedAt: start, cardsReviewed: 1 });
    const { studySessionId } = review.endRound({ startedAt: start, cardsReviewed: 1 });
    expect(rows("SELECT id, ended_at FROM study_sessions")).toEqual([{ id: studySessionId, ended_at: reviewedAt }]);
  });

  it("no rating, no end", () => {
    expect(review.endRound({ startedAt: start, cardsReviewed: 1 })).toEqual({ studySessionId: null });
    const [bread] = add("빵") as [string];
    rate(bread);
    expect(review.endRound({ startedAt: start, cardsReviewed: 0 })).toEqual({ studySessionId: null });
    expect(ends()).toEqual([]);
  });

  it("Undo of the rating before it takes the end back, and a refused Undo does not", () => {
    const [bread] = add("빵") as [string];
    const saved = everything();
    const { ratingId } = rate(bread, "again");
    const { studySessionId } = review.endRound({ startedAt: start, cardsReviewed: 1 });
    const undo = { reviewCardId: bread, ratingId: ratingId!, studySessionId: studySessionId! };
    expect(() => review.undoRating({ ...undo, ratingId: "other" })).toThrow("This card was reviewed again.");
    expect(ends()).toEqual([[start, 1]]);
    review.undoRating(undo);
    review.undoRating(undo);
    expect({ ...everything(), lastRatings: [] }).toEqual(saved);
  });
});

describe("all in one step, or nothing", () => {
  it.each(["INSERT ON known_words", "UPDATE OF activation_state ON review_cards", "INSERT ON study_sessions"])(
    "a known word, with an error at %s",
    (when) => {
      const [bread, water] = add("빵", "물") as [string, string];
      rate(bread);
      const before = everything();
      breakAt(when);
      expect(() => know("물", water, { startedAt: start, cardsReviewed: 1 })).toThrow("broken");
      expect(everything()).toEqual(before);
    },
  );

  it.each(["DELETE ON known_words", "UPDATE OF activation_state ON review_cards", "DELETE ON study_sessions"])(
    "Undo of it, with an error at %s",
    (when) => {
      const [bread, water] = add("빵", "물") as [string, string];
      rate(bread);
      const { studySessionId } = know("물", water, { startedAt: start, cardsReviewed: 1 });
      const before = everything();
      breakAt(when);
      expect(() => forget("물", water, studySessionId)).toThrow("broken");
      expect(everything()).toEqual(before);
    },
  );

  it("a new end in the place of the old one, and Undo of a rating with its end", () => {
    const [bread] = add("빵") as [string];
    const { ratingId } = rate(bread);
    const { studySessionId } = review.endRound({ startedAt: start, cardsReviewed: 1 });
    const before = everything();
    breakAt("INSERT ON study_sessions");
    expect(() => review.endRound({ startedAt: start, cardsReviewed: 1 })).toThrow("broken");
    expect(everything()).toEqual(before);
    database.exec("DROP TRIGGER broken");
    breakAt("DELETE ON study_sessions");
    expect(() => review.undoRating({ reviewCardId: bread, ratingId: ratingId!, studySessionId: studySessionId! })).toThrow("broken");
    expect(everything()).toEqual(before);
  });
});

it("'Make a lesson from these words' takes this round first", () => {
  const old = add("가", "나", "다", "라", "마");
  const first = start;
  old.forEach((id, index) => rate(id, "again", index === 4 ? { startedAt: first, cardsReviewed: 5 } : undefined));
  now += MINUTE;
  start = now;
  const [last, ...cards] = add("차", "바", "사", "아", "자") as [string, ...string[]];
  cards.forEach((id) => rate(id));
  know("차", last, { startedAt: start, cardsReviewed: 4 });
  expect(lessons.getLastRoundStart()).toBe(start);
});
