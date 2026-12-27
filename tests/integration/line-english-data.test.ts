import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { createEnglish, englishOf, linesOf, type English } from "../setup/line-english.js";
import { createTestServer } from "../setup/web-server.js";

const LINES = ["비가 와요.", "우산이 없어요.", "집에 가요."];
let english: English;
let lesson: ReturnType<English["lesson"]>;
beforeEach(async () => {
  english = createEnglish();
  lesson = english.lesson(LINES);
  await english.ensure(lesson.blockIds[0]!);
});
afterEach(() => english.database.close());

const update = (change: Record<string, unknown>) =>
  english.contentActions.updateContent({ contentItemId: lesson.id, blockOps: [], ...change } as never);
const edit = (blockId: string, korean: string) => update({ blockOps: [{ op: "edit", blockId, korean }] });
const rows = () => english.database.prepare("SELECT count(*) FROM line_english").pluck().get();
const [first, second, third] = LINES.map(englishOf);

describe("an edited lesson", () => {
  it("does not show old English for new Korean, and shows it again when the edit is taken back", async () => {
    await edit(lesson.blockIds[1]!, "우산이 많아요.");
    expect(english.shown(lesson.id)).toEqual([first, null, third]);
    await edit(lesson.blockIds[1]!, LINES[1]!);
    expect(english.shown(lesson.id)).toEqual([first, second, third]);
    expect(english.requests).toHaveLength(1);
  });

  it("makes only the changed and the new line", async () => {
    await update({
      blockOps: [
        { op: "edit", blockId: lesson.blockIds[1], korean: "우산이 많아요." },
        { op: "add", insertAfterOrdinal: 0, korean: "아침이에요." },
      ],
    });
    expect(english.shown(lesson.id)).toEqual([null, first, null, third]);
    await english.ensure(lesson.blockIds[1]!);
    expect(english.requests[1]!.lines.map(({ korean }) => korean)).toEqual(["아침이에요.", "우산이 많아요."]);
    expect(english.shown(lesson.id)).toEqual([englishOf("아침이에요."), first, englishOf("우산이 많아요."), third]);
  });

  it("keeps the English with another title or level", async () => {
    await update({ title: "Another name", difficulty: 2 });
    expect(english.shown(lesson.id)).toEqual([first, second, third]);
  });

  it("loses the English with its line and with its lesson", async () => {
    await update({ blockOps: [{ op: "delete", blockId: lesson.blockIds[0] }] });
    expect(rows()).toBe(2);
    await english.contentActions.deleteContent(lesson.id);
    expect(rows()).toBe(0);
  });
});

describe("Clear in Settings", () => {
  it("also clears the English, and leaves cards and lessons", async () => {
    english.readingSessionService.addToDeck({
      blockId: lesson.blockIds[0]!, token: "비가", canonicalForm: "비", sentenceContext: LINES[0]!, sentenceTranslation: "It rains.",
    });
    const cards = () => english.database.prepare("SELECT * FROM review_cards").all();
    const before = cards();
    expect(english.contentRepository.clearAnnotationCache()).toBe(3);
    expect(english.shown(lesson.id)).toEqual([null, null, null]);
    expect(cards()).toEqual(before);
    await english.ensure(lesson.blockIds[0]!);
    expect(english.requests).toHaveLength(2);
    expect(cards()).toEqual(before);
  });
});

describe("the update of old data", () => {
  let directory: string;
  beforeEach(() => void (directory = mkdtempSync(path.join(tmpdir(), "sona-line-english-"))));
  afterEach(() => rmSync(directory, { recursive: true, force: true }));

  it("adds one empty table and changes no other row", () => {
    const database = createSqliteConnection({ databasePath: path.join(directory, "sona.db") });
    runShellMigrations(database, { web: true });
    database.exec(`
      DROP TABLE line_english;
      DELETE FROM schema_migrations WHERE version = 15;
      INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('l1', 'Lesson', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
      INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
        VALUES ('b1', 'l1', 1, '비가 와요.', 1, 'article', 1);
    `);
    const tables = database.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name != 'schema_migrations'").pluck();
    const read = (names: unknown[]) => names.map((name) => [name, database.prepare(`SELECT * FROM "${name}"`).all()]);
    const names = tables.all();
    const before = read(names);

    runShellMigrations(database, { web: true });
    expect(tables.all()).toEqual(expect.arrayContaining([...names, "line_english"]));
    expect(tables.all()).toHaveLength(names.length + 1);
    expect(read(names)).toEqual(before);
    expect(database.prepare("SELECT * FROM line_english").all()).toEqual([]);
    database.close();
  });
});

describe("the call on the server", () => {
  it("gives the lines, and the reason when there is no key", async () => {
    const server = await createTestServer();
    try {
      const { result } = (await server.post("content/createArticleFromPaste", { text: linesOf(2).join(" "), difficulty: 1 })).json();
      const blockId = result.blocks[0].id;
      const answer = await server.post("reading/ensureLineText", { blockId, language: "en" });
      expect(answer.statusCode).toBe(424);
      expect(answer.json().error.message).toBe("Sona has no key for Claude yet.");
      expect((await server.post("reading/ensureLineText", { blockId: "nothing", language: "en" })).statusCode).toBe(404);
      expect((await server.post("reading/ensureLineText", { blockId: 5, language: "en" })).statusCode).toBe(400);
    } finally {
      await server.close();
    }
  });
});
