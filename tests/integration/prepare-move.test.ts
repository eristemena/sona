import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";

import { compareData, filesWithKey, prepareMove, reportOf } from "../../scripts/prepare-move.js";

const OPENROUTER = "sk-or-v1-0123456789abcdef0123456789abcdef";
const OPENAI = "sk-proj-ZYXWVUTSRQPONMLKJIHGFEDCBA98765";

let root: string;
let main: string;
let older: string;

interface Lesson {
  id: string;
  sentences: Array<{ korean: string; clip?: string }>;
}

/** A desktop database with lessons, clips, cards and both API keys. */
function desktop(directory: string, lessons: Lesson[], cards: Array<[word: string, block: string]>) {
  mkdirSync(path.join(directory, "audio-cache"), { recursive: true });
  const database = new Database(path.join(directory, "sona.db"));
  database.pragma("foreign_keys = ON");
  runShellMigrations(database);

  for (const { id, sentences } of lessons) {
    database
      .prepare("INSERT INTO content_library_items VALUES (?, ?, 'article', 1, 'x', 'x', 'x', 'x', 'x', 1)")
      .run(id, `Lesson ${id}`);
    database
      .prepare(
        "INSERT INTO content_source_records (content_item_id, origin_mode, url, display_source, captured_at) VALUES (?, 'article-scrape', 'https://example.com', 'x', 1)",
      )
      .run(id);
    sentences.forEach(({ korean, clip }, index) => {
      const block = `${id}:${index + 1}`;
      database
        .prepare(
          "INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at) VALUES (?, ?, ?, ?, 1, 'article', 1)",
        )
        .run(block, id, index + 1, korean);
      if (clip) {
        const file = path.join(directory, "audio-cache", `${clip}.mp3`);
        writeFileSync(file, `sound of ${block}`);
        database
          .prepare(
            `INSERT INTO block_audio_assets
               (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, failure_reason, last_accessed_at)
             VALUES (?, ?, 'openai', 'm', 'v', 'h', ?, 'verbose_json', 'ready', ?, 1)`,
          )
          .run(`clip ${block}`, block, file, `Incorrect API key: ${OPENAI}`);
      }
    });
  }
  for (const [word, block] of cards) {
    database
      .prepare(
        `INSERT INTO review_cards
           (id, canonical_form, surface, source_block_id, source_content_item_id, sentence_context_hash,
            fsrs_state, due_at, stability, difficulty, elapsed_days, scheduled_days, reps, lapses,
            activation_state, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'h', 'Review', 5, 1.25, 6.5, 0, 1, 3, 0, 'active', 1, 1)`,
      )
      .run(`${path.basename(directory)} ${word}`, word, word, block, block.split(":")[0]);
    database
      .prepare("INSERT INTO review_events VALUES (?, ?, 'good', 3, 1, 'New', 'Review', 1, 5, 1)")
      .run(`${path.basename(directory)} rating ${word}`, `${path.basename(directory)} ${word}`);
  }
  for (const [key, value] of [
    ["integrations.openRouterApiKey", { apiKey: OPENROUTER }],
    ["integrations.openaiApiKey", { apiKey: OPENAI }],
    ["study.dailyGoal", { value: 7 }],
  ] as const) {
    database
      .prepare("INSERT OR REPLACE INTO settings VALUES (?, ?, 'x')")
      .run(key, JSON.stringify(value));
  }
  database.close();
}

const fingerprint = (directory: string) =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .sort()
    .map((file) => `${file} ${createHash("sha256").update(readFileSync(file)).digest("hex")}`);

const move = (name = "1") =>
  prepareMove({
    main,
    older,
    finalCopy: path.join(root, `final-${name}`),
    work: path.join(root, `work-${name}`),
  });

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "sona-move-"));
  main = path.join(root, "main");
  older = path.join(root, "older");
  desktop(
    main,
    [{ id: "a", sentences: [{ korean: "안녕하세요", clip: "same-name" }, { korean: "연필이 책상 위에 있어요." }] }],
    [["안녕하세요", "a:1"]],
  );
  desktop(
    older,
    [
      { id: "b", sentences: [{ korean: "안녕하세요" }, { korean: " 연필이 책상 위에 있어요. " }] },
      { id: "c", sentences: [{ korean: "토끼가 숲에서 뛰어요.", clip: "same-name" }, { korean: "네." }] },
      { id: "d", sentences: [{ korean: "이 수업은 필요 없어요." }] },
    ],
    [
      ["안녕하세요", "b:1"],
      ["연필이", "b:2"],
      ["토끼", "c:1"],
    ],
  );
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("preparing the desktop data for a server", { timeout: 30_000 }, () => {
  it("moves everything, and adds only the missing cards with what they need", () => {
    const before = [...fingerprint(main), ...fingerprint(older)];
    const { problems, tables, plan, data } = move();
    const database = new Database(path.join(data, "sona.db"));
    const column = (sql: string) => database.prepare(sql).pluck().all();

    expect(problems).toEqual([]);
    expect(column("SELECT id FROM content_library_items ORDER BY id")).toEqual(["a", "c"]);
    expect(column("SELECT canonical_form FROM review_cards ORDER BY rowid")).toEqual([
      "안녕하세요",
      "연필이",
      "토끼",
    ]);
    expect(column("SELECT stability FROM review_cards")).toEqual([1.25, 1.25, 1.25]);
    expect(column("SELECT count(*) FROM review_events")).toEqual([3]);
    // The same sentence is in the main data, so its lesson does not come twice.
    expect(column("SELECT source_block_id FROM review_cards WHERE surface = '연필이'")).toEqual([
      "a:2",
    ]);
    expect(plan.cards.map(({ reused }) => reused)).toEqual([true, false]);
    expect(tables.find(({ table }) => table === "content_blocks")).toMatchObject({
      source: 2,
      added: 2,
      after: 4,
    });
    database.close();

    expect([...fingerprint(main), ...fingerprint(older)]).toEqual(before);
  });

  it("keeps two different clips that have the same name", () => {
    const { data } = move();
    const database = new Database(path.join(data, "sona.db"));
    const sound = (block: string) =>
      readFileSync(
        path.join(
          data,
          "audio",
          database
            .prepare("SELECT audio_file_path FROM block_audio_assets WHERE block_id = ?")
            .pluck()
            .get(block) as string,
        ),
        "utf8",
      );

    expect(sound("a:1")).toBe("sound of a:1");
    expect(sound("c:1")).toBe("sound of c:1");
    database.close();
  });

  it("leaves no key in the prepared data and never shows one", () => {
    const result = move();
    const work = path.join(root, "work-1");
    const keys = { openRouter: OPENROUTER, openAi: OPENAI };

    expect(filesWithKey(result.data, keys)).toEqual([]);
    expect(filesWithKey(work, keys)).toEqual([path.join(work, "keys.env")]);
    expect(statSync(path.join(work, "keys.env")).mode & 0o777).toBe(0o600);
    expect(reportOf(result)).not.toMatch(/0123456789|ZYXWVUTS/);
    // The search itself works: the exact copy still has them.
    expect(filesWithKey(path.join(root, "final-1"), keys).map((file) => path.basename(file))).toEqual(
      ["sona.db", "sona.db"],
    );
  });

  it("refuses while a program has the data open, and works after it is closed", () => {
    const open = new Database(path.join(main, "sona.db"));
    open.prepare("SELECT 1 FROM settings").all();

    expect(() => move()).toThrow(/Close the Sona desktop app/);
    expect(existsSync(path.join(root, "final-1"))).toBe(false);
    open.close();
    expect(move().problems).toEqual([]);
  });

  it("takes the last reviews along when they are still in the write-ahead file", () => {
    const open = new Database(path.join(main, "sona.db"));
    open.pragma("journal_mode = WAL");
    open.prepare("UPDATE review_cards SET reps = 99").run();
    const kept = ["sona.db", "sona.db-wal"].map(
      (name) => [name, readFileSync(path.join(main, name))] as const,
    );
    open.close();
    // As after a crash: the last change is only in the second file.
    for (const [name, content] of kept) {
      writeFileSync(path.join(main, name), content);
    }

    const { problems, data } = move();
    const database = new Database(path.join(data, "sona.db"));
    expect(problems).toEqual([]);
    expect(
      database.prepare("SELECT reps FROM review_cards WHERE surface = '안녕하세요'").pluck().get(),
    ).toBe(99);
    database.close();
  });

  it("stops when a clip of a lesson is missing", () => {
    rmSync(path.join(main, "audio-cache", "same-name.mp3"));
    expect(() => move()).toThrow(/clip is missing/);
    expect(() => move()).toThrow(/exists already/);
  });
});

describe("comparing", { timeout: 30_000 }, () => {
  it("finds a lost row, a changed column, an unknown row and a key that is still there", () => {
    const { data, plan } = move();
    const source = new Database(path.join(root, "final-1", "main", "sona.db"));
    const result = new Database(path.join(data, "sona.db"));
    const problems = () =>
      compareData(source, result, plan.added).flatMap((one) => one.problems.map(() => one.table));
    /** The problems after one change, which is then taken back. */
    const after = (change: string) => {
      result.exec(`BEGIN; ${change}`);
      const found = problems();
      result.exec("ROLLBACK");
      return found;
    };

    expect(problems()).toEqual([]);
    expect(after("DELETE FROM review_events WHERE rowid = 1")).toEqual(["review_events"]);
    expect(new Set(after("UPDATE review_cards SET stability = 1.26 WHERE rowid = 1"))).toEqual(
      new Set(["review_cards"]),
    );
    expect(after("INSERT INTO settings VALUES ('new', '1', 'x')")).toEqual(["settings"]);
    expect(
      after("INSERT INTO settings VALUES ('integrations.openaiApiKey', '{}', 'x')"),
    ).toEqual(["settings"]);
    source.close();
    result.close();
  });
});
