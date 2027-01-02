import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  addAddress,
  lessonKey,
  libraryAddress,
  readPage,
} from "../../apps/renderer/lib/address.js";
import { isPage } from "../../apps/server/src/pages.js";
import { createTestServer, HOST, TEST_PASSWORD } from "../setup/web-server.js";

const PAGE = { accept: "text/html,application/xhtml+xml" };
const LESSON = lessonKey("article:article-paste%3A1798251867642:1798251867642");
const PAGES = [
  libraryAddress(),
  libraryAddress("article"),
  libraryAddress("srt"),
  libraryAddress("generated"),
  libraryAddress("song"),
  addAddress(),
  addAddress("sentences"),
  addAddress("text"),
  addAddress("song"),
  addAddress("web"),
  addAddress("file"),
  `/lessons/${LESSON}`,
  `/lessons/${LESSON}/edit`,
  `/lessons/${LESSON}?line=24`,
  `/lessons/${lessonKey("an id: with (all) kinds/of 글!'*~")}`,
  "/review",
  "/listen",
  "/build",
  "/settings",
];
const OTHER_SITES = [
  "//evil.test",
  "//evil.test/library",
  "/\\evil.test",
  "https://evil.test/library",
  "/library@evil.test",
  "/library/../..//evil.test",
  "/lessons/..//evil.test",
  "/library?show=articles&next=//evil.test",
  "/library\n//evil.test",
  "javascript:alert(1)",
  "/login",
  "/api/logout",
  "",
];

let server: Awaited<ReturnType<typeof createTestServer>>;
beforeAll(async () => {
  server = await createTestServer();
});
afterAll(() => server.close());

const get = (url: string, headers: Record<string, string> = PAGE) => server.inject({ url, headers });
const getLoggedOut = (url: string) => server.app.inject({ url, headers: { host: HOST, ...PAGE } });

describe("a page of Sona", () => {
  it.each(["/", ...PAGES])("%s opens, and the app and the server both know it", async (url) => {
    expect(readPage(url).name).not.toBe("unknown");
    expect(isPage(url)).toBe(true);

    const response = await get(url);
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toBe("text/html; charset=utf-8");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers["content-security-policy"]).toContain("default-src 'self'");
    expect(response.body).toBe("<h1>Sona</h1>");
  });

  it.each(["/lessen", "/library/new", "/lessons", "/lessons/1/2", "/review/1", "/listen/1", "/build/1", "/settings/voice"])(
    "%s does not exist: an error, and the app says it",
    async (url) => {
      expect(readPage(url).name).toBe("unknown");
      const response = await get(url);
      expect(response.statusCode).toBe(404);
      expect(response.body).toBe("<h1>Sona</h1>");
    },
  );

  it.each(["/api/nothing", "/api", "/audio/nothing.mp3", "/_next/static/old.js", "/fonts/none", "/library.json"])(
    "%s is not a page and stays an error",
    async (url) => {
      const response = await get(url);
      expect(response.statusCode).toBe(404);
      expect(response.body).not.toContain("<h1>");
    },
  );

  it("nothing else than reading opens a page", async () => {
    const response = await server.inject({ method: "POST", url: "/library", headers: PAGE, payload: {} });
    expect(response.statusCode).toBe(404);
    expect(response.json()).toEqual({ error: { message: "This address does not exist in Sona." } });
  });
});

describe("the page after the login", () => {
  it.each(PAGES)("%s comes back", async (url) => {
    const first = await getLoggedOut(url);
    expect(first.statusCode).toBe(303);
    expect(first.headers.location).toBe(`/login?to=${encodeURIComponent(url)}`);

    const login = await server.app.inject({
      method: "POST",
      url: "/api/login",
      headers: { host: HOST },
      payload: { password: TEST_PASSWORD },
    });
    expect(login.statusCode).toBe(200);
    // The login page loads its own address again.
    const second = await get(String(first.headers.location));
    expect(second.statusCode).toBe(303);
    expect(second.headers.location).toBe(url);
  });

  it.each(["/", "/lessen", "/api/nothing"])("%s goes to the login alone, and then to Today", async (url) => {
    expect((await getLoggedOut(url)).headers.location).toBe("/login");
    expect((await get("/login")).headers.location).toBe("/");
  });

  it.each(OTHER_SITES)("is never %j", async (to) => {
    expect((await get(`/login?to=${encodeURIComponent(to)}`)).headers.location).toBe("/");
    expect((await get(`/login?to=/library&to=${encodeURIComponent(to)}`)).headers.location).toBe("/");
  });
});
