import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createBackup, openBackup } from "../../apps/server/src/backup.js";

let root: string;
let data: string;
let backups: string;
let live: Database.Database;

beforeEach(() => {
  root = mkdtempSync(path.join(tmpdir(), "sona-backup-"));
  data = path.join(root, "data");
  backups = path.join(root, "backups");
  mkdirSync(path.join(data, "audio"), { recursive: true });
  mkdirSync(backups);
  live = createSqliteConnection({ databasePath: path.join(data, "sona.db") });
  runShellMigrations(live, { web: true });
  live.exec(`
    INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('a', 'A', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
    INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
      VALUES ('a:1', 'a', 1, '안녕하세요', 1, 'article', 1);
    INSERT INTO block_audio_assets
      (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
      VALUES ('clip', 'a:1', 'openai', 'm', 'v', 'h', 'one.mp3', 'verbose_json', 'ready', 1);
  `);
  writeFileSync(path.join(data, "audio", "one.mp3"), "a sound");
});
afterEach(() => {
  live.close();
  rmSync(root, { recursive: true, force: true });
});

const back = (now?: Date) =>
  createBackup({ dataDirectory: data, backupDirectory: backups, ...(now ? { now } : {}) });

describe("backup and restore", { timeout: 30_000 }, () => {
  it("brings back the same rows and clips, in one file that others cannot read", async () => {
    const { file } = await back(new Date(2026, 11, 26, 3, 30, 0));
    const to = path.join(root, "restored");
    openBackup(file, to);

    expect(path.basename(file)).toBe("sona-2026-12-26-033000.tar.gz");
    expect(statSync(file).mode & 0o007).toBe(0);
    expect(readdirSync(backups)).toEqual([path.basename(file)]);
    expect(readdirSync(to).sort()).toEqual(["audio", "sona.db"]);
    expect(readFileSync(path.join(to, "audio", "one.mp3"), "utf8")).toBe("a sound");

    const restored = createSqliteConnection({ databasePath: path.join(to, "sona.db") });
    for (const table of ["content_library_items", "content_blocks", "block_audio_assets", "settings"]) {
      const all = `SELECT * FROM ${table}`;
      expect(restored.prepare(all).all(), table).toEqual(live.prepare(all).all());
    }
    restored.close();
  });

  it("needs the clips of the new voice too, and still opens a backup from before them", async () => {
    live.exec("INSERT INTO speech_clips VALUES ('h', 'azure', 'v', 'two.mp3', '[]', 1, 1)");
    await expect(back()).rejects.toThrow("1 audio files are missing, for example two.mp3");
    writeFileSync(path.join(data, "audio", "two.mp3"), "a new sound");
    expect((await back()).contents.rows.speech_clips).toBe(1);

    live.exec("DROP TABLE speech_clips; DROP TABLE speech_requests");
    const { file } = await back(new Date(2026, 0, 1));
    expect(openBackup(file, path.join(root, "older")).rows).not.toHaveProperty("speech_clips");
  });

  it("is complete while Sona is writing", async () => {
    // Two rows in each step. A copy with an odd number would be half a step.
    const step = live.transaction((id: number) => {
      for (const half of ["x", "y"]) {
        live.prepare("INSERT INTO settings VALUES (?, ?, 'x')").run(`${half}${id}`, "z".repeat(2000));
      }
    });
    let id = 0;
    const timer = setInterval(() => step((id += 1)), 0);
    const files: string[] = [];
    try {
      for (let round = 0; round < 5; round += 1) {
        files.push((await back(new Date(2026, 0, 1, 0, 0, round))).file);
      }
    } finally {
      clearInterval(timer);
    }

    expect(id).toBeGreaterThan(5);
    files.forEach((file, index) => {
      const { rows } = openBackup(file, path.join(root, `r${index}`));
      expect(rows.settings! % 2).toBe(0);
    });
  });

  it("removes backups older than 14 days, but only after a good new one", async () => {
    const day = (number: number) => new Date(2026, 11, number, 3, 30, 0);
    for (const number of [1, 2, 3]) {
      await back(day(number));
    }
    writeFileSync(path.join(backups, "other-file.txt"), "not a backup");

    rmSync(path.join(data, "audio", "one.mp3"));
    await expect(back(day(16))).rejects.toThrow(/audio files are missing/);
    expect(readdirSync(backups)).toHaveLength(4);

    writeFileSync(path.join(data, "audio", "one.mp3"), "a sound");
    await back(day(16));
    expect(readdirSync(backups).sort()).toEqual([
      "other-file.txt",
      "sona-2026-12-02-033000.tar.gz",
      "sona-2026-12-03-033000.tar.gz",
      "sona-2026-12-16-033000.tar.gz",
    ]);
  });

  it("refuses to make a backup with an API key in it", async () => {
    live
      .prepare("INSERT INTO settings VALUES ('integrations.openaiApiKey', ?, 'x')")
      .run(JSON.stringify({ apiKey: "sk-secret-value" }));
    const failed = back();
    await expect(failed).rejects.toThrow(/API key/);
    await expect(failed).rejects.not.toThrow(/secret/);
    expect(readdirSync(backups)).toEqual([]);
  });

  it("refuses a damaged, changed or foreign file, and leaves nothing behind", async () => {
    const { file } = await back();
    const to = path.join(root, "restored");
    const pack = (change: (folder: string) => void) => {
      const folder = mkdtempSync(path.join(root, "change-"));
      execFileSync("tar", ["-xzf", file, "-C", folder]);
      change(folder);
      const changed = `${folder}.tar.gz`;
      execFileSync("tar", ["-czf", changed, "-C", folder, ...readdirSync(folder)], {
        env: { ...process.env, COPYFILE_DISABLE: "1" },
      });
      return changed;
    };

    const half = path.join(root, "half.tar.gz");
    writeFileSync(half, readFileSync(file).subarray(0, 700));
    expect(() => openBackup(half, to)).toThrow();
    expect(() =>
      openBackup(pack((folder) => writeFileSync(path.join(folder, "audio/one.mp3"), "other")), to),
    ).toThrow(/missing or damaged/);
    expect(() =>
      openBackup(pack((folder) => writeFileSync(path.join(folder, "run.sh"), "")), to),
    ).toThrow(/not a Sona backup/);
    expect(existsSync(to)).toBe(false);
    expect(existsSync(`${to}.opening`)).toBe(false);

    openBackup(file, to);
    expect(() => openBackup(file, to)).toThrow(/exists already/);
  });
});
