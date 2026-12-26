import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { createTestServer, HOST } from "../setup/web-server.js";

const HEADER = "x-sona-version";
const cleanups: Array<() => unknown> = [];
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) {
    await cleanup();
  }
});

async function start(html: string) {
  const renderer = mkdtempSync(path.join(tmpdir(), "sona-page-"));
  mkdirSync(renderer, { recursive: true });
  writeFileSync(path.join(renderer, "index.html"), html);
  cleanups.push(() => rmSync(renderer, { recursive: true, force: true }));
  const server = await createTestServer(undefined, renderer);
  cleanups.push(() => server.close());
  return server;
}

const PAGE = '<html><head><meta name="sona-version" content="build-1"/></head></html>';

describe("the version of the server", () => {
  it("is in every answer of the app, also when the answer is a failure", async () => {
    const server = await start(PAGE);

    expect((await server.post("settings/getThemePreference")).headers[HEADER]).toBe("build-1");
    const failure = await server.post("content/getContentBlocks", 5);
    expect(failure.statusCode).toBeGreaterThanOrEqual(400);
    expect(failure.headers[HEADER]).toBe("build-1");
  });

  it("is not told to somebody without a login", async () => {
    const server = await start(PAGE);
    const headers = { host: HOST };

    for (const request of [
      { method: "POST", url: "/api/settings/getThemePreference", payload: {} },
      { method: "POST", url: "/api/login", payload: { password: "a wrong one" } },
      { method: "GET", url: "/login" },
      { method: "GET", url: "/manifest.webmanifest" },
    ] as const) {
      expect((await server.app.inject({ ...request, headers })).headers, request.url).not.toHaveProperty(HEADER);
    }
  });

  it("is left out when the page has no mark", async () => {
    const server = await start("<h1>Sona</h1>");
    expect((await server.post("settings/getThemePreference")).headers).not.toHaveProperty(HEADER);
  });
});

const built = path.resolve("apps/renderer/out/index.html");

// Needs `npm run build` first.
describe.skipIf(!existsSync(built))("the built page", () => {
  it("has exactly one mark, and the server sends the same one", async () => {
    const marks = [...readFileSync(built, "utf8").matchAll(/<meta name="sona-version" content="([^"]*)"/g)];
    expect(marks).toHaveLength(1);
    expect(marks[0]![1]).toMatch(/^[\w-]{8,}$/);

    const server = await createTestServer(undefined, path.dirname(built));
    cleanups.push(() => server.close());
    expect((await server.post("settings/getThemePreference")).headers[HEADER]).toBe(marks[0]![1]);
  });
});
