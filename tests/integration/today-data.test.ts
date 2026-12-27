import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";
import { KnownWordService } from "../../packages/services/src/content/known-word-service.js";

const NOW = Date.UTC(2026, 11, 25, 12);
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;
let settings: SqliteSettingsRepository;
let service: DailyReviewService;

beforeEach(() => {
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  repository = new SqliteContentLibraryRepository(database);
  settings = new SqliteSettingsRepository(database);
  service = new DailyReviewService({ repository, settingsRepository: settings, now: () => NOW });
});

afterEach(() => database.close());

/** A lesson with this many sentences. Its number is also the time it was made. */
function addLesson(id: number, sentences: number) {
  database
    .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, 'x', 'x', 'x', 'x', 'x', ?)")
    .run(`l${id}`, `Lesson ${id}`, id);
  for (let number = 1; number <= sentences; number += 1) {
    database
      .prepare(
        `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
         VALUES (?, ?, ?, ?, 1, 'article', 1)`,
      )
      // Saved lessons can start at 0 or 1, and an edit can leave a hole.
      .run(`l${id}:${number}`, `l${id}`, number * 10, `문장 ${number}`);
  }
}

function readTo(id: number, sentence: number | null, at: number) {
  database
    .prepare(
      `INSERT INTO reading_progress
         (content_item_id, active_block_id, playback_state, playback_rate, current_time_ms, highlighted_token_index, updated_at)
       VALUES (?, ?, 'paused', 1, 0, NULL, ?)
       ON CONFLICT DO UPDATE SET active_block_id = excluded.active_block_id, updated_at = excluded.updated_at`,
    )
    .run(`l${id}`, sentence === null ? null : `l${id}:${sentence}`, at);
}

function addCard(id: string, dueAt = 5, createdAt = 1) {
  database
    .prepare(
      `INSERT INTO review_cards
         (id, canonical_form, surface, source_block_id, source_content_item_id, sentence_context_hash,
          fsrs_state, due_at, stability, difficulty, elapsed_days, scheduled_days, reps, lapses,
          activation_state, created_at, updated_at)
       VALUES (?, ?, ?, 'l1:1', 'l1', 'h', 'New', ?, 1, 5, 0, 0, 0, 0, 'active', ?, 1)`,
    )
    .run(id, id, id, dueAt, createdAt);
}

const lesson = () => {
  const found = service.getHomeDashboard().lesson;
  return (
    found &&
    `${found.title}: ${found.sentence} (${found.sentenceNumber} of ${found.sentenceCount})${found.isFinished ? ", finished" : ""}`
  );
};

describe("the first card of Today", () => {
  it("is the first card of Review, also when many cards have the same time", () => {
    addLesson(1, 2);
    expect(service.getHomeDashboard()).toMatchObject({ dueCount: 0, firstCard: null });

    for (const id of ["d", "b", "c", "a"]) {
      addCard(id);
    }
    addCard("older", 5, 0);
    addCard("later", NOW + 1);

    const today = service.getHomeDashboard();
    const review = service.getQueue();
    expect(review.cards.map(({ front }) => front.id)).toEqual(["older", "a", "b", "c", "d"]);
    expect(today.firstCard).toEqual(review.cards[0]);
    expect(today.firstCard?.back.lessonTitle).toBe("Lesson 1");
    expect([today.dueCount, today.roundSize]).toEqual([review.dueCount, review.roundSize]);

    service.submitRating({ reviewCardId: "older", rating: "good" });
    expect(service.getHomeDashboard().firstCard?.front.id).toBe("a");
  });

  it("follows the setting, and an old daily goal does not matter", () => {
    database
      .prepare("INSERT INTO settings (key, value_json, updated_at) VALUES ('study.dailyGoal', '{\"target\":20}', 1)")
      .run();
    expect(service.getHomeDashboard().roundSize).toBe(5);

    settings.setRoundSize(3);
    expect(service.getHomeDashboard().roundSize).toBe(3);
    expect(service.getQueue().roundSize).toBe(3);
  });
});

describe("the lesson of Today", () => {
  it("is empty without a lesson, or when no lesson has a sentence", () => {
    expect(lesson()).toBeNull();
    addLesson(1, 0);
    expect(lesson()).toBeNull();
  });

  it("is the newest one when none was opened", () => {
    addLesson(2, 3);
    addLesson(1, 3);
    expect(lesson()).toBe("Lesson 2: 문장 1 (1 of 3)");
  });

  it("is the one that was open last, at its sentence", () => {
    addLesson(1, 3);
    addLesson(2, 3);
    addLesson(3, 3);
    readTo(1, 2, 200);
    readTo(2, 1, 100);
    expect(lesson()).toBe("Lesson 1: 문장 2 (2 of 3)");
  });

  it("starts at the first sentence when the place is not known", () => {
    addLesson(1, 3);
    readTo(1, null, 200);
    expect(lesson()).toBe("Lesson 1: 문장 1 (1 of 3)");
  });

  it("does not offer a finished lesson after a look inside, only after sentence 2", () => {
    addLesson(1, 3);
    addLesson(2, 3);
    readTo(1, 3, 100);
    readTo(2, 2, 50);
    readTo(1, 1, 200);
    expect(lesson()).toBe("Lesson 2: 문장 2 (2 of 3)");
    readTo(1, 2, 300);
    expect(lesson()).toBe("Lesson 1: 문장 2 (2 of 3)");
  });

  it("passes a finished lesson, as long as there is another one", () => {
    addLesson(1, 3);
    addLesson(2, 3);
    addLesson(3, 3);
    readTo(1, 3, 300);
    readTo(2, 2, 200);
    expect(lesson()).toBe("Lesson 2: 문장 2 (2 of 3)");

    readTo(2, 3, 400);
    expect(lesson()).toBe("Lesson 3: 문장 1 (1 of 3)");

    readTo(3, 3, 350);
    expect(lesson()).toBe("Lesson 2: 문장 1 (1 of 3), finished");
  });
});

describe("Undo of a known word", () => {
  it("gives the card back to Review, also with many active cards", () => {
    addLesson(1, 1);
    for (let card = 0; card < 25; card += 1) {
      addCard(`card ${card}`);
    }
    const knownWords = new KnownWordService({ repository, now: () => NOW } as ConstructorParameters<typeof KnownWordService>[0]);
    const word = { canonicalForm: "card 3", reviewCardId: "card 3" };

    knownWords.markKnownWord({ ...word, surface: "card 3", source: "manual" });
    expect(service.getQueue().dueCount).toBe(24);

    knownWords.clearKnownWord(word);
    expect(service.getQueue().dueCount).toBe(25);
  });
});
