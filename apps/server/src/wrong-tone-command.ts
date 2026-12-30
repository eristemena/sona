import { existsSync } from "node:fs";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";

import { dataDirectoryPath } from "./config.js";
import { deleteWrongTone, findWrongTone } from "./wrong-tone.js";

const [action, line, words, fingerprint] = process.argv.slice(2);
const expected = { ordinal: Number(line), words: words?.split(",").filter(Boolean) ?? [] };

try {
  const databasePath = path.join(dataDirectoryPath(), "sona.db");
  if (!existsSync(databasePath)) {
    throw new Error(`There is no Sona data in ${dataDirectoryPath()}`);
  }
  if (!Number.isInteger(expected.ordinal) || expected.words.length === 0 || !((action === "count" && !fingerprint) || (action === "delete" && fingerprint))) {
    throw new Error("Use: wrong-tone-command.js count <number of the expected line> <its wrong words, with commas>, or delete <the same two> <fingerprint of the count>");
  }

  const database = createSqliteConnection({ databasePath });
  try {
    // Never a text of a line.
    console.log(JSON.stringify(fingerprint ? { deleted: deleteWrongTone(database, expected, fingerprint) } : findWrongTone(database, expected), null, 2));
  } finally {
    database.close();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "This did not work.");
  process.exitCode = 1;
}
