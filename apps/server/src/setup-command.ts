import path from "node:path";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";

import { dataDirectoryPath, envFilePath } from "./config.js";
import { runSetup } from "./setup.js";

if (!process.stdin.isTTY) {
  console.error("Run this in a terminal, so nobody sees what you type.");
  process.exit(1);
}

let hidden = false;
const lines = createInterface({
  input: process.stdin,
  output: new Writable({
    write(chunk, _encoding, done) {
      if (!hidden) {
        process.stdout.write(chunk);
      }
      done();
    },
  }),
  terminal: true,
  historySize: 0,
});
lines.on("SIGINT", () => {
  console.log("\nStopped. Nothing was changed.");
  process.exit(1);
});

try {
  await runSetup({
    envFile: envFilePath(),
    databasePath: path.join(dataDirectoryPath(), "sona.db"),
    say: console.log,
    async ask(question, options) {
      if (!options?.secret) {
        return lines.question(question);
      }

      process.stdout.write(question);
      hidden = true;
      try {
        return await lines.question("");
      } finally {
        hidden = false;
        process.stdout.write("\n");
      }
    },
  });
} catch (error) {
  console.error(error instanceof Error ? error.message : "Setup failed.");
  process.exitCode = 1;
} finally {
  lines.close();
}
