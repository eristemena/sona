// Prepares the desktop data for a server. Nothing leaves this computer.
//
//   npm run move:prepare
//
// 1. Copies both desktop databases and all audio, exactly as they are.
// 2. Works on a second copy: adds the cards that only the older database has,
//    and takes the API keys out.
// 3. Compares every row and every clip with the source, and stops at a
//    difference that is not expected.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

import Database from "better-sqlite3";

import { runShellMigrations } from "../packages/data/src/sqlite/migrations/run-migrations.js";
import {
  isApiKeySetting,
  readStoredApiKeys,
  removeApiKeys,
} from "../packages/data/src/sqlite/remove-api-keys.js";

type Row = Record<string, unknown>;
type Db = Database.Database;

export class MoveError extends Error {}

const AUDIO_FOLDERS = ["audio-cache", "reading-audio-cache", "review-audio-cache"];
/** Rows of a lesson, with the column that names the lesson or the sentence. */
const LESSON_TABLES = [
  ["content_library_items", "id"],
  ["content_source_records", "content_item_id"],
  ["content_blocks", "content_item_id"],
] as const;

const sha256 = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

/** The database files and the audio folders of one desktop version. */
function sourceFiles(directory: string): string[] {
  const databases = ["sona.db", "sona.db-wal", "sona.db-journal"].filter((name) =>
    existsSync(path.join(directory, name)),
  );
  const audio = AUDIO_FOLDERS.filter((name) => existsSync(path.join(directory, name))).flatMap(
    (folder) =>
      readdirSync(path.join(directory, folder), { withFileTypes: true })
        .filter((entry) => entry.isFile())
        .map((entry) => path.join(folder, entry.name)),
  );
  return [...databases, ...audio].sort();
}

const fingerprint = (directory: string) =>
  sourceFiles(directory).map((file) => `${sha256(path.join(directory, file))}  ${file}`);

function assertNotOpen(directories: string[]) {
  const files = directories
    .flatMap((directory) =>
      ["sona.db", "sona.db-wal", "sona.db-shm"].map((name) => path.join(directory, name)),
    )
    .filter(existsSync);
  const { error, stdout } = spawnSync("lsof", ["-nPt", "--", ...files], { encoding: "utf8" });
  if (error) {
    throw new MoveError("Cannot check if the desktop app is open: lsof does not work.");
  }
  if (stdout.trim()) {
    throw new MoveError("Close the Sona desktop app first. Its data is open.");
  }
}

/** An exact copy. The source is only read, and checked again after the copy. */
function copySource(from: string, to: string) {
  const before = fingerprint(from);

  for (const file of sourceFiles(from)) {
    mkdirSync(path.dirname(path.join(to, file)), { recursive: true, mode: 0o700 });
    copyFileSync(path.join(from, file), path.join(to, file));
  }

  const same = (other: string[]) => other.join("\n") === before.join("\n");
  if (!same(fingerprint(from)) || !same(fingerprint(to))) {
    throw new MoveError(`The data changed during the copy: ${from}`);
  }
  writeFileSync(path.join(to, "checksums.txt"), `${before.join("\n")}\n`);
}

function openCopy(directory: string, to: string): Db {
  for (const name of ["sona.db", "sona.db-wal"]) {
    if (existsSync(path.join(directory, name))) {
      copyFileSync(path.join(directory, name), `${to}${name.slice("sona.db".length)}`);
    }
  }
  chmodSync(to, 0o600);
  const database = new Database(to);
  database.pragma("foreign_keys = ON");
  if (database.pragma("integrity_check", { simple: true }) !== "ok") {
    throw new MoveError(`The database is damaged: ${directory}`);
  }
  return database;
}

const rows = (database: Db, sql: string, ...values: unknown[]) =>
  database.prepare(sql).all(...values) as Row[];

interface ClipName {
  /** Path in the exact copy. */
  file: string;
  /** Name in the prepared data. */
  name: string;
}

export interface CardPlan {
  cards: Array<{ row: Row; lesson: string; reused: boolean }>;
  /** Rows to add, in an order that keeps the references whole. */
  added: Record<string, Row[]>;
  clips: ClipName[];
}

/** Which cards of the older database come over, and what they need. */
function planCards(main: Db, older: Db, olderCopy: string, mainClips: Map<string, string>) {
  const have = new Set(
    rows(main, "SELECT canonical_form, surface FROM review_cards").flatMap((row) => [
      row.canonical_form,
      row.surface,
    ]),
  );
  const plan: CardPlan = { cards: [], added: {}, clips: [] };
  const lessons = new Set<unknown>();

  const cards = rows(older, "SELECT * FROM review_cards ORDER BY created_at, id").filter(
    (card) => !have.has(card.canonical_form) && !have.has(card.surface),
  );
  for (const card of cards) {
    const [sentence] = rows(
      older,
      "SELECT korean FROM content_blocks WHERE id = ?",
      card.source_block_id,
    );
    const [same] = rows(
      main,
      `SELECT id, content_item_id FROM content_blocks
       WHERE trim(korean) = trim(?) ORDER BY created_at, id LIMIT 1`,
      sentence!.korean,
    );
    const row = same
      ? { ...card, source_block_id: same.id, source_content_item_id: same.content_item_id }
      : card;
    if (!same) {
      lessons.add(card.source_content_item_id);
    }
    const [lesson] = rows(
      same ? main : older,
      "SELECT title FROM content_library_items WHERE id = ?",
      row.source_content_item_id,
    );
    plan.cards.push({ row, lesson: String(lesson!.title), reused: Boolean(same) });
  }

  const only = (column: string) => `${column} IN (${[...lessons].map(() => "?").join(", ")})`;
  for (const [table, column] of LESSON_TABLES) {
    plan.added[table] = rows(
      older,
      `SELECT * FROM ${table} WHERE ${only(column)} ORDER BY rowid`,
      ...lessons,
    );
  }

  plan.added.block_audio_assets = rows(
    older,
    `SELECT * FROM block_audio_assets
     WHERE block_id IN (SELECT id FROM content_blocks WHERE ${only("content_item_id")})
     ORDER BY rowid`,
    ...lessons,
  ).map((asset) => {
    if (typeof asset.audio_file_path !== "string") {
      return { ...asset, failure_reason: null };
    }
    const file = findClip(olderCopy, asset.audio_file_path);
    let name = path.basename(file);
    // The two databases can have another recording under the same name.
    if (mainClips.has(name) && sha256(mainClips.get(name)!) !== sha256(file)) {
      name = name.replace(/\.mp3$/, "-older.mp3");
    }
    plan.clips.push({ file, name });
    return { ...asset, audio_file_path: name, failure_reason: null };
  });

  plan.added.review_cards = plan.cards.map(({ row }) => row);
  plan.added.review_events = cards.flatMap(({ id }) =>
    rows(older, "SELECT * FROM review_events WHERE review_card_id = ? ORDER BY rowid", id),
  );
  return plan;
}

/** Rows hold the full path of the desktop. The copy has the same last two parts. */
function findClip(copy: string, stored: string): string {
  const [folder, name] = stored.split("/").slice(-2);
  const file = path.join(copy, folder ?? "", name ?? "");
  if (!name || !AUDIO_FOLDERS.includes(folder ?? "") || !existsSync(file)) {
    throw new MoveError(`A clip is missing in the desktop data: ${path.basename(stored)}`);
  }
  return file;
}

/** Name to file, for all clips of the main data. */
function clipsOf(copy: string): Map<string, string> {
  const clips = new Map<string, string>();
  for (const file of sourceFiles(copy).filter((name) => name.endsWith(".mp3"))) {
    const name = path.basename(file);
    const full = path.join(copy, file);
    if (clips.has(name) && sha256(clips.get(name)!) !== sha256(full)) {
      throw new MoveError(`Two different clips have the same name: ${name}`);
    }
    clips.set(name, full);
  }
  return clips;
}

function insertRows(database: Db, table: string, all: Row[]) {
  for (const row of all) {
    const columns = Object.keys(row);
    database
      .prepare(
        `INSERT INTO ${table} (${columns.join(", ")}) VALUES (${columns.map((name) => `@${name}`).join(", ")})`,
      )
      .run(row);
  }
}

export interface TableResult {
  table: string;
  source: number;
  added: number;
  removed: number;
  after: number;
  /** Not expected. Must be empty. */
  problems: string[];
}

const tablesOf = (database: Db) =>
  rows(
    database,
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
  ).map(({ name }) => String(name));

function isAtLastSentence(source: Db, place: Row): boolean {
  const last = source
    .prepare("SELECT id FROM content_blocks WHERE content_item_id = ? ORDER BY sentence_ordinal DESC LIMIT 1")
    .pluck()
    .get(place.content_item_id);
  return last !== undefined && last === place.active_block_id;
}

/** What the row must look like in the web data, or `null` when it must be gone. */
function expectedRow(source: Db, table: string, row: Row): Row | null {
  if (table === "settings" && isApiKeySetting(String(row.key))) {
    return null;
  }
  if (table === "block_audio_assets") {
    const stored = row.audio_file_path;
    return {
      ...row,
      audio_file_path: typeof stored === "string" ? path.basename(stored) : null,
      failure_reason: null,
    };
  }
  if (table === "reading_progress") {
    // It has one more column, see migration 013.
    return { is_finished: isAtLastSentence(source, row) ? 1 : 0, ...row };
  }
  return row;
}

/** Compares all rows and all columns, not only the counts. */
export function compareData(source: Db, result: Db, added: Record<string, Row[]>): TableResult[] {
  const resultTables = tablesOf(result);

  return [...new Set([...tablesOf(source), ...resultTables])].sort().map((table) => {
    const inSource = tablesOf(source).includes(table);
    const before = inSource ? rows(source, `SELECT * FROM ${table}`) : [];
    const kept = before.map((row) => expectedRow(source, table, row)).filter((row) => row !== null);
    const extra = added[table] ?? [];
    const after = resultTables.includes(table) ? rows(result, `SELECT * FROM ${table}`) : [];
    const problems: string[] = [];

    if (table === "schema_migrations") {
      // Three web steps are added (file names, logins, keys), and one for the clips of the new voice.
      const versions = after.map(({ version }) => version);
      const expected = [...before.map(({ version }) => version), 8, 9, 10, 11, 12, 13];
      if ([...new Set(expected)].sort((a, b) => Number(a) - Number(b)).join() !== versions.join()) {
        problems.push(`other steps than expected: ${versions.join(", ")}`);
      }
    } else {
      const left = new Map<string, number>();
      const text = (row: Row) => JSON.stringify(Object.entries(row).sort());
      for (const row of [...kept, ...extra]) {
        left.set(text(row), (left.get(text(row)) ?? 0) + 1);
      }
      for (const row of after) {
        const count = left.get(text(row)) ?? 0;
        if (count === 0) {
          problems.push(`changed or unknown row: ${nameOf(row)}`);
        } else {
          left.set(text(row), count - 1);
        }
      }
      for (const [row, count] of left) {
        if (count > 0) {
          problems.push(`missing or changed row: ${nameOf(Object.fromEntries(JSON.parse(row)))}`);
        }
      }
    }

    return {
      table,
      source: before.length,
      added: extra.length,
      removed: before.length - kept.length,
      after: after.length,
      problems,
    };
  });
}

/** Never the whole row: it could hold a key. */
const nameOf = (row: Row) => String(row.id ?? row.key ?? row.canonical_form ?? row.block_id ?? "?");

/** Looks for the keys and for every 12 characters of them, in every byte. */
export function filesWithKey(directory: string, keys: string[]): string[] {
  const parts = keys.flatMap((key) => {
    // The start is the same for many keys, like `sk-abc-`.
    const secret = key.replace(/^sk-([a-z0-9]{1,5}-)*/, "");
    return Array.from({ length: Math.max(0, secret.length - 11) }, (_, start) =>
      Buffer.from(secret.slice(start, start + 12)),
    );
  });

  return readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => path.join(entry.parentPath, entry.name))
    .filter((file) => {
      const content = readFileSync(file);
      return parts.some((part) => content.includes(part));
    });
}

export interface MoveOptions {
  main: string;
  older: string;
  /** The untouched copy goes here. It still has the API keys. */
  finalCopy: string;
  /** The prepared data goes here. */
  work: string;
}

export function prepareMove({ main, older, finalCopy, work }: MoveOptions) {
  for (const directory of [main, older]) {
    if (!existsSync(path.join(directory, "sona.db"))) {
      throw new MoveError(`No desktop database found in ${directory}`);
    }
  }
  assertNotOpen([main, older]);
  for (const directory of [finalCopy, work]) {
    if (existsSync(directory)) {
      throw new MoveError(`${directory} exists already.`);
    }
    mkdirSync(directory, { recursive: true, mode: 0o700 });
  }

  const mainCopy = path.join(finalCopy, "main");
  const olderCopy = path.join(finalCopy, "older");
  copySource(main, mainCopy);
  copySource(older, olderCopy);
  assertNotOpen([main, older]);

  const data = path.join(work, "data");
  const compareFolder = path.join(work, "compare");
  const audio = path.join(data, "audio");
  mkdirSync(audio, { recursive: true, mode: 0o700 });
  mkdirSync(compareFolder, { mode: 0o700 });

  // Never opened from the final copy, because SQLite can write next to a file it opens.
  const source = openCopy(mainCopy, path.join(compareFolder, "main.db"));
  const olderData = openCopy(olderCopy, path.join(compareFolder, "older.db"));
  const databasePath = path.join(data, "sona.db");
  const result = openCopy(mainCopy, databasePath);

  try {
    const clips = clipsOf(mainCopy);
    for (const [name, file] of clips) {
      copyFileSync(file, path.join(audio, name));
    }

    const plan = planCards(source, olderData, olderCopy, clips);
    runShellMigrations(result, { web: true });
    result.transaction(() => {
      for (const table of [
        ...LESSON_TABLES.map(([name]) => name),
        "block_audio_assets",
        "review_cards",
        "review_events",
      ]) {
        insertRows(result, table, plan.added[table] ?? []);
      }
    })();
    for (const { file, name } of plan.clips) {
      copyFileSync(file, path.join(audio, name));
    }

    const keys = readStoredApiKeys(source);
    removeApiKeys(result);
    result.pragma("wal_checkpoint(TRUNCATE)");

    const tables = compareData(source, result, plan.added);
    const problems = tables.flatMap(({ table, problems: found }) =>
      found.map((problem) => `${table}: ${problem}`),
    );
    problems.push(...compareClips(source, result, mainCopy, audio, clips, plan));
    if ((result.pragma("foreign_key_check") as unknown[]).length > 0) {
      problems.push("a row points to a row that does not exist");
    }
    if (result.pragma("integrity_check", { simple: true }) !== "ok") {
      problems.push("the new database is damaged");
    }
    result.close();
    problems.push(
      ...filesWithKey(data, keys).map((file) => `an API key is left in ${path.basename(file)}`),
    );
    if (JSON.stringify(readdirSync(data).sort()) !== JSON.stringify(["audio", "sona.db"])) {
      problems.push("the database was not closed well");
    }

    return { plan, tables, problems, clips: readdirSync(audio).length, data };
  } finally {
    for (const database of [source, olderData, result]) {
      if (database.open) {
        database.close();
      }
    }
    // These copies still have the API keys, and nobody needs them again.
    rmSync(compareFolder, { recursive: true, force: true });
  }
}

/** Every row that has a clip must play the same sound as before. */
function compareClips(
  source: Db,
  result: Db,
  mainCopy: string,
  audio: string,
  clips: Map<string, string>,
  plan: CardPlan,
): string[] {
  const problems: string[] = [];
  const check = (name: string, original: string) => {
    const file = path.join(audio, name);
    if (!existsSync(file) || sha256(file) !== sha256(original)) {
      problems.push(`clip missing or changed: ${name}`);
    }
  };

  for (const [name, file] of clips) {
    check(name, file);
  }
  for (const { name, file } of plan.clips) {
    check(name, file);
  }
  for (const row of rows(
    source,
    "SELECT audio_file_path AS stored FROM block_audio_assets WHERE audio_file_path IS NOT NULL",
  )) {
    check(path.basename(String(row.stored)), findClip(mainCopy, String(row.stored)));
  }
  for (const row of rows(
    result,
    "SELECT audio_file_path AS stored FROM block_audio_assets WHERE audio_file_path IS NOT NULL",
  )) {
    if (!existsSync(path.join(audio, String(row.stored)))) {
      problems.push(`a row has no clip: ${String(row.stored)}`);
    }
  }
  return [...new Set(problems)];
}

type MoveResult = ReturnType<typeof prepareMove>;

export function reportOf({ plan, tables, problems, clips }: MoveResult): string {
  const line = (cells: Array<string | number>) =>
    cells
      .map((cell, index) => (index === 0 ? String(cell).padEnd(24) : String(cell).padStart(8)))
      .join("");

  return [
    "Cards from the older database:",
    ...plan.cards.map(
      ({ row, lesson, reused }) =>
        `  ${row.surface} - ${row.meaning} (${lesson}${reused ? ", already in the main data" : ""})`,
    ),
    "",
    line(["Table", "before", "added", "removed", "after"]),
    ...tables.map((one) => line([one.table, one.source, one.added, one.removed, one.after])),
    "",
    `Audio files: ${clips}`,
    problems.length === 0
      ? "Every row and every clip is the same as before, except the added cards and the API keys."
      : `STOP. Not expected:\n${problems.map((problem) => `  ${problem}`).join("\n")}`,
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const support = path.join(homedir(), "Library", "Application Support");
  const time = new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-");
  const { values } = parseArgs({
    options: {
      main: { type: "string", default: path.join(support, "sona") },
      older: { type: "string", default: path.join(support, "@sona", "desktop") },
      "final-copy": { type: "string", default: path.join(support, `sona-final-copy-${time}`) },
      work: { type: "string", default: path.join(support, `sona-move-${time}`) },
    },
  });

  try {
    const result = prepareMove({
      main: values.main,
      older: values.older,
      finalCopy: values["final-copy"],
      work: values.work,
    });
    const report = reportOf(result);
    writeFileSync(path.join(values.work, "report.txt"), report);
    console.log(report);
    console.log(`Exact copy, with the API keys in it. Never upload it: ${values["final-copy"]}`);
    console.log(`Ready for the server: ${result.data}`);
    process.exitCode = result.problems.length === 0 ? 0 : 1;
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
