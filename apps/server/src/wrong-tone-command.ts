import { existsSync } from "node:fs";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";

import { dataDirectoryPath } from "./config.js";
import { deleteWrongTone, findWrongTone } from "./wrong-tone.js";

const [action, line, fingerprint] = process.argv.slice(2);

try {
  const databasePath = path.join(dataDirectoryPath(), "sona.db");
  if (!existsSync(databasePath)) {
    throw new Error(`There is no Sona data in ${dataDirectoryPath()}`);
  }
  if (!Number.isInteger(Number(line)) || !((action === "count" && !fingerprint) || (action === "delete" && fingerprint))) {
    throw new Error("Use: wrong-tone-command.js count <number of the expected line>, or delete <the same number> <fingerprint of the count>");
  }

  const database = createSqliteConnection({ databasePath });
  try {
    // Never a text of a line.
    console.log(JSON.stringify(fingerprint ? { deleted: deleteWrongTone(database, Number(line), fingerprint) } : findWrongTone(database, Number(line)), null, 2));
  } finally {
    database.close();
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "This did not work.");
  process.exitCode = 1;
}
