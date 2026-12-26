import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, describe, expect, it } from "vitest";

import { hashPassword } from "../../apps/server/src/password.js";
import { createTestServer, HOST, TEST_PASSWORD, type TestServerOptions } from "../setup/web-server.js";

const DAY = 24 * 60 * 60 * 1000;
const PUBLIC = "https://sona.example.com";
type Server = Awaited<ReturnType<typeof createTestServer>>;

const servers: Server[] = [];
async function start(options: TestServerOptions = {}, directory?: string) {
  const server = await createTestServer(directory, undefined, options);
  servers.push(server);
  return server;
}
afterEach(async () => {
  await Promise.all(servers.splice(0).map((server) => server.close()));
});

const logIn = (server: Server, headers: Record<string, string> = {}, password = TEST_PASSWORD) =>
  server.app.inject({
    method: "POST",
    url: "/api/login",
    headers: { host: HOST, ...headers },
    payload: { password },
  });
const cookieOf = (response: { headers: Record<string, unknown> }) =>
  String(response.headers["set-cookie"]).split(";")[0]!;
const status = async (server: Server, cookie: string, headers: Record<string, string> = {}) =>
  (
    await server.app.inject({
      method: "POST",
      url: "/api/settings/getThemePreference",
      headers: { host: HOST, cookie, ...headers },
      payload: {},
    })
  ).statusCode;

describe("without a login", () => {
  it("refuses every route the server has, except the login page", async () => {
    const server = await start();
    const routes = server.routes.filter(({ url }) => !url.includes("*"));
    const open: string[] = [];

    expect(routes.length).toBeGreaterThan(40);
    for (const { method, url } of routes) {
      const response = await server.app.inject({
        method,
        url: url.replace(":name", "clip.mp3"),
        headers: { host: HOST },
        ...(method === "POST" ? { payload: {} } : {}),
      });
      if (response.statusCode !== 401 || url === "/api/login") {
        open.push(`${method} ${url}`);
      }
    }

    expect(open.filter((route) => !route.startsWith("HEAD")).sort()).toEqual([
      "GET /apple-touch-icon.png",
      "GET /favicon.ico",
      "GET /favicon.svg",
      "GET /icon-192.png",
      "GET /icon-512.png",
      "GET /icon-maskable-512.png",
      "GET /login",
      "GET /login/font.woff2",
      "GET /login/login.js",
      "GET /login/sona-mark-dark.svg",
      "GET /login/sona-mark.svg",
      "GET /login/style.css",
      "GET /manifest.webmanifest",
      "POST /api/login",
    ]);
  });

  it("refuses audio and page files, and says the same when they do not exist", async () => {
    const server = await start();
    mkdirSync(path.join(server.directory, "renderer/_next/static"), { recursive: true });
    writeFileSync(path.join(server.directory, "renderer/_next/static/app.js"), "secret app code");
    writeFileSync(path.join(server.audioDirectory, `${"a".repeat(64)}.mp3`), "secret audio");
    const get = (url: string, headers = {}) =>
      server.app.inject({ url, headers: { host: HOST, ...headers } });

    const missing = await get("/api/nothing");
    for (const url of [
      `/audio/${"a".repeat(64)}.mp3`,
      `/audio/${"b".repeat(64)}.mp3`,
      "/_next/static/app.js",
      "/index.html",
      "/nothing.js",
      "/login/../index.html",
      "/login/%2e%2e/index.html",
      "/login/favicon.svg",
      "/icon-1024.png",
      "/manifest.json",
      "/favicon.svg/",
      "/favicon.png",
      "//index.html",
    ]) {
      const response = await get(url);
      expect(response.statusCode, url).toBe(401);
      expect(response.body, url).toBe(missing.body);
      expect(response.headers["cache-control"], url).toBe("no-store");
    }

    const page = await get("/", { accept: "text/html" });
    expect(page.statusCode).toBe(303);
    expect(page.headers.location).toBe("/login");
  });

  it("shows the icon on the login page and gives its files to everybody", async () => {
    const server = await start();
    const get = (url: string) => server.app.inject({ url, headers: { host: HOST } });
    const page = await get("/login");

    for (const [url, type] of [
      ["/favicon.svg", "image/svg+xml"],
      ["/favicon.ico", "image/x-icon"],
      ["/apple-touch-icon.png", "image/png"],
      ["/icon-192.png", "image/png"],
    ] as const) {
      const icon = await get(url);
      expect(page.body, url).toContain(`href="${url}"`);
      expect(icon.statusCode, url).toBe(200);
      expect(icon.headers["content-type"], url).toBe(type);
      expect(icon.headers["cache-control"], url).toBe("public, max-age=86400");
      expect(icon.rawPayload.length, url).toBeGreaterThan(100);
    }
  });

  it("gives everybody the manifest for the home screen, with nothing of the learner in it", async () => {
    const server = await start();
    const get = (url: string) => server.app.inject({ url, headers: { host: HOST } });
    const manifest = await get("/manifest.webmanifest");

    expect(manifest.statusCode).toBe(200);
    expect(manifest.headers["content-type"]).toBe("application/manifest+json");
    // A phone that keeps an old one does not see a new icon.
    expect(manifest.headers["cache-control"]).toBe("no-cache");
    expect(manifest.json()).toEqual({
      id: "/",
      name: "Sona",
      short_name: "Sona",
      start_url: "/",
      scope: "/",
      display: "standalone",
      background_color: "#e9edf0",
      theme_color: "#e9edf0",
      icons: [
        ...[192, 512].map((size) => ({ src: `/icon-${size}.png`, sizes: `${size}x${size}`, type: "image/png" })),
        // Android cuts this one round. Its letter is smaller, so nothing of it is lost.
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    });

    for (const { src, sizes, type } of manifest.json().icons) {
      const icon = await get(src);
      expect(icon.statusCode, src).toBe(200);
      expect(icon.headers["content-type"], src).toBe(type);
      expect(icon.headers["cache-control"], src).toBe("public, max-age=86400");
      // The width and the height stand at the start of a PNG file.
      expect(`${icon.rawPayload.readUInt32BE(16)}x${icon.rawPayload.readUInt32BE(20)}`, src).toBe(sizes);
    }
  });

  it("links the manifest and the icon of the home screen on the login page and in the app", async () => {
    const server = await start();
    const login = (await server.app.inject({ url: "/login", headers: { host: HOST } })).body;
    const app = readFileSync(path.resolve("apps/renderer/app/layout.tsx"), "utf8");

    expect(login).toContain('<link rel="manifest" href="/manifest.webmanifest?v=2" />');
    expect(login).toContain('href="/apple-touch-icon.png"');
    expect(app).toContain('href="/manifest.webmanifest?v=2"');
    expect(app).toContain("/apple-touch-icon.png");
  });

  it("tells an iPhone before iOS 26 the colour of the strip with the clock, light and dark", async () => {
    const { app } = await start();
    const page = (await app.inject({ url: "/login", headers: { host: HOST } })).body;
    const style = (await app.inject({ url: "/login/style.css", headers: { host: HOST } })).body;
    const [, light, dark] = /--desk: light-dark\((#\w+), (#\w+)\)/.exec(style)!;
    expect(page).toContain(`<meta name="theme-color" content="${light}" media="(prefers-color-scheme: light)" />`);
    expect(page).toContain(`<meta name="theme-color" content="${dark}" media="(prefers-color-scheme: dark)" />`);
  });

  it("is never translated by the browser: Chrome would give every square its own English word", async () => {
    const { app } = await start();
    const login = (await app.inject({ url: "/login", headers: { host: HOST } })).body;
    const layout = readFileSync(path.resolve("apps/renderer/app/layout.tsx"), "utf8");

    // The first mark stops "Translate" in the menu, and the second one stops the question of Chrome.
    for (const page of [login, layout]) {
      expect(page).toMatch(/<html lang="en"[^>]* translate="no"/);
      expect(page).toMatch(/<meta name="google" content="notranslate" \/>/);
    }
  });

  it("starts high on a phone, so the keyboard does not cover Log in", async () => {
    const { app } = await start();
    const style = (await app.inject({ url: "/login/style.css", headers: { host: HOST } })).body;
    const [large, phone] = style.split("@media (max-width: 640px)");
    expect(phone).toMatch(/^ \{[^@]*body \{\s*place-items: start stretch;\s*\}/);
    // 20 px, the same as the sides.
    expect(phone).not.toMatch(/padding-top/);
    expect(large).toMatch(/body \{[^}]*place-items: center;\s*padding: 20px;/);
  });

  it("shows a login page with nothing of the app in it", async () => {
    const server = await start();
    const page = await server.app.inject({ url: "/login", headers: { host: HOST } });

    expect(page.statusCode).toBe(200);
    expect(page.body).not.toContain("_next");
    expect(page.body).not.toMatch(/sign up|forgot|user ?name|email/i);
  });
});

describe("login", () => {
  it("opens Sona with the right password only", async () => {
    const server = await start();
    const wrong = await logIn(server, {}, "not the password");
    const right = await logIn(server);

    expect(wrong.statusCode).toBe(401);
    expect(wrong.headers["set-cookie"]).toBeUndefined();
    expect(wrong.json().error.message).toBe("That password is not right.");
    expect(await status(server, "")).toBe(401);
    expect(await status(server, "sona=made-up")).toBe(401);
    expect(await status(server, cookieOf(right))).toBe(200);
    expect(right.headers["set-cookie"]).toMatch(/HttpOnly; SameSite=Lax/);
  });

  it("goes to Sona when the login page is opened again", async () => {
    const server = await start();
    const page = await server.inject({ url: "/login" });
    expect(page.statusCode).toBe(303);
    expect(page.headers.location).toBe("/");
  });

  it("log out ends this device only, also for a copied cookie", async () => {
    const server = await start();
    const phone = cookieOf(await logIn(server));
    const laptop = cookieOf(await logIn(server));

    const out = await server.app.inject({
      method: "POST",
      url: "/api/logout",
      headers: { host: HOST, cookie: phone },
      payload: {},
    });

    expect(out.statusCode).toBe(200);
    expect(out.headers["set-cookie"]).toMatch(/^sona=;/);
    expect(await status(server, phone)).toBe(401);
    expect(await status(server, laptop)).toBe(200);
  });

  it("lasts 30 days after its last use", async () => {
    let now = Date.UTC(2027, 0, 1);
    const server = await start({ now: () => now });
    const used = cookieOf(await logIn(server));
    const forgotten = cookieOf(await logIn(server));

    now += 29 * DAY;
    const again = await server.app.inject({
      method: "POST",
      url: "/api/settings/getThemePreference",
      headers: { host: HOST, cookie: used },
      payload: {},
    });
    expect(again.statusCode).toBe(200);
    expect(again.headers["set-cookie"]).toContain("Max-Age=2592000");

    now += 2 * DAY;
    expect(await status(server, used)).toBe(200);
    expect(await status(server, forgotten)).toBe(401);
    now += 30 * DAY;
    expect(await status(server, used)).toBe(401);
  });

  it("survives a server restart, and a new password ends it", async () => {
    const first = await start();
    const { directory, cookie } = first;
    await first.close(true);
    servers.pop();

    const second = await start({}, directory);
    expect(await status(second, cookie)).toBe(200);
    await second.close(true);
    servers.pop();

    const third = await start({ passwordHash: await hashPassword("a new password", 10) }, directory);
    expect(await status(third, cookie)).toBe(401);
  });

  it("keeps no login in the database that can be used", async () => {
    const server = await start();
    const token = server.cookie.split("=")[1]!;
    const rows = JSON.stringify(server.database.prepare("SELECT * FROM web_sessions").all());

    expect(rows.length).toBeGreaterThan(50);
    expect(rows).not.toContain(token);
  });
});

describe("the public address", () => {
  it("works with its own cookie, only for https and only from itself", async () => {
    const server = await start({ publicUrl: PUBLIC });
    const headers = { host: "sona.example.com" };
    const response = await logIn(server, headers);
    const cookie = cookieOf(response);

    expect(response.headers["set-cookie"]).toMatch(/^__Host-sona=.*Path=\/; HttpOnly; Secure; SameSite=Lax/);
    expect(await status(server, cookie, headers)).toBe(200);
    expect(await status(server, cookie, { ...headers, origin: PUBLIC })).toBe(200);
    expect(await status(server, cookie, { ...headers, origin: "http://sona.example.com" })).toBe(403);
    expect(await status(server, cookie, { ...headers, origin: "https://example.com" })).toBe(403);
    expect(await status(server, cookie, { ...headers, origin: "null" })).toBe(403);
    expect(await status(server, cookie, { host: "other.example.com" })).toBe(403);
    expect((await logIn(server, { ...headers, origin: "https://example.com" })).statusCode).toBe(403);
  });
});

describe("answers behind the login", () => {
  it("never let a proxy keep a copy", async () => {
    const server = await start();
    const clip = `${"a".repeat(64)}.mp3`;
    writeFileSync(path.join(server.audioDirectory, clip), "0123456789");
    mkdirSync(path.join(server.directory, "renderer/_next/static"), { recursive: true });
    writeFileSync(path.join(server.directory, "renderer/_next/static/app.js"), "code");

    for (const url of ["/", `/audio/${clip}`, "/_next/static/app.js"]) {
      const response = await server.inject({ url });
      expect(response.statusCode, url).toBe(200);
      expect(response.headers["cache-control"], url).toMatch(/private|no-store/);
      expect(response.headers["cache-control"], url).not.toContain("public");
    }
    expect((await server.post("settings/getThemePreference")).headers["cache-control"]).toBe("no-store");
  });
});
