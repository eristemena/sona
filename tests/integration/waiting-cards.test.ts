import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";
import { KnownWordService } from "../../packages/services/src/content/known-word-service.js";
import { ReviewCardService } from "../../packages/services/src/content/review-card-service.js";

const DAY = 24 * 60 * 60 * 1000;
const START = Date.UTC(2026, 11, 25, 12);
let now: number;
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;
let review: DailyReviewService;
let deck: ReviewCardService;
let knownWords: KnownWordService;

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
  review = new DailyReviewService({
    repository,
    settingsRepository: new SqliteSettingsRepository(database),
    now: () => now,
  });
  deck = new ReviewCardService({ repository, now: () => now });
  knownWords = new KnownWordService({ repository, now: () => now });
});

afterEach(() => database.close());

/** Saves words one minute apart: "word 1", "word 2", ... */
function save(from: number, to: number) {
  const results = [];
  for (let number = from; number <= to; number += 1) {
    now += 60_000;
    results.push(
      deck.addToDeck({ blockId: "b1", token: `word ${number}`, canonicalForm: `word ${number}`, sentenceContext: "문장" }),
    );
  }
  return results;
}

const card = (number: number) => repository.findReviewCardByCanonical(`word ${number}`)!;
const stateOf = (number: number) => card(number).activationState;
const count = (state: string) =>
  database.prepare("SELECT COUNT(*) FROM review_cards WHERE activation_state = ?").pluck().get(state);

/** Reviews a word for the first time, one minute later. */
function rate(number: number, rating: "good" | "easy" = "good") {
  now += 60_000;
  review.submitRating({ reviewCardId: card(number).id, rating });
}

describe("a card that waits", () => {
  it("starts when Review opens after a new card is reviewed, the oldest first", () => {
    expect(save(1, 53).map((result) => result.disposition).slice(49)).toEqual([
      "created",
      "deferred",
      "deferred",
      "deferred",
    ]);
    review.getQueue();
    expect(count("deferred")).toBe(3);

    rate(7);
    review.getQueue();
    expect([51, 52, 53].map(stateOf)).toEqual(["active", "deferred", "deferred"]);

    rate(8);
    rate(9);
    review.getHomeDashboard();
    expect([52, 53].map(stateOf)).toEqual(["active", "active"]);
  });

  it("starts when a new card becomes known, and a known card does not start by itself", () => {
    save(1, 51);
    knownWords.markKnownWord({ canonicalForm: "word 3", surface: "word 3", source: "manual" });
    review.getQueue();
    review.getQueue();

    expect([3, 51].map(stateOf)).toEqual(["known", "active"]);
  });

  it("is due when it starts, after the cards that are due already", () => {
    save(1, 52);
    now += DAY;
    rate(1, "easy");
    rate(2, "easy");
    now += 60_000;
    const { cards, dueCount } = review.getQueue();

    expect(dueCount).toBe(50);
    expect(cards[0]?.front.surface).toBe("word 3");
    expect(cards.slice(-2).map(({ front }) => [front.surface, front.dueAt])).toEqual([
      ["word 51", now],
      ["word 52", now],
    ]);
  });

  it("starts before a word that is saved later", () => {
    save(1, 51);
    rate(1);

    expect(save(52, 52)[0]?.disposition).toBe("deferred");
    expect(stateOf(51)).toBe("active");
  });

  it("stays one card when its word is saved again", () => {
    save(1, 51);

    expect(save(51, 51)[0]).toEqual({
      disposition: "deferred",
      reviewCardId: card(51).id,
      message: "Saved. Its card comes later.",
    });
    expect(database.prepare("SELECT COUNT(*) FROM review_cards").pluck().get()).toBe(51);
  });
});

describe("the limit", () => {
  it("counts only cards without a review", () => {
    save(1, 50);
    for (let number = 1; number <= 50; number += 1) {
      rate(number, "easy");
    }

    expect(new Set(save(51, 100).map((result) => result.disposition))).toEqual(new Set(["created"]));
    expect(save(101, 101)[0]?.disposition).toBe("deferred");
  });
});

describe("Undo of a known word in a lesson", () => {
  const markKnown = (number: number) =>
    knownWords.markKnownWord({ canonicalForm: `word ${number}`, surface: `word ${number}`, source: "manual" });
  const undo = (number: number) => knownWords.clearKnownWord({ canonicalForm: `word ${number}` }).activationState;

  it("gives the card back to Review with 25 cards in the deck", () => {
    save(1, 25);
    markKnown(3);

    expect(undo(3)).toBe("active");
  });

  it("always gives back a card with a review, and keeps its time", () => {
    save(1, 1);
    rate(1, "easy");
    const { dueAt } = card(1);
    markKnown(1);
    save(2, 51);

    expect(undo(1)).toBe("active");
    expect(card(1).dueAt).toBe(dueAt);
  });

  it("lets a card without a review wait when the limit is full", () => {
    save(1, 51);
    markKnown(3);
    review.getQueue();

    expect(undo(3)).toBe("deferred");
    rate(4);
    review.getQueue();
    expect(stateOf(3)).toBe("active");
  });
});
