import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { createServices } from "@sona/services/create-services";

import { buildApp } from "./app.js";

const port = Number(process.env.PORT ?? 5003);
const dataDirectory =
  process.env.SONA_DATA_DIR ??
  path.join(homedir(), "Library", "Application Support", "sona-web");
const databasePath = path.join(dataDirectory, "sona.db");
const audioDirectory = path.join(dataDirectory, "audio");
const rendererDirectory = fileURLToPath(
  new URL("../../renderer/out", import.meta.url),
);

if (!existsSync(databasePath)) {
  console.warn(
    "No Sona data yet, starting empty. To bring your desktop data: npm run web:copy-data",
  );
}

const database = createSqliteConnection({ databasePath });
runShellMigrations(database, { web: true });

const app = await buildApp({
  services: createServices({ database, audioDirectory, appTitle: "Sona" }),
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

// Local machine only, until Sona has a password.
await app.listen({ host: "127.0.0.1", port });
console.log(`Sona is running at http://127.0.0.1:${port}`);
