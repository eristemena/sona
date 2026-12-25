import path from "node:path";

import { createBackup, openBackup } from "./backup.js";
import { dataDirectoryPath } from "./config.js";

const [action, ...values] = process.argv.slice(2);

const describe = ({ rows, files }: ReturnType<typeof openBackup>) =>
  `${rows.content_library_items} lessons, ${rows.content_blocks} sentences, ${rows.review_cards} cards, ${rows.review_events} ratings, ${Object.keys(files).length - 1} audio files`;

try {
  if (action === "create" && values.length === 1) {
    const { file, contents, removed } = await createBackup({
      dataDirectory: dataDirectoryPath(),
      backupDirectory: path.resolve(values[0]!),
    });
    console.log(`Saved ${file}: ${describe(contents)}`);
    if (removed.length > 0) {
      console.log(`Removed ${removed.length} old backups.`);
    }
  } else if (action === "open" && values.length === 2) {
    const to = path.resolve(values[1]!);
    const contents = openBackup(path.resolve(values[0]!), to);
    console.log(`Opened in ${to}, made at ${contents.madeAt}: ${describe(contents)}`);
  } else {
    console.error("Use: backup-command.js create <folder>, or open <backup file> <new folder>");
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : "The backup failed.");
  process.exitCode = 1;
}
