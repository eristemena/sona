import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { SqliteCardLessonRepository } from "../../packages/data/src/sqlite/card-lesson-repository.js";
import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import type { ReviewRating } from "../../packages/domain/src/content/review-card.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";
import { KnownWordService } from "../../packages/services/src/content/known-word-service.js";
import { ReviewCardService } from "../../packages/services/src/content/review-card-service.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const RATINGS: ReviewRating[] = ["again", "hard", "good", "easy"];
const AGAIN = "This card was reviewed again.";

let now: number;
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;
let review: DailyReviewService;
let deck: ReviewCardService;
let knownWords: KnownWordService;

beforeEach(() => {
  now = new Date(2026, 11, 25, 12).getTime();
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  database.exec(`
    INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at)
      VALUES ('l', 'L', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
    INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
      VALUES ('b', 'l', 1, '문장', 1, 'article', 1), ('b2', 'l', 2, '다른 문장', 1, 'article', 1);
  `);
  repository = new SqliteContentLibraryRepository(database);
  const clock = { repository, now: () => now };
  review = new DailyReviewService({ ...clock, settingsRepository: new SqliteSettingsRepository(database) });
  deck = new ReviewCardService(clock);
  knownWords = new KnownWordService(clock);
});

afterEach(() => database.close());

/** All at the same moment, with the id of each card. */
const add = (...words: string[]) =>
  words.map((word) => deck.addToDeck({ blockId: "b", token: word, canonicalForm: word, sentenceContext: "문장" }).reviewCardId!);

const rate = (id: string, rating: ReviewRating, startedAt?: number) =>
  review.submitRating({
    reviewCardId: id,
    rating,
    ...(startedAt === undefined ? {} : { sessionCompletion: { startedAt, cardsReviewed: 1 } }),
  });
const undo = (id: string, { ratingId }: { ratingId: string }) => review.undoRating({ reviewCardId: id, ratingId });

const rows = (sql: string) => database.prepare(sql).all() as Array<Record<string, unknown>>;
/** Everything that a rating can change. Only the time of the last change of a card is not in it. */
const everything = () => ({
  cards: rows("SELECT * FROM review_cards ORDER BY id").map(({ updated_at: _, ...card }) => card),
  ratings: rows("SELECT * FROM review_events ORDER BY rowid"),
  days: rows("SELECT * FROM study_days ORDER BY study_date"),
  rounds: rows("SELECT * FROM study_sessions ORDER BY rowid"),
  known: rows("SELECT * FROM known_words ORDER BY canonical_form"),
});
const numbers = (id: string) => {
  const { fsrsState, dueAt, stability, difficulty, elapsedDays, scheduledDays, reps, lapses, lastReviewAt } =
    repository.getReviewCard(id)!;
  return { fsrsState, dueAt, stability, difficulty, elapsedDays, scheduledDays, reps, lapses, lastReviewAt };
};
const days = () => rows("SELECT study_date FROM study_days ORDER BY study_date").map((row) => row.study_date);

/** How a card gets there: each rating, when it is due. */
const STARTS: Record<string, { ratings: ReviewRating[]; state: string }> = {
  "a new card": { ratings: [], state: "New" },
  "a card at the first learning step": { ratings: ["again"], state: "Learning" },
  "a card at the second learning step": { ratings: ["good"], state: "Learning" },
  "a card in review": { ratings: ["good", "good", "good"], state: "Review" },
  "a card that is learned again": { ratings: ["easy", "again"], state: "Relearning" },
};

describe("Undo gives all numbers back", () => {
  for (const [name, { ratings, state }] of Object.entries(STARTS)) {
    it.each(RATINGS)(`${name}, after %s`, (wrong) => {
      const [card, twin] = add("빵", "물") as [string, string];
      for (const rating of ratings) {
        now = Math.max(now, repository.getReviewCard(card)!.dueAt) + MINUTE;
        rate(card, rating);
        rate(twin, rating);
      }
      now = Math.max(now, repository.getReviewCard(card)!.dueAt) + 2 * MINUTE;
      expect(repository.getReviewCard(card)!.fsrsState).toBe(state);

      const before = everything();
      const saved = rate(card, wrong, now - MINUTE);
      expect(everything()).not.toEqual(before);
      expect(undo(card, saved)).toEqual({ reviewCardId: card, dueAt: numbers(twin).dueAt });
      expect(everything()).toEqual(before);

      // And now the good rating, next to a card that never had the wrong one.
      for (const right of RATINGS) {
        now += MINUTE;
        const again = rate(card, right);
        const withoutWrong = rate(twin, right);
        expect({ ...again, reviewCardId: "", ratingId: "" }).toEqual({ ...withoutWrong, reviewCardId: "", ratingId: "" });
        expect(numbers(card)).toEqual(numbers(twin));
        now = Math.max(now, numbers(card).dueAt);
      }
    });
  }

  it("the same rating can be taken back and given many times", () => {
    const [card] = add("빵") as [string];
    const before = everything();
    for (const wrong of [...RATINGS, ...RATINGS]) {
      now += 1000;
      undo(card, rate(card, wrong));
    }
    expect(everything()).toEqual(before);
  });

  it("'Make a lesson from these words' does not know the rating", () => {
    const lessons = new SqliteCardLessonRepository(database, repository);
    const [card, other] = add("빵", "물") as [string, string];
    rate(card, "good");
    rate(other, "good");
    now += DAY;
    const saved = rate(card, "again");
    const lastRatings = () => lessons.listReviewedCards().map(({ word, lastRating }) => [word, lastRating]);
    expect(lastRatings()).toContainEqual(["빵", "again"]);
    undo(card, saved);
    expect(lastRatings()).toContainEqual(["빵", "good"]);
  });
});

describe("the study day", () => {
  it("goes away with its only rating", () => {
    const [card] = add("빵") as [string];
    const saved = rate(card, "good");
    expect(days()).toEqual(["2026-12-25"]);
    undo(card, saved);
    expect(days()).toEqual([]);
  });

  it("stays when another card was rated, before or after", () => {
    const [first, second] = add("빵", "물") as [string, string];
    const one = rate(first, "good");
    const two = rate(second, "good");
    undo(first, one);
    expect(days()).toEqual(["2026-12-25"]);
    undo(second, two);
    expect(days()).toEqual([]);
  });

  it("stays when the other card was deleted since then", () => {
    const [first, second] = add("빵", "물") as [string, string];
    const saved = rate(first, "good");
    rate(second, "good");
    database.prepare("DELETE FROM review_cards WHERE id = ?").run(second);
    undo(first, saved);
    expect(days()).toEqual(["2026-12-25"]);
  });

  it("is the day of the rating, also when Undo comes after midnight", () => {
    const [card] = add("빵") as [string];
    now = new Date(2026, 11, 25, 23, 59, 30).getTime();
    const saved = rate(card, "good", now - MINUTE);
    now += MINUTE;
    undo(card, saved);
    expect(days()).toEqual([]);
    rate(card, "good", now - 2 * MINUTE);
    expect(days()).toEqual(["2026-12-26"]);
    expect(review.getHomeDashboard("chosen").studyDays).toMatchObject({ today: "2026-12-26", total: 1 });
  });

  it("from before this phase always stays: nobody counted its ratings", () => {
    const [card] = add("빵") as [string];
    database.exec("INSERT INTO study_days (study_date) VALUES ('2026-12-25')");
    undo(card, rate(card, "good"));
    expect(days()).toEqual(["2026-12-25"]);
  });
});

describe("the end of a round", () => {
  it("goes away, and only this one", () => {
    const lessons = new SqliteCardLessonRepository(database, repository);
    const [first, second, third] = add("빵", "물", "집") as [string, string, string];
    rate(first, "good", 1000);
    now += MINUTE;
    const saved = rate(second, "hard", 2000);
    now += MINUTE;
    // Another device.
    rate(third, "good", 3000);
    const starts = () => rows("SELECT started_at FROM study_sessions ORDER BY rowid").map((row) => row.started_at);
    expect(starts()).toEqual([1000, 2000, 3000]);

    undo(second, saved);
    expect(starts()).toEqual([1000, 3000]);
    now += MINUTE;
    rate(second, "good", 2000);
    expect(starts()).toEqual([1000, 3000, 2000]);
    expect(lessons.getLastRoundStart()).toBe(2000);
  });

  it("stays when a card in the middle of the next round is taken back", () => {
    const [first, second] = add("빵", "물") as [string, string];
    rate(first, "good", 1000);
    undo(second, rate(second, "good"));
    expect(rows("SELECT * FROM study_sessions")).toHaveLength(1);
  });
});

describe("the waiting cards", () => {
  const words = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => `word ${from + index}`);
  /** One minute apart, so their order is clear. */
  const addInOrder = (from: number, to: number) =>
    words(from, to).map((word) => {
      now += MINUTE;
      return add(word)[0]!;
    });
  const newCards = () =>
    database.prepare("SELECT COUNT(*) FROM review_cards WHERE activation_state = 'active' AND reps = 0").pluck().get();
  const stateOf = (id: string) => repository.getReviewCard(id)!.activationState;

  it("the card that took the place waits again, and everything is as before", () => {
    const ids = addInOrder(1, 53);
    now += MINUTE;
    const before = everything();
    const saved = rate(ids[0]!, "good");
    now += 1000;
    review.getQueue();
    expect([50, 51].map((index) => stateOf(ids[index]!))).toEqual(["active", "deferred"]);

    undo(ids[0]!, saved);
    expect(everything()).toEqual(before);
    expect(newCards()).toBe(50);
    review.getQueue();
    expect(everything()).toEqual(before);

    // Its turn comes again.
    rate(ids[0]!, "good");
    review.getQueue();
    expect([50, 51].map((index) => stateOf(ids[index]!))).toEqual(["active", "deferred"]);
  });

  it("nothing waits again when no card took the place", () => {
    const ids = addInOrder(1, 53);
    const before = everything();
    undo(ids[0]!, rate(ids[0]!, "good"));
    expect(everything()).toEqual(before);
  });

  it("the card itself never waits, also when it is the newest", () => {
    const ids = addInOrder(1, 51);
    const saved = rate(ids[49]!, "good");
    review.getQueue();
    undo(ids[49]!, saved);
    expect(stateOf(ids[49]!)).toBe("active");
    expect(stateOf(ids[50]!)).toBe("deferred");
  });

  it("a started card that was rated or is known since then keeps its state", () => {
    const ids = addInOrder(1, 52);
    const first = rate(ids[0]!, "good");
    review.getQueue();
    rate(ids[50]!, "good");
    undo(ids[0]!, first);
    expect(stateOf(ids[50]!)).toBe("active");
    expect(newCards()).toBe(50);

    const second = rate(ids[1]!, "good");
    review.getQueue();
    knownWords.markKnownWord({ canonicalForm: "word 52", surface: "word 52", source: "manual", reviewCardId: ids[51]! });
    undo(ids[1]!, second);
    expect(stateOf(ids[51]!)).toBe("known");
    expect(newCards()).toBe(50);
  });

  it("a card that was not new changes no waiting card", () => {
    const ids = addInOrder(1, 52);
    rate(ids[0]!, "again");
    review.getQueue();
    // One more than the limit, as Undo after "I know this word" leaves it.
    database.prepare("UPDATE review_cards SET activation_state = 'active' WHERE id = ?").run(ids[51]!);
    now += 2 * MINUTE;
    undo(ids[0]!, rate(ids[0]!, "good"));
    expect(newCards()).toBe(51);
  });
});

describe("the same request again", () => {
  it("changes nothing and says yes", () => {
    const [card] = add("빵") as [string];
    const saved = rate(card, "good", 1000);
    const answer = undo(card, saved);
    const after = everything();
    expect(undo(card, saved)).toEqual(answer);
    expect(everything()).toEqual(after);
  });

  it("is refused when the card was rated since then", () => {
    const [card] = add("빵") as [string];
    const first = rate(card, "good");
    undo(card, first);
    now += MINUTE;
    const second = rate(card, "easy");
    const after = everything();
    expect(() => undo(card, first)).toThrow(AGAIN);
    expect(everything()).toEqual(after);
    undo(card, second);
  });
});

describe("Undo is refused, and nothing changes", () => {
  const refuses = (reason: string, id: string, saved: { ratingId: string }) => {
    const before = everything();
    expect(() => undo(id, saved)).toThrow(reason);
    expect(everything()).toEqual(before);
  };

  it("when the card was rated again", () => {
    const [card] = add("빵") as [string];
    const first = rate(card, "again");
    now += 2 * MINUTE;
    rate(card, "good");
    refuses(AGAIN, card, first);
  });

  it("when the version before rated the card again", () => {
    const [card] = add("빵") as [string];
    const first = rate(card, "again");
    database.exec(`
      INSERT INTO review_events (id, review_card_id, rating, fsrs_grade, reviewed_at, previous_state, next_state, previous_due_at, next_due_at, scheduled_days)
      VALUES ('old', '${card}', 'good', 3, ${now}, 'Learning', 'Learning', 1, 2, 0);
      UPDATE review_cards SET reps = 2, due_at = 2 WHERE id = '${card}';
    `);
    refuses(AGAIN, card, first);
  });

  it("when the version before rated the card after Undo", () => {
    const [card] = add("빵") as [string];
    const first = rate(card, "again");
    undo(card, first);
    database.exec(`UPDATE review_cards SET reps = 1, due_at = due_at + 5 WHERE id = '${card}'`);
    refuses(AGAIN, card, first);
  });

  it("when the card is deleted", () => {
    const [card] = add("빵") as [string];
    const saved = rate(card, "good");
    database.exec("DELETE FROM review_cards");
    refuses("This card is not there any more.", card, saved);
  });

  it("when the word is known, and it works again when it is not known any more", () => {
    const [card] = add("빵") as [string];
    const saved = rate(card, "good");
    knownWords.markKnownWord({ canonicalForm: "빵", surface: "빵", source: "manual" });
    refuses("You know this word.", card, saved);
    knownWords.clearKnownWord({ canonicalForm: "빵" });
    undo(card, saved);
    expect(numbers(card).reps).toBe(0);
  });

  it("when the rating is of another card, or was never there", () => {
    const [card, other] = add("빵", "물") as [string, string];
    const saved = rate(card, "good");
    refuses(AGAIN, other, saved);
    refuses(AGAIN, card, { ratingId: "never" });
  });
});

describe("what changed since the rating", () => {
  it("stays: the texts and the line of the card", () => {
    const [card] = add("빵") as [string];
    const saved = rate(card, "good");
    review.updateCardDetails({ reviewCardId: card, meaning: "new meaning", grammarPattern: "new", grammarDetails: null });
    database.prepare("UPDATE review_cards SET source_block_id = 'b2', sentence_context = '다른 문장', sentence_context_hash = 'h2' WHERE id = ?").run(card);
    undo(card, saved);
    expect(repository.getReviewCard(card)).toMatchObject({
      meaning: "new meaning",
      grammarPattern: "new",
      sourceBlockId: "b2",
      sentenceContext: "다른 문장",
      sentenceContextHash: "h2",
      fsrsState: "New",
      reps: 0,
      lastReviewAt: null,
    });
  });
});

describe("all in one step, or nothing", () => {
  const breakAt = (when: string) =>
    database.exec(`CREATE TRIGGER broken BEFORE ${when} BEGIN SELECT RAISE(ABORT, 'broken'); END`);

  it.each(["INSERT ON review_events", "INSERT ON study_sessions", "INSERT ON last_ratings"])("saving, with an error at %s", (when) => {
    const [card] = add("빵") as [string];
    const before = everything();
    breakAt(when);
    expect(() => rate(card, "good", 1000)).toThrow("broken");
    expect(everything()).toEqual(before);
    database.exec("DROP TRIGGER broken");
    expect(rate(card, "good", 1000).ratingId).toBeTruthy();
  });

  it.each(["DELETE ON review_events", "DELETE ON study_days", "DELETE ON study_sessions", "UPDATE OF is_undone ON last_ratings"])(
    "Undo, with an error at %s",
    (when) => {
      const [card] = add("빵") as [string];
      const saved = rate(card, "good", 1000);
      const before = everything();
      breakAt(when);
      expect(() => undo(card, saved)).toThrow("broken");
      expect(everything()).toEqual(before);
      database.exec("DROP TRIGGER broken");
      undo(card, saved);
      expect(days()).toEqual([]);
    },
  );
});

it("keeps one row for each card, and none for a deleted card", () => {
  const [card, other] = add("빵", "물") as [string, string];
  rate(card, "again");
  rate(other, "good");
  now += 2 * MINUTE;
  rate(card, "good");
  expect(rows("SELECT * FROM last_ratings")).toHaveLength(2);
  database.prepare("DELETE FROM review_cards WHERE id = ?").run(card);
  expect(rows("SELECT * FROM last_ratings")).toHaveLength(1);
});
