import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  chmodSync,
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";

const DAY = 24 * 60 * 60 * 1000;
export const KEEP_DAYS = 14;
const NAME = /^sona-(\d{4})-(\d\d)-(\d\d)-(\d\d)(\d\d)(\d\d)\.tar\.gz$/;
const CLIP = /^[^./\\][^/\\]*\.mp3$/;

export class BackupError extends Error {}

/** `backup.json` in each backup. */
interface Contents {
  madeAt: string;
  rows: Record<string, number>;
  /** File name to SHA-256. */
  files: Record<string, string>;
}

const sha256 = (file: string) => createHash("sha256").update(readFileSync(file)).digest("hex");

function nameFor(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  const day = [date.getFullYear(), two(date.getMonth() + 1), two(date.getDate())].join("-");
  return `sona-${day}-${two(date.getHours())}${two(date.getMinutes())}${two(date.getSeconds())}.tar.gz`;
}

function timeOf(name: string): number {
  const [, year, month, day, hour, minute, second] = (NAME.exec(name) ?? []).map(Number);
  return new Date(year!, month! - 1, day!, hour!, minute!, second!).getTime();
}

/** Counts all rows. Refuses a database that is damaged, not complete, or has a key in it. */
function checkDatabase(databasePath: string, clips: Set<string>): Record<string, number> {
  const database = createSqliteConnection({ databasePath });
  try {
    if (database.pragma("integrity_check", { simple: true }) !== "ok") {
      throw new BackupError("The database copy is damaged.");
    }
    if ((database.pragma("foreign_key_check") as unknown[]).length > 0) {
      throw new BackupError("The database copy is not complete.");
    }
    if (database.prepare("SELECT 1 FROM settings WHERE key LIKE 'integrations.%ApiKey'").get()) {
      throw new BackupError("The database has an API key in it. A backup must not.");
    }

    const tables = database
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name",
      )
      .pluck()
      .all() as string[];
    const named = [
      "SELECT audio_file_path FROM block_audio_assets WHERE audio_file_path IS NOT NULL",
      // A backup of an older version does not have this one.
      ...(tables.includes("speech_clips") ? ["SELECT audio_file FROM speech_clips"] : []),
    ].flatMap((sql) => database.prepare(sql).pluck().all() as string[]);
    const missing = named.filter((clip) => !clips.has(clip));
    if (missing.length > 0) {
      throw new BackupError(`${missing.length} audio files are missing, for example ${missing[0]}.`);
    }

    return Object.fromEntries(
      tables.map((table) => [
        table,
        database.prepare(`SELECT count(*) FROM "${table}"`).pluck().get() as number,
      ]),
    );
  } finally {
    // Back to one file, without the two extra files of the write-ahead mode.
    database.pragma("journal_mode = DELETE");
    database.close();
  }
}

export interface BackupOptions {
  dataDirectory: string;
  backupDirectory: string;
  now?: Date;
}

/** Sona can keep running and writing during this. */
export async function createBackup({
  dataDirectory,
  backupDirectory,
  now = new Date(),
}: BackupOptions): Promise<{ file: string; contents: Contents; removed: string[] }> {
  const databasePath = path.join(dataDirectory, "sona.db");
  if (!existsSync(databasePath)) {
    throw new BackupError(`There is no Sona data in ${dataDirectory}`);
  }

  // Left over from a backup that was stopped halfway.
  for (const name of readdirSync(backupDirectory)) {
    if (name.startsWith(".new-")) {
      rmSync(path.join(backupDirectory, name), { recursive: true, force: true });
    }
  }

  const work = mkdtempSync(path.join(backupDirectory, ".new-"));
  try {
    const copy = path.join(work, "sona.db");
    const database = createSqliteConnection({ databasePath });
    try {
      // One fixed view of the data. Without it, the copy starts again each time
      // Sona writes something.
      database.exec("BEGIN");
      database.prepare("SELECT 1 FROM sqlite_master").get();
      await database.backup(copy);
      database.exec("COMMIT");
    } finally {
      database.close();
    }

    // After the database, so every clip that a row names is already there.
    const audio = path.join(dataDirectory, "audio");
    mkdirSync(path.join(work, "audio"));
    const clips = existsSync(audio) ? readdirSync(audio).filter((name) => CLIP.test(name)) : [];
    for (const clip of clips) {
      copyFileSync(path.join(audio, clip), path.join(work, "audio", clip));
    }

    const contents: Contents = {
      madeAt: now.toISOString(),
      rows: checkDatabase(copy, new Set(clips)),
      files: Object.fromEntries(
        ["sona.db", ...clips.map((clip) => `audio/${clip}`)].map((name) => [
          name,
          sha256(path.join(work, name)),
        ]),
      ),
    };
    writeFileSync(path.join(work, "backup.json"), `${JSON.stringify(contents, null, 2)}\n`);

    const packed = path.join(work, "packed.tar.gz");
    // Without the setting, macOS adds its own extra files.
    execFileSync("tar", ["-czf", packed, "-C", work, "backup.json", "sona.db", "audio"], {
      env: { ...process.env, COPYFILE_DISABLE: "1" },
      stdio: ["ignore", "ignore", "pipe"],
    });
    execFileSync("tar", ["-tzf", packed], { stdio: ["ignore", "ignore", "pipe"] });
    chmodSync(packed, 0o640);
    const handle = openSync(packed, "r");
    fsyncSync(handle);
    closeSync(handle);

    // A file with this name is always complete.
    const file = path.join(backupDirectory, nameFor(now));
    renameSync(packed, file);

    const removed = readdirSync(backupDirectory).filter(
      (name) => NAME.test(name) && timeOf(name) < now.getTime() - KEEP_DAYS * DAY,
    );
    for (const name of removed) {
      rmSync(path.join(backupDirectory, name));
    }
    return { file, contents, removed };
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

/** Opens a backup in a new folder and checks every file. Never overwrites something. */
export function openBackup(file: string, to: string): Contents {
  if (existsSync(to)) {
    throw new BackupError(`${to} exists already. Give a new folder.`);
  }

  const list = execFileSync("tar", ["-tzf", file], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  for (const name of list.split("\n").filter(Boolean)) {
    if (!/^(backup\.json|sona\.db|audio\/([^./\\][^/\\]*\.mp3)?)$/.test(name)) {
      throw new BackupError(`This is not a Sona backup. It has another file in it: ${name}`);
    }
  }

  const work = `${path.resolve(to)}.opening`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work, { recursive: true, mode: 0o700 });
  try {
    execFileSync("tar", ["-xzf", file, "-C", work], { stdio: ["ignore", "ignore", "pipe"] });
    const contents = JSON.parse(readFileSync(path.join(work, "backup.json"), "utf8")) as Contents;
    const clips = readdirSync(path.join(work, "audio"));
    const present = ["sona.db", ...clips.map((clip) => `audio/${clip}`)];

    if (
      present.sort().join() !== Object.keys(contents.files).sort().join() ||
      present.some((name) => sha256(path.join(work, name)) !== contents.files[name])
    ) {
      throw new BackupError("A file in this backup is missing or damaged.");
    }
    const rows = checkDatabase(path.join(work, "sona.db"), new Set(clips));
    if (JSON.stringify(rows) !== JSON.stringify(contents.rows)) {
      throw new BackupError("The database in this backup is not complete.");
    }

    rmSync(path.join(work, "backup.json"));
    renameSync(work, to);
    return contents;
  } catch (error) {
    rmSync(work, { recursive: true, force: true });
    throw error;
  }
}
