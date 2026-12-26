import { existsSync } from "node:fs";
import path from "node:path";

import { createHash } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createTestServer, HOST } from "../setup/web-server.js";

describe("web server protection", () => {
  let server: Awaited<ReturnType<typeof createTestServer>>;

  beforeAll(async () => {
    server = await createTestServer();
  });
  afterAll(() => server.close());

  const call = (headers: Record<string, string>, payload = "{}") =>
    server.inject({
      method: "POST",
      url: "/api/shell/getHomeDashboard",
      headers: { "content-type": "application/json", ...headers },
      payload,
    });

  it("serves the local page and its API", async () => {
    const page = await server.inject({ url: "/", headers: { host: HOST } });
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

  it("sends the safety headers with every kind of answer", async () => {
    const get = (url: string, headers = {}) =>
      server.app.inject({ url, headers: { host: HOST, ...headers } });

    for (const response of [
      await server.inject({ url: "/" }),
      await server.post("shell/getHomeDashboard"),
      await server.post("nothing"),
      await get("/login"),
      await get("/api/nothing"),
      await get("/", { accept: "text/html" }),
      await get("/", { host: "sona.example.com" }),
    ]) {
      expect(response.headers).toMatchObject({
        "x-content-type-options": "nosniff",
        "x-frame-options": "DENY",
        "referrer-policy": "no-referrer",
        "cache-control": "no-store",
      });
      const policy = String(response.headers["content-security-policy"]);
      expect(policy).toContain("default-src 'self'");
      expect(policy).toContain("frame-ancestors 'none'");
      expect(policy).not.toMatch(/script-src[^;]*unsafe/);
    }
  });

  it("answers with plain words, without program details", async () => {
    const response = await server.post("reading/getReadingSession", "nothing");

    expect(response.statusCode).toBe(404);
    expect(response.json().error.message).toBe(
      "That item was not found. Reload the page.",
    );
  });

  it("says that a rated card is gone, without a reload that would end the round", async () => {
    const response = await server.post("review/submitRating", { reviewCardId: "nothing", rating: "good" });

    expect(response.statusCode).toBe(404);
    expect(response.json().error.message).toBe("This card is not there any more.");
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
        server.inject({ url, headers: { host: HOST } });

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

    it("tells the browser not to translate it", async () => {
      const server = await createTestServer(undefined, builtRenderer);
      try {
        const page = (await server.inject({ url: "/", headers: { host: HOST } })).body;
        expect(page).toMatch(/<html[^>]* translate="no"/);
        expect(page).toMatch(/<html[^>]* lang="en"/);
        // Chrome looks only at a tag that stands directly in the head.
        const head = /<head>([\s\S]*?)<\/head>/.exec(page)![1]!;
        expect(head).toContain('<meta name="google" content="notranslate"/>');
        expect(head).not.toMatch(/<(div|noscript|template)/);
      } finally {
        await server.close();
      }
    });

    it("runs only its own scripts and asks no other website for anything", async () => {
      const server = await createTestServer(undefined, builtRenderer);
      const get = async (url: string) => server.inject({ url });

      try {
        const page = await get("/");
        const policy = String(page.headers["content-security-policy"]);
        const scripts = [...page.body.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)];
        expect(scripts.length).toBeGreaterThan(0);
        for (const [, script] of scripts) {
          expect(policy).toContain(createHash("sha256").update(script!).digest("base64"));
        }
        // From the root, because /library/add is the same page. The desktop build has "./".
        expect(page.body).toContain('"/fonts/fonts.css"');
        expect(page.body).not.toMatch(/(?:src|href)="\.\//);

        const files = [...page.body.matchAll(/(?:src|href)="([^"#]+)"/g)].map((match) => match[1]!);
        for (const file of files.filter((name) => name.endsWith(".css"))) {
          const css = (await get(new URL(file, `http://${HOST}/`).pathname)).body;
          expect(css.replace(/\/\*[\s\S]*?\*\//g, "")).not.toMatch(/https?:|url\(["']?\/\//);
        }
        expect(page.body).not.toMatch(/(?:src|href)="(?:https?:)?\/\//);
      } finally {
        await server.close();
      }
    });
  },
);
