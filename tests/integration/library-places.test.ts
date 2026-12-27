import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { applyContentLibraryQuery, type LibrarySortOption } from "../../apps/renderer/lib/content-library-filters.js";
import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { GeneratedContentService } from "../../packages/services/src/content/generated-content-service.js";

let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;

beforeEach(() => {
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  repository = new SqliteContentLibraryRepository(database);
});
afterEach(() => database.close());

/** The numbers of the sentences have holes, as in the real data. */
function addLesson(id: string, sentences: number, createdAt = 1) {
  database
    .prepare("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES (?, ?, 'article', 1, ?, 'x', 'x', 'x', 'x', ?)")
    .run(id, `Lesson ${id}`, id, createdAt);
  for (let number = 1; number <= sentences; number += 1) {
    database
      .prepare(
        `INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
         VALUES (?, ?, ?, ?, 1, 'article', 1)`,
      )
      .run(`${id}:${number}`, id, number * 3, `문장 ${number}`);
  }
}

const goTo = (id: string, sentence: number) =>
  repository.saveReadingProgress({
    contentItemId: id,
    activeBlockId: `${id}:${sentence}`,
    playbackState: "idle",
    playbackRate: 1,
    currentTimeMs: 0,
    highlightedTokenIndex: null,
  });
const readAt = (id: string, time: number) =>
  database.prepare("UPDATE reading_progress SET updated_at = ? WHERE content_item_id = ?").run(time, id);

const placeOf = (id: string) => repository.listLibraryItems().find((lesson) => lesson.id === id)!.place;
/** The number of the sentence where the lesson really opens. */
function opensAt(id: string) {
  const { blocks, progress } = repository.getReadingSession(id)!;
  return blocks.findIndex((block) => block.id === progress.activeBlockId) + 1;
}
const inOrder = (sort: LibrarySortOption) =>
  applyContentLibraryQuery({ items: repository.listLibraryItems(), filter: "all", search: "", sort }).map(({ id }) => id);

describe("the place in the Library", () => {
  it("is the one where the lesson opens", () => {
    for (const [id, sentence] of [["a", 1], ["b", 2], ["c", 4]] as const) {
      addLesson(id, 5);
      goTo(id, sentence);
      expect(placeOf(id)).toMatchObject({ sentenceNumber: sentence, isFinished: false });
      expect(opensAt(id)).toBe(sentence);
    }
  });

  it("is not there for a lesson that was never opened", () => {
    addLesson("a", 3);
    expect(placeOf("a")).toBeNull();
    expect(repository.listLibraryItems()[0]).toMatchObject({ title: "Lesson a", blockCount: 3 });
  });

  it("says finished, also after a look at sentence 1", () => {
    addLesson("a", 3);
    goTo("a", 3);
    expect(placeOf("a")).toMatchObject({ isFinished: true });
    goTo("a", 1);
    expect(placeOf("a")).toMatchObject({ isFinished: true });
    goTo("a", 2);
    expect(placeOf("a")).toMatchObject({ isFinished: false, sentenceNumber: 2 });
  });

  it("counts only the sentences that are left", () => {
    addLesson("a", 5);
    goTo("a", 4);
    repository.updateContent({ contentItemId: "a", blockOps: [{ op: "delete", blockId: "a:2" }] });
    expect(placeOf("a")).toMatchObject({ sentenceNumber: 3 });
    expect(opensAt("a")).toBe(3);
    // The place itself is deleted.
    repository.updateContent({ contentItemId: "a", blockOps: [{ op: "delete", blockId: "a:4" }] });
    expect(placeOf("a")).toMatchObject({ sentenceNumber: 3 });
    expect(opensAt("a")).toBe(3);
  });

  it("is sentence 1 when the place is empty, as in very old data", () => {
    addLesson("a", 3);
    goTo("a", 2);
    database.prepare("UPDATE reading_progress SET active_block_id = NULL").run();
    expect(placeOf("a")).toMatchObject({ sentenceNumber: 1, isFinished: false });
  });
});

describe("the order of the lessons", () => {
  it("Last read: the read ones, the last one first, then the new ones, newest first", () => {
    for (const [id, createdAt] of [["old-new", 1], ["read-1", 2], ["read-2", 3], ["done", 4], ["new", 5]] as const) {
      addLesson(id, 3, createdAt);
    }
    goTo("read-1", 2);
    goTo("read-2", 2);
    goTo("done", 3);
    readAt("read-1", 9_000);
    readAt("done", 8_000);
    readAt("read-2", 7_000);

    expect(inOrder("last-read")).toEqual(["read-1", "done", "read-2", "new", "old-new"]);
    expect(inOrder("newest")).toEqual(["new", "done", "read-2", "read-1", "old-new"]);
    expect(inOrder("oldest")).toEqual(["old-new", "read-1", "read-2", "done", "new"]);

    // The lesson on Today is the first one that is not finished.
    expect(repository.getLessonToContinue()!.contentItemId).toBe("read-1");
  });
});

describe("the title of generated sentences", () => {
  const service = () =>
    new GeneratedContentService(
      {
        generateSentences: async () => ({ sentences: ["커피 주세요."] }),
        validateDifficulty: async () => ({ validatedDifficulty: 1, validationOutcome: "accepted", explanation: "" }),
      },
      { now: () => 1 },
    );

  it.each([
    ["  At the café ", "At the café"],
    ["   ", "Ordering coffee"],
    [undefined, "Ordering coffee"],
  ])("%j gives %j", async (title, expected) => {
    const draft = await service().createFromTopic({
      topic: "ordering coffee",
      sentenceCount: 5,
      difficulty: 1,
      ...(title === undefined ? {} : { title }),
    });
    expect(draft.item.title).toBe(expected);
    expect(draft.item.provenanceDetail).toContain("Topic: ordering coffee");
  });
});
