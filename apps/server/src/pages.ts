import { readFile } from "node:fs/promises";
import path from "node:path";

import type { FastifyInstance } from "fastify";

// The pages of the app, as in apps/renderer/lib/address.ts. The whole address must match, so it can
// never lead to another website.
const NAMED_PAGE =
  /^\/(library(\/add(\/(practice|cards|text|song|web-page|subtitles))?)?|lessons\/[\w.~!*'()%-]{1,500}(\/edit|\?line=[1-9]\d{0,4})?|review|listen|build|settings)\/?(\?show=(articles|subtitles|generated|songs))?$/;

export const isPageWithName = (url: string) => NAMED_PAGE.test(url);
export const isPage = (url: string) => url === "/" || isPageWithName(url);

/** A file has a dot in its name, and calls and clips have their own addresses. */
const looksLikePage = (url: string) =>
  !/^\/(api|audio|login|_next|fonts)(\/|$)/.test(url) && !/\.[^/]*$/.test(url);

/** Every page is the same file. The app reads the address and shows the right one. */
export function registerPages(app: FastifyInstance, rendererDirectory: string) {
  app.setNotFoundHandler(async (request, reply) => {
    const pathname = request.url.split("?")[0]!;
    const isRead = request.method === "GET" || request.method === "HEAD";
    const isKnown = isPageWithName(pathname);

    if (!isRead || !(isKnown || (looksLikePage(pathname) && request.headers.accept?.includes("text/html")))) {
      return reply.code(404).send({ error: { message: "This address does not exist in Sona." } });
    }

    const html = await readFile(path.join(rendererDirectory, "index.html"));
    // The app says it too, with a way back.
    return reply.code(isKnown ? 200 : 404).type("text/html; charset=utf-8").send(html);
  });
}
