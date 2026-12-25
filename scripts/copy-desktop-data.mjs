// Copies the desktop app's data for the web version. The source is only read.
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
} from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";

import Database from "better-sqlite3";

const support = path.join(homedir(), "Library", "Application Support");
const { values } = parseArgs({
  options: {
    from: { type: "string", default: path.join(support, "sona") },
    to: {
      type: "string",
      default: process.env.SONA_DATA_DIR ?? path.join(support, "sona-web"),
    },
    replace: { type: "boolean", default: false },
  },
});
const from = path.resolve(values.from);
const to = path.resolve(values.to);

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (from === to || to.startsWith(from + path.sep) || from.startsWith(to + path.sep)) {
  stop("The source and the target must be different folders.");
}

if (!existsSync(path.join(from, "sona.db"))) {
  stop(`No desktop database found in ${from}`);
}

if (existsSync(to) && readdirSync(to).length > 0) {
  if (!values.replace) {
    stop(`${to} already has data. Stop the server and add --replace to copy again.`);
  }

  const kept = `${to}.backup-${new Date().toISOString().replace(/[:.]/g, "-")}`;
  renameSync(to, kept);
  console.log(`Kept the old copy as ${kept}`);
}

// The data holds API keys: only this user may read the folder.
mkdirSync(path.join(to, "audio"), { recursive: true });
chmodSync(to, 0o700);

for (const name of ["sona.db", "sona.db-wal"]) {
  if (existsSync(path.join(from, name))) {
    copyFileSync(path.join(from, name), path.join(to, name));
  }
}

const database = new Database(path.join(to, "sona.db"));
database.pragma("wal_checkpoint(TRUNCATE)");
const count = (table) =>
  database.prepare(`SELECT count(*) AS n FROM ${table}`).get().n;
const summary = `${count("content_library_items")} lessons, ${count("content_blocks")} sentences, ${count("review_cards")} cards`;
database.close();

let clips = 0;
for (const folder of ["audio-cache", "reading-audio-cache"]) {
  const source = path.join(from, folder);
  if (!existsSync(source)) {
    continue;
  }

  for (const name of readdirSync(source)) {
    if (name.endsWith(".mp3")) {
      copyFileSync(path.join(source, name), path.join(to, "audio", name));
      clips += 1;
    }
  }
}

console.log(`Copied ${summary} and ${clips} audio files to ${to}`);
