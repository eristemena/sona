import { subscribe, unsubscribe } from "node:diagnostics_channel";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";

import type { FastifyInstance, InjectOptions } from "fastify";

import { buildApp } from "../../apps/server/src/app.js";
import { hashPassword } from "../../apps/server/src/password.js";
import {
  createServices,
  type CreateServicesOptions,
} from "../../packages/services/src/create-services.js";

export const PORT = 5003;
export const HOST = `127.0.0.1:${PORT}`;

/** Only for tests, with the lowest cost so they stay fast. */
export const TEST_PASSWORD = "only for these tests";
const TEST_HASH = await hashPassword(TEST_PASSWORD, 10);

export interface TestServerOptions {
  publicUrl?: string;
  passwordHash?: string;
  now?: () => number;
  logger?: Parameters<typeof buildApp>[0]["logger"];
  services?: Partial<CreateServicesOptions>;
}

/** A real server on a temporary database. Its calls are logged in. */
export async function createTestServer(
  existingDirectory?: string,
  builtRenderer?: string,
  options: TestServerOptions = {},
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
    getOpenRouterApiKey: () => null,
    getOpenAiApiKey: () => null,
    ...options.services,
  });
  // Fastify tells here about each new server, so every route is seen as it is added.
  const routes: Array<{ method: "GET" | "HEAD" | "POST"; url: string }> = [];
  const onServer = (message: unknown) => {
    (message as { fastify: FastifyInstance }).fastify.addHook("onRoute", ({ method, url }) => {
      for (const one of [method].flat()) {
        routes.push({ method: one as "GET", url });
      }
    });
  };
  subscribe("fastify.initialization", onServer);
  const app = await buildApp({
    services,
    database,
    config: {
      passwordHash: options.passwordHash ?? TEST_HASH,
      publicUrl: options.publicUrl ? new URL(options.publicUrl) : null,
    },
    audioDirectory,
    rendererDirectory,
    port: PORT,
    ...(options.now ? { now: options.now } : {}),
    ...(options.logger ? { logger: options.logger } : {}),
  });

  unsubscribe("fastify.initialization", onServer);

  const login = await app.inject({
    method: "POST",
    url: "/api/login",
    headers: { host: HOST },
    payload: { password: TEST_PASSWORD },
  });
  const cookie = String(login.headers["set-cookie"]).split(";")[0]!;
  const inject = (request: InjectOptions) =>
    app.inject({ ...request, headers: { host: HOST, cookie, ...request.headers } });

  const post = (method: string, input?: unknown) =>
    inject({
      method: "POST",
      url: `/api/${method}`,
      payload: input === undefined ? {} : { input },
    });

  return {
    app,
    routes,
    cookie,
    inject,
    services,
    database,
    directory,
    audioDirectory,
    post,
    /** Sends the browser client's requests to this server. */
    fetch: async (url: string, init: RequestInit) => {
      const response = await inject({
        method: "POST",
        url,
        headers: { "content-type": "application/json" },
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
