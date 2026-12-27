import { readFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";

const MIGRATION = readFileSync(
  path.resolve(import.meta.dirname, "../../packages/data/src/sqlite/migrations/013_sync_reading_audio_v4.sql"),
  "utf8",
);
let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;

beforeEach(() => {
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  repository = new SqliteContentLibraryRepository(database);
});
afterEach(() => database.close());

/** A lesson with this many sentences. The first number is not always 1 in the real data. */
function addLesson(id: string, sentences: number, first = 0) {
  database
    .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, ?, 'x', 'x', 'x', 'x', 1)")
    .run(id, `Lesson ${id}`, id);
  for (let number = 1; number <= sentences; number += 1) {
    database
      .prepare(
        `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
         VALUES (?, ?, ?, ?, 1, 'article', 1)`,
      )
      .run(`${id}:${number}`, id, first + number - 1, `문장 ${number}`);
  }
}

let time = 1000;
/** The statement of the version before. It does not know the new column. */
function goTo(id: string, sentence: number, currentTimeMs = 0) {
  time += 1;
  database
    .prepare(
      `INSERT INTO reading_progress
         (content_item_id, active_block_id, playback_state, playback_rate, current_time_ms, highlighted_token_index, updated_at)
       VALUES (?, ?, 'paused', 1.25, ?, 2, ?)
       ON CONFLICT(content_item_id) DO UPDATE SET
         active_block_id = excluded.active_block_id,
         playback_state = excluded.playback_state,
         playback_rate = excluded.playback_rate,
         current_time_ms = excluded.current_time_ms,
         highlighted_token_index = excluded.highlighted_token_index,
         updated_at = excluded.updated_at`,
    )
    .run(id, `${id}:${sentence}`, currentTimeMs, time);
}

const isFinished = (id: string) =>
  database.prepare("SELECT is_finished FROM reading_progress WHERE content_item_id = ?").pluck().get(id) === 1;
const opensAt = (id: string) => repository.getReadingSession(id)!.progress;

describe("a finished lesson", () => {
  it("is finished at its last sentence, and then opens at the first one", () => {
    addLesson("a", 3);
    goTo("a", 2, 900);
    expect(isFinished("a")).toBe(false);
    expect(opensAt("a")).toMatchObject({ activeBlockId: "a:2", currentTimeMs: 900 });

    goTo("a", 3, 900);
    expect(isFinished("a")).toBe(true);
    expect(opensAt("a")).toEqual({
      activeBlockId: "a:1",
      playbackState: "idle",
      playbackRate: 1.25,
      currentTimeMs: 0,
      highlightedTokenIndex: null,
    });
  });

  it("stays finished with sentence 1, and ends with any other sentence", () => {
    addLesson("a", 3);
    goTo("a", 3);
    goTo("a", 1, 500);
    expect(isFinished("a")).toBe(true);
    goTo("a", 2);
    expect(isFinished("a")).toBe(false);
    goTo("a", 1);
    expect(isFinished("a")).toBe(false);
  });

  it("can have only one sentence, and can be finished at its first save", () => {
    addLesson("one", 1, 7);
    goTo("one", 1);
    expect(isFinished("one")).toBe(true);

    addLesson("a", 3, 7);
    goTo("a", 3);
    expect(isFinished("a")).toBe(true);
  });

  it("is saved the same way by the app itself", () => {
    addLesson("a", 2);
    const place = { contentItemId: "a", playbackState: "idle" as const, playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null };
    repository.saveReadingProgress({ ...place, activeBlockId: "a:2" });
    expect(isFinished("a")).toBe(true);
    repository.saveReadingProgress({ ...place, activeBlockId: "a:1" });
    expect(isFinished("a")).toBe(true);
  });
});

describe("a deleted place", () => {
  const edit = (id: string, sentences: number[]) =>
    repository.updateContent({
      contentItemId: id,
      blockOps: sentences.map((sentence) => ({ op: "delete" as const, blockId: `${id}:${sentence}` })),
    });

  it("goes to the next sentence that is left", () => {
    addLesson("a", 5);
    goTo("a", 2, 900);
    const { updated_at } = database.prepare("SELECT updated_at FROM reading_progress").get() as { updated_at: number };

    expect(edit("a", [2, 3])).toMatchObject({ ok: true });
    expect(opensAt("a")).toMatchObject({ activeBlockId: "a:4", currentTimeMs: 0, highlightedTokenIndex: null });
    expect(database.prepare("SELECT updated_at FROM reading_progress").get()).toEqual({ updated_at });
  });

  it("goes to the last one when there is none after it, and this does not finish the lesson", () => {
    addLesson("a", 5);
    goTo("a", 4);
    edit("a", [5, 4]);
    expect(opensAt("a").activeBlockId).toBe("a:3");
    expect(isFinished("a")).toBe(false);
  });

  it("does not change another lesson, or a place that is still there", () => {
    addLesson("a", 5);
    addLesson("b", 5);
    goTo("a", 3, 900);
    goTo("b", 3, 900);
    edit("a", [1, 5]);
    expect(opensAt("a")).toMatchObject({ activeBlockId: "a:3", currentTimeMs: 900 });
    edit("a", [3]);
    expect(opensAt("b")).toMatchObject({ activeBlockId: "b:3", currentTimeMs: 900 });
  });

  it("keeps a finished lesson finished", () => {
    addLesson("a", 3);
    goTo("a", 3);
    edit("a", [3]);
    expect(isFinished("a")).toBe(true);
    expect(opensAt("a").activeBlockId).toBe("a:1");
  });

  it("goes away with its lesson", () => {
    addLesson("a", 3);
    goTo("a", 2);
    expect(repository.deleteContent("a")).toMatchObject({ deletedId: "a" });
    expect(database.prepare("SELECT COUNT(*) FROM reading_progress").pluck().get()).toBe(0);
  });
});

describe("the update", () => {
  it("finishes the lessons that are at their last sentence, and changes nothing else", () => {
    database.exec(`
      DROP TRIGGER finished_after_first_place;
      DROP TRIGGER finished_after_place;
      DROP TRIGGER place_of_deleted_sentence;
      ALTER TABLE reading_progress DROP COLUMN is_finished;
    `);
    for (const [id, place] of [["a", 3], ["b", 2], ["c", 1]] as const) {
      addLesson(id, 3);
      goTo(id, place, 700);
    }
    addLesson("never", 3);
    const read = () => database.prepare("SELECT * FROM reading_progress ORDER BY content_item_id").all() as object[];
    const before = read();

    database.exec(MIGRATION);
    expect(["a", "b", "c"].map(isFinished)).toEqual([true, false, false]);
    expect(read()).toEqual(before.map((row, index) => ({ ...row, is_finished: index === 0 ? 1 : 0 })));
  });
});
