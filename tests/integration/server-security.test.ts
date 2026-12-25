import { existsSync } from "node:fs";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestServer, HOST } from "../setup/web-server.js";

describe("web server protection", () => {
  let server: Awaited<ReturnType<typeof createTestServer>>;

  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(() => server.close());

  const call = (headers: Record<string, string>, payload = "{}") =>
    server.app.inject({
      method: "POST",
      url: "/api/shell/getHomeDashboard",
      headers: { "content-type": "application/json", ...headers },
      payload,
    });

  it("serves the local page and its API", async () => {
    const page = await server.app.inject({ url: "/", headers: { host: HOST } });
    expect(page.statusCode).toBe(200);
    expect((await call({ host: HOST })).statusCode).toBe(200);
    expect(
      (await call({ host: "localhost:5003", origin: "http://localhost:5003" }))
        .statusCode,
    ).toBe(200);
  });

  it("refuses another host name or origin", async () => {
    expect((await call({ host: "sona.example.com" })).statusCode).toBe(403);
    expect(
      (await call({ host: HOST, origin: "https://example.com" })).statusCode,
    ).toBe(403);
  });

  it("refuses bodies that are not JSON or are too large", async () => {
    expect(
      (await call({ host: HOST, "content-type": "text/plain" })).statusCode,
    ).toBe(415);
    const large = JSON.stringify({ input: "a".repeat(3 * 1024 * 1024) });
    expect((await call({ host: HOST }, large)).statusCode).toBe(413);
  });

  it("refuses unknown fields and wrong types without saving", async () => {
    const extra = await server.post("content/createArticleFromPaste", {
      text: "안녕하세요.",
      difficulty: 1,
      surprise: true,
    });
    const wrong = await server.post("settings/setThemePreference", "pink");

    expect(extra.statusCode).toBe(400);
    expect(wrong.statusCode).toBe(400);
    expect(server.services.contentRepository.listLibraryItems()).toEqual([]);
  });

  it("answers with plain words, without program details", async () => {
    const response = await server.post("reading/getReadingSession", "nothing");

    expect(response.statusCode).toBe(404);
    expect(response.json().error.message).toBe(
      "That item was not found. Reload the page.",
    );
  });
});

const builtRenderer = path.resolve("apps/renderer/out");

// Needs `npm run build` first.
describe.skipIf(!existsSync(path.join(builtRenderer, "index.html")))(
  "the built page",
  () => {
    it("loads every file it asks for", async () => {
      const server = await createTestServer(undefined, builtRenderer);
      const get = (url: string) =>
        server.app.inject({ url, headers: { host: HOST } });

      try {
        const page = (await get("/")).body;
        const files = new Set(
          [...page.matchAll(/(?:src|href)="([^"#]+)"/g)].map(
            (match) => new URL(match[1]!, `http://${HOST}/`).pathname,
          ),
        );

        expect(files.size).toBeGreaterThan(3);
        for (const file of files) {
          expect((await get(file)).statusCode, file).toBe(200);
        }
      } finally {
        await server.close();
      }
    });
  },
);
