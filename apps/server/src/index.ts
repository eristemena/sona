import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { removeApiKeys } from "@sona/data/sqlite/remove-api-keys";
import { createServices } from "@sona/services/create-services";
import { createPaidLimit } from "@sona/services/limits/paid-limit";

import { buildApp } from "./app.js";
import { dataDirectoryPath, envFilePath, loadConfig } from "./config.js";

const port = Number(process.env.PORT ?? 5003);
const dataDirectory = dataDirectoryPath();
const databasePath = path.join(dataDirectory, "sona.db");
const audioDirectory = path.join(dataDirectory, "audio");
const rendererDirectory = fileURLToPath(
  new URL("../../renderer/out", import.meta.url),
);

/** Says why Sona does not start, without program details. */
function startOrStop<Result>(step: () => Result): Result {
  try {
    return step();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

const config = startOrStop(() => loadConfig(envFilePath()));

if (!existsSync(databasePath)) {
  console.warn(
    "No Sona data yet, starting empty. To bring your desktop data: npm run web:copy-data",
  );
}

const database = createSqliteConnection({ databasePath });
runShellMigrations(database, { web: true });
startOrStop(() =>
  removeApiKeys(database, {
    openRouter: config.openRouterApiKey,
    openAi: config.openAiApiKey,
  }),
);

const app = await buildApp({
  services: createServices({
    database,
    audioDirectory,
    appTitle: "Sona",
    getOpenRouterApiKey: () => config.openRouterApiKey,
    getOpenAiApiKey: () => config.openAiApiKey,
    countPaidCall: createPaidLimit(),
  }),
  database,
  config,
  rendererDirectory,
  audioDirectory,
  port,
  logger: { level: "warn" },
});

for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.once(signal, () => {
    void app.close().then(() => {
      database.close();
      process.exit(0);
    });
  });
}

// Local machine only. In public, nginx on this machine sends the visitors here.
await app.listen({ host: "127.0.0.1", port });
console.log(`Sona is running at http://127.0.0.1:${port}`);
