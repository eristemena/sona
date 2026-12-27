import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { State, createEmptyCard, fsrs, type Card } from "ts-fsrs";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import type { ReviewRating } from "../../packages/domain/src/content/review-card.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";
import { ReviewCardService } from "../../packages/services/src/content/review-card-service.js";

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const START = Date.UTC(2026, 11, 26, 12);
const GRADES = { again: 1, hard: 2, good: 3, easy: 4 } as const;
const RATINGS = Object.keys(GRADES) as ReviewRating[];

let now: number;
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;
let review: DailyReviewService;

beforeEach(() => {
  now = START;
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  database
    .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('l1', 'Lesson', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1)")
    .run();
  database
    .prepare(
      `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
       VALUES ('b1', 'l1', 1, '문장', 1, 'article', 1)`,
    )
    .run();
  repository = new SqliteContentLibraryRepository(database);
  review = openReview();
});

afterEach(() => database.close());

const openReview = () =>
  new DailyReviewService({
    repository,
    settingsRepository: new SqliteSettingsRepository(database),
    now: () => now,
  });

function save(word: string): string {
  const deck = new ReviewCardService({ repository, now: () => now, activeNewCardLimit: 10_000 });
  return deck.addToDeck({ blockId: "b1", token: word, canonicalForm: word, sentenceContext: "문장" }).reviewCardId!;
}

/** Rates a card at the time it is due, and says how long it waits now. */
function rate(id: string, rating: ReviewRating): number {
  now = Math.max(now, repository.getReviewCard(id)!.dueAt);
  return review.submitRating({ reviewCardId: id, rating }).nextDueAt - now;
}

const rateAll = (id: string, ...ratings: ReviewRating[]) => ratings.map((rating) => rate(id, rating));
const stateOf = (id: string) => repository.getReviewCard(id)!.fsrsState;
const rowsOf = (table: string) => database.prepare(`SELECT * FROM ${table} ORDER BY rowid`).all();

describe("a new card", () => {
  it("goes to 10 minutes with the first Good, and to days with the next", () => {
    const id = save("빵");

    expect(rateAll(id, "good", "good", "good", "good", "good")).toEqual([
      10 * MINUTE,
      2 * DAY,
      11 * DAY,
      46 * DAY,
      163 * DAY,
    ]);
    expect(stateOf(id)).toBe("Review");
  });

  it("goes back to the first step with Again", () => {
    const id = save("빵");

    expect(rateAll(id, "good", "again", "good")).toEqual([10 * MINUTE, MINUTE, 10 * MINUTE]);
    expect(stateOf(id)).toBe("Learning");
    expect(rate(id, "good")).toBeGreaterThanOrEqual(DAY);
    expect(stateOf(id)).toBe("Review");
  });

  it("keeps its step with Hard", () => {
    const first = save("빵");
    expect(rateAll(first, "hard", "hard", "good")).toEqual([6 * MINUTE, 6 * MINUTE, 10 * MINUTE]);

    const second = save("물");
    expect(rateAll(second, "good", "hard", "hard")).toEqual([10 * MINUTE, 6 * MINUTE, 6 * MINUTE]);
    expect(rate(second, "good")).toBeGreaterThanOrEqual(DAY);
  });

  it("goes to days at once with Easy", () => {
    const id = save("빵");

    expect(rate(id, "easy")).toBe(8 * DAY);
    expect(stateOf(id)).toBe("Review");
  });

  it("does not use the ratings of another card", () => {
    const [first, second] = [save("빵"), save("물")];
    rate(first, "again");
    rate(second, "good");

    expect(rate(first, "good")).toBe(10 * MINUTE);
    expect(rate(second, "good")).toBeGreaterThanOrEqual(DAY);
  });

  it("keeps its step when two ratings have the same time", () => {
    const id = save("빵");
    review.submitRating({ reviewCardId: id, rating: "again" });
    review.submitRating({ reviewCardId: id, rating: "good" });

    expect(review.submitRating({ reviewCardId: id, rating: "good" }).fsrsState).toBe("Review");
  });
});

describe("a learned card", () => {
  it("goes back to days with one Good after Again", () => {
    const id = save("빵");

    expect(rateAll(id, "easy", "again")).toEqual([8 * DAY, 10 * MINUTE]);
    expect(stateOf(id)).toBe("Relearning");
    expect(rate(id, "good")).toBe(DAY);
    expect(stateOf(id)).toBe("Review");
  });
});

describe("a card that was in Learning before the update", () => {
  it("goes to days with its next Good when its last rating is Good", () => {
    const id = save("빵");
    rate(id, "good");
    // The version before gave 10 minutes again and again.
    const { dueAt } = repository.getReviewCard(id)!;
    const addRating = database.prepare(
      "INSERT INTO review_events VALUES (?, ?, 'good', 3, ?, 'Learning', 'Learning', ?, ?, 0)",
    );
    addRating.run("old-1", id, dueAt, dueAt, dueAt + 10 * MINUTE);

    expect(rate(id, "good")).toBeGreaterThanOrEqual(DAY);
  });

  it("starts at the first step when its older ratings are lost", () => {
    const [none, hard] = [save("빵"), save("물")];
    rateAll(none, "good");
    rateAll(hard, "good", "hard");
    database.exec("DELETE FROM review_events WHERE rating <> 'hard'");

    for (const id of [none, hard]) {
      expect(rate(id, "good")).toBe(10 * MINUTE);
      expect(rate(id, "good")).toBeGreaterThanOrEqual(DAY);
    }
  });

  it("changes only with a new rating, and then no other card changes", () => {
    const [first, second] = [save("빵"), save("물")];
    rate(first, "good");
    rate(second, "good");
    const before = { cards: rowsOf("review_cards"), ratings: rowsOf("review_events") };

    now += DAY;
    runShellMigrations(database);
    review = openReview();
    review.getQueue();
    review.getHomeDashboard();
    expect({ cards: rowsOf("review_cards"), ratings: rowsOf("review_events") }).toEqual(before);

    rate(first, "good");
    expect(rowsOf("review_cards")[1]).toEqual(before.cards[1]);
    expect(rowsOf("review_events").slice(0, 2)).toEqual(before.ratings);
    expect(rowsOf("review_events")).toHaveLength(3);
  });
});

describe("the times", () => {
  it.each([
    ["on time", 0],
    ["200 days late", 200 * DAY],
  ])("are the same as in ts-fsrs for every order of 5 ratings, %s", (_, late) => {
    const scheduler = fsrs();
    let orders: ReviewRating[][] = [[]];
    for (let length = 0; length < 5; length += 1) {
      orders = orders.flatMap((order) => RATINGS.map((rating) => [...order, rating]));
    }
    expect(orders).toHaveLength(4 ** 5);

    const differences: string[] = [];
    for (const [index, order] of orders.entries()) {
      now = START;
      const id = save(`word ${index}`);
      let expected: Card = createEmptyCard(new Date(START));
      for (const [place, rating] of order.entries()) {
        now = expected.due.getTime() + late;
        expected = scheduler.next(expected, new Date(now), GRADES[rating]).card;
        review.submitRating({ reviewCardId: id, rating });
        const card = repository.getReviewCard(id)!;
        if (
          card.dueAt !== expected.due.getTime() ||
          card.fsrsState !== State[expected.state] ||
          card.stability !== expected.stability ||
          card.difficulty !== expected.difficulty
        ) {
          differences.push(order.slice(0, place + 1).join(", "));
        }
      }
    }
    expect(differences).toEqual([]);
  });
});
