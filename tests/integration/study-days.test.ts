import { execFileSync } from "node:child_process";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { SqliteSettingsRepository } from "../../packages/data/src/sqlite/settings-repository.js";
import { DailyReviewService } from "../../packages/services/src/content/daily-review-service.js";

type Database = ReturnType<typeof createSqliteConnection>;

const SONA = path.resolve(import.meta.dirname, "../..");
const noon = (day: string) => new Date(`${day}T12:00:00`).getTime();
let database: Database;

beforeEach(() => {
  database = createSqliteConnection({ databasePath: ":memory:" });
});

afterEach(() => database.close());

/** The data of the version before: without the study days. */
function toVersionBefore() {
  runShellMigrations(database, { web: true });
  database.exec(`
    DROP TRIGGER study_day_of_rating;
    DROP TRIGGER study_day_of_session;
    DROP TABLE study_days;
    DROP TABLE last_ratings;
    DELETE FROM schema_migrations WHERE version IN (12, 24);
  `);
}

function addCards(...ids: string[]) {
  database.exec(`
    INSERT OR IGNORE INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('l', 'L', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
    INSERT OR IGNORE INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
      VALUES ('l:1', 'l', 1, '안녕하세요', 1, 'article', 1);
  `);
  for (const id of ids) {
    database
      .prepare(
        `INSERT INTO review_cards
           (id, canonical_form, surface, source_block_id, source_content_item_id, sentence_context_hash,
            fsrs_state, due_at, stability, difficulty, elapsed_days, scheduled_days, reps, lapses,
            activation_state, created_at, updated_at)
         VALUES (?, ?, ?, 'l:1', 'l', 'h', 'New', 5, 1, 5, 0, 0, 0, 0, 'active', 1, 1)`,
      )
      .run(id, id, id);
  }
}

const addRating = (card: string, at: number) =>
  database
    .prepare("INSERT INTO review_events VALUES (?, ?, 'good', 3, ?, 'New', 'Review', 1, 5, 1)")
    .run(`${card} ${at}`, card, at);

const addSession = (day: string, cards: number) =>
  database
    .prepare("INSERT INTO study_sessions VALUES (?, ?, ?, ?, ?, 1, 'review-session')")
    .run(`${day} ${cards}`, noon(day), noon(day), day, cards);

const days = () =>
  database.prepare("SELECT study_date FROM study_days ORDER BY study_date").pluck().all();

const studyDays = (day: string) =>
  new SqliteContentLibraryRepository(database).getStudyDays(noon(day));

describe("study days", () => {
  it("keeps the days of finished reviews and adds days that only have a rating", () => {
    toVersionBefore();
    addCards("a");
    addSession("2026-04-20", 5);
    addSession("2026-04-21", 0);
    addSession("2026-04-22", 2);
    addRating("a", noon("2026-04-22"));
    addRating("a", noon("2026-04-24"));
    const before = database.prepare("SELECT * FROM study_sessions").all();

    runShellMigrations(database, { web: true });
    runShellMigrations(database, { web: true });

    expect(days()).toEqual(["2026-04-20", "2026-04-22", "2026-04-24"]);
    expect(database.prepare("SELECT * FROM study_sessions").all()).toEqual(before);
  });

  it("counts the first rating, and one row for a day", () => {
    runShellMigrations(database);
    addCards("a", "b");
    const service = new DailyReviewService({
      repository: new SqliteContentLibraryRepository(database),
      settingsRepository: new SqliteSettingsRepository(database),
      now: () => noon("2026-04-24"),
    });

    service.submitRating({ reviewCardId: "a", rating: "good" });
    expect(days()).toEqual(["2026-04-24"]);
    expect(studyDays("2026-04-24")).toEqual({
      today: "2026-04-24",
      thisMonth: ["2026-04-24"],
      last: null,
      total: 1,
    });

    service.submitRating({
      reviewCardId: "b",
      rating: "good",
      sessionCompletion: { startedAt: noon("2026-04-24") - 60_000, cardsReviewed: 2 },
    });
    expect(days()).toEqual(["2026-04-24"]);
  });

  it("does not count a rating that was refused", () => {
    runShellMigrations(database);
    addCards("a");
    const service = new DailyReviewService({
      repository: new SqliteContentLibraryRepository(database),
      settingsRepository: new SqliteSettingsRepository(database),
      now: () => noon("2026-04-24"),
    });

    expect(() =>
      service.submitRating({ reviewCardId: "a", rating: "good", expectedDueAt: 99 }),
    ).toThrow("already reviewed");
    expect(days()).toEqual([]);
  });

  it("stays when the card is deleted, on Today too", () => {
    runShellMigrations(database);
    addCards("a");
    addRating("a", noon("2026-04-23"));
    addRating("a", noon("2026-04-24"));

    database.exec("DELETE FROM review_cards");

    expect(database.prepare("SELECT count(*) FROM review_events").pluck().get()).toBe(0);
    expect(days()).toEqual(["2026-04-23", "2026-04-24"]);
    expect(studyDays("2026-04-24").total).toBe(2);
  });

  it("shows the days of this month, the last day before today, and all of them as a number", () => {
    runShellMigrations(database);
    addCards("a");
    for (const day of ["2025-12-30", "2026-03-31", "2026-04-02", "2026-04-23", "2026-04-24"]) {
      addRating("a", noon(day));
    }

    expect(studyDays("2026-04-24")).toEqual({
      today: "2026-04-24",
      thisMonth: ["2026-04-02", "2026-04-23", "2026-04-24"],
      last: "2026-04-23",
      total: 5,
    });
    expect(studyDays("2026-05-01")).toEqual({ today: "2026-05-01", thisMonth: [], last: "2026-04-24", total: 5 });
  });

  it("uses the day of the server around midnight, also where the clock is not UTC", () => {
    // The time zone of a program is fixed when it starts.
    const program = `
      import Database from "better-sqlite3";
      import { readFileSync } from "node:fs";
      const database = new Database(":memory:");
      database.exec("CREATE TABLE review_events (reviewed_at INTEGER); CREATE TABLE study_sessions (study_date TEXT, cards_reviewed INTEGER)");
      database.exec(readFileSync("packages/data/src/sqlite/migrations/012_home_dashboard_v2.sql", "utf8"));
      const add = database.prepare("INSERT INTO review_events VALUES (?)");
      add.run(Date.UTC(2026, 3, 24, 16, 59, 59, 999));
      add.run(Date.UTC(2026, 3, 24, 17, 0, 0));
      console.log(JSON.stringify([
        database.prepare("SELECT study_date FROM study_days ORDER BY 1").pluck().all(),
        new Date(Date.UTC(2026, 3, 24, 17)).getDate(),
      ]));`;
    const answer = execFileSync(process.execPath, ["--input-type=module", "-e", program], {
      cwd: SONA,
      env: { ...process.env, TZ: "Asia/Jakarta" },
      encoding: "utf8",
    });

    expect(JSON.parse(answer)).toEqual([["2026-04-24", "2026-04-25"], 25]);
  });
});
