import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

let root: string;
let from: string;
let to: string;

const copy = (...extra: string[]) =>
  execFileSync(
    process.execPath,
    ["scripts/copy-desktop-data.mjs", "--from", from, "--to", to, ...extra],
    { stdio: "pipe" },
  ).toString();

const fingerprint = () =>
  readdirSync(from, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const file = path.join(entry.parentPath, entry.name);
      return `${file}:${createHash("sha256").update(readFileSync(file)).digest("hex")}`;
    })
    .sort();

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "sona-copy-"));
  from = path.join(root, "desktop");
  to = path.join(root, "web");
  for (const folder of ["audio-cache", "reading-audio-cache"]) {
    mkdirSync(path.join(from, folder), { recursive: true });
    writeFileSync(path.join(from, folder, `${folder}.mp3`), folder);
  }

  const database = createSqliteConnection({
    databasePath: path.join(from, "sona.db"),
  });
  runShellMigrations(database);
  database.pragma("foreign_keys = OFF");
  const insert = database.prepare(
    `INSERT INTO block_audio_assets
       (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
     VALUES (?, ?, 'openai', 'm', 'alloy', ?, ?, 'verbose_json', 'ready', 1)`,
  );
  insert.run("a", "a", "a", path.join(from, "audio-cache", "audio-cache.mp3"));
  insert.run("b", "b", "b", null);
  database.close();
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

describe("copying the desktop data", () => {
  it("copies both audio folders and leaves the source unchanged", () => {
    const before = fingerprint();

    expect(copy()).toContain("2 audio files");

    expect(readdirSync(path.join(to, "audio")).sort()).toEqual([
      "audio-cache.mp3",
      "reading-audio-cache.mp3",
    ]);
    expect(fingerprint()).toEqual(before);
  });

  it("refuses to overwrite a copy, and keeps the old one with --replace", () => {
    copy();
    writeFileSync(path.join(to, "audio", "new.mp3"), "made in the browser");

    expect(() => copy()).toThrow(/already has data/);
    copy("--replace");

    const kept = readdirSync(root).find((name) => name.startsWith("web.backup-"));
    expect(existsSync(path.join(root, kept!, "audio", "new.mp3"))).toBe(true);
    expect(existsSync(path.join(to, "audio", "new.mp3"))).toBe(false);
  });

  it("cuts stored paths to file names, and only for web data", () => {
    copy();
    const database = createSqliteConnection({
      databasePath: path.join(to, "sona.db"),
    });
    const paths = () =>
      database
        .prepare("SELECT audio_file_path AS p FROM block_audio_assets ORDER BY id")
        .all()
        .map((row) => (row as { p: string | null }).p);

    runShellMigrations(database);
    expect(paths()[0]).toContain(path.sep);

    runShellMigrations(database, { web: true });
    runShellMigrations(database, { web: true });
    expect(paths()).toEqual(["audio-cache.mp3", null]);
    database.close();
  });
});
