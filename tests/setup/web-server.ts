import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";

import { buildApp } from "../../apps/server/src/app.js";
import { createServices } from "../../packages/services/src/create-services.js";

export const PORT = 5003;
export const HOST = `127.0.0.1:${PORT}`;

/** A real server on a temporary database. */
export async function createTestServer(
  existingDirectory?: string,
  builtRenderer?: string,
) {
  const directory =
    existingDirectory ?? mkdtempSync(path.join(tmpdir(), "sona-web-"));
  const audioDirectory = path.join(directory, "audio");
  const rendererDirectory = builtRenderer ?? path.join(directory, "renderer");
  if (!builtRenderer) {
    mkdirSync(rendererDirectory, { recursive: true });
    writeFileSync(path.join(rendererDirectory, "index.html"), "<h1>Sona</h1>");
  }

  const database = createSqliteConnection({
    databasePath: path.join(directory, "sona.db"),
  });
  runShellMigrations(database, { web: true });
  const services = createServices({
    database,
    audioDirectory,
    appTitle: "Sona test",
  });
  const app = await buildApp({
    services,
    audioDirectory,
    rendererDirectory,
    port: PORT,
  });

  const post = (method: string, input?: unknown) =>
    app.inject({
      method: "POST",
      url: `/api/${method}`,
      headers: { host: HOST },
      payload: input === undefined ? {} : { input },
    });

  return {
    app,
    services,
    database,
    directory,
    audioDirectory,
    post,
    /** Sends the browser client's requests to this server. */
    fetch: async (url: string, init: RequestInit) => {
      const response = await app.inject({
        method: "POST",
        url,
        headers: { host: HOST, "content-type": "application/json" },
        payload: String(init.body),
      });
      return new Response(response.body, { status: response.statusCode });
    },
    async close(keepFiles = false) {
      await app.close();
      database.close();
      if (!keepFiles) {
        rmSync(directory, { recursive: true, force: true });
      }
    },
  };
}
