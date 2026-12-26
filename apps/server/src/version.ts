import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import type { FastifyInstance } from "fastify";

/** The mark that the build wrote in the page. It is another one after every build. */
function readVersion(rendererDirectory: string): string | null {
  const page = path.join(rendererDirectory, "index.html");
  return existsSync(page)
    ? (/<meta name="sona-version" content="([\w-]+)"/.exec(readFileSync(page, "utf8"))?.[1] ?? null)
    : null;
}

/**
 * Each answer of the app says the version of the server, so an open page can see that it is old.
 * Call it after `registerLogin`: a visitor without a login is refused before this.
 */
export function registerVersion(app: FastifyInstance, rendererDirectory: string) {
  const version = readVersion(rendererDirectory);
  if (!version) {
    return;
  }

  app.addHook("onRequest", async (request, reply) => {
    if (request.url.startsWith("/api/") && !request.routeOptions.config?.open) {
      reply.header("x-sona-version", version);
    }
  });
}
