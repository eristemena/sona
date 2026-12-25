import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import type { FastifyInstance } from "fastify";

/** Next.js puts small scripts inside its pages. Exactly those are allowed. */
function inlineScriptHashes(rendererDirectory: string): string[] {
  const pages = existsSync(rendererDirectory)
    ? readdirSync(rendererDirectory).filter((name) => name.endsWith(".html"))
    : [];

  return [
    ...new Set(
      pages.flatMap((name) => {
        const html = readFileSync(path.join(rendererDirectory, name), "utf8");
        return [...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
          ([, script]) =>
            `'sha256-${createHash("sha256").update(script!).digest("base64")}'`,
        );
      }),
    ),
  ];
}

export interface SecurityOptions {
  port: number;
  publicUrl: URL | null;
  rendererDirectory: string;
}

/**
 * The Host check stops DNS rebinding, the Origin check stops other web pages.
 * The headers stop the page from loading or being shown in anything else.
 */
export function registerSecurity(
  app: FastifyInstance,
  { port, publicUrl, rendererDirectory }: SecurityOptions,
) {
  const origins = new Map([
    [`127.0.0.1:${port}`, `http://127.0.0.1:${port}`],
    [`localhost:${port}`, `http://localhost:${port}`],
    ...(publicUrl ? [[publicUrl.host, publicUrl.origin] as const] : []),
  ]);
  const headers = {
    "content-security-policy": [
      "default-src 'self'",
      `script-src 'self' ${inlineScriptHashes(rendererDirectory).join(" ")}`.trim(),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
      "media-src 'self' data:",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
    "x-content-type-options": "nosniff",
    "x-frame-options": "DENY",
    "referrer-policy": "no-referrer",
    // A proxy such as Cloudflare must never keep an answer for somebody else.
    "cache-control": "no-store",
  };

  app.addHook("onRequest", async (request, reply) => {
    reply.headers(headers);

    const origin = request.headers.origin;
    const expected = origins.get(request.headers.host ?? "");
    if (!expected || (origin !== undefined && origin !== expected)) {
      return reply
        .code(403)
        .send({ error: { message: "This request is not allowed." } });
    }
  });

  // Another page can send text/plain without asking the browser first.
  app.removeContentTypeParser("text/plain");
}
