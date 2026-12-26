import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

import { AttemptCounter, describeWait } from "@sona/services/limits/attempt-counter";

import { isPage, isPageWithName } from "./pages.js";
import { checkPassword } from "./password.js";
import { object, text } from "./routes/rpc.js";
import { LOGIN_DAYS, type SessionStore } from "./sessions.js";
import { isPublicRequest, visitorKey } from "./visitor.js";

declare module "fastify" {
  interface FastifyContextConfig {
    /** Works without a login. Everything else is refused. */
    open?: boolean;
  }
}

const MINUTE = 60 * 1000;
const OPEN = { config: { open: true } };
const LOGIN_FILES = [
  { url: "/login", file: "../login/index.html", type: "text/html; charset=utf-8" },
  { url: "/login/style.css", file: "../login/style.css", type: "text/css; charset=utf-8" },
  { url: "/login/login.js", file: "../login/login.js", type: "text/javascript; charset=utf-8" },
  { url: "/login/font.woff2", file: "../login/font.woff2", type: "font/woff2" },
  { url: "/login/sona-mark.svg", file: "../login/sona-mark.svg", type: "image/svg+xml" },
  { url: "/login/sona-mark-dark.svg", file: "../login/sona-mark-dark.svg", type: "image/svg+xml" },
  // The icons of the browser tab and the home screen, for the app too. Each file has its own address.
  { url: "/favicon.svg", file: "../login/favicon.svg", type: "image/svg+xml" },
  { url: "/favicon.ico", file: "../login/favicon.ico", type: "image/x-icon" },
  { url: "/apple-touch-icon.png", file: "../login/apple-touch-icon.png", type: "image/png" },
  { url: "/icon-192.png", file: "../login/icon-192.png", type: "image/png" },
  { url: "/icon-512.png", file: "../login/icon-512.png", type: "image/png" },
  { url: "/icon-maskable-512.png", file: "../login/icon-maskable-512.png", type: "image/png" },
  { url: "/manifest.webmanifest", file: "../login/manifest.webmanifest", type: "application/manifest+json" },
];

export interface LoginOptions {
  sessions: SessionStore;
  passwordHash: string;
  publicUrl: URL | null;
  now?: (() => number) | undefined;
}

export function registerLogin(
  app: FastifyInstance,
  { sessions, passwordHash, publicUrl, now }: LoginOptions,
) {
  const perVisitor = new AttemptCounter([{ max: 5, windowMs: 15 * MINUTE, fullWait: true }], now);
  const everyone = new AttemptCounter([{ max: 50, windowMs: 60 * MINUTE }], now);

  // A `__Host-` cookie can only be set by this exact address, over https.
  const cookieName = (request: FastifyRequest) =>
    isPublicRequest(request, publicUrl) ? "__Host-sona" : "sona";
  const cookieOptions = (request: FastifyRequest) => ({
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isPublicRequest(request, publicUrl),
  });
  const token = (request: FastifyRequest) => request.cookies[cookieName(request)];
  const giveCookie = (request: FastifyRequest, reply: FastifyReply, value: string) =>
    reply.setCookie(cookieName(request), value, {
      ...cookieOptions(request),
      maxAge: LOGIN_DAYS * 24 * 60 * 60,
    });

  // Runs before the body is read, for every route and for addresses that do not exist.
  app.addHook("onRequest", async (request, reply) => {
    if (request.routeOptions.config?.open) {
      return;
    }

    const { valid, renewed } = sessions.check(token(request));
    if (valid) {
      if (renewed) {
        giveCookie(request, reply, token(request)!);
      }
      return;
    }

    reply.header("cache-control", "no-store");
    if (request.method === "GET" && request.headers.accept?.includes("text/html")) {
      // The login page sends the visitor on to the page that they wanted.
      return reply.redirect(
        isPageWithName(request.url) ? `/login?to=${encodeURIComponent(request.url)}` : "/login",
        303,
      );
    }
    return reply.code(401).send({ error: { message: "Log in to Sona first." } });
  });

  for (const { url, file, type } of LOGIN_FILES) {
    const content = readFileSync(fileURLToPath(new URL(file, import.meta.url)));

    app.get(url, OPEN, (request, reply) => {
      if (url === "/login" && sessions.check(token(request)).valid) {
        // Anybody can write a link with `to`. Only a page of Sona counts.
        const { to } = request.query as { to?: unknown };
        return reply.redirect(typeof to === "string" && isPage(to) ? to : "/", 303);
      }
      if (url === "/login/font.woff2") {
        reply.header("cache-control", "public, max-age=604800");
      } else if (url === "/manifest.webmanifest") {
        reply.header("cache-control", "no-cache");
      } else if (!url.startsWith("/login")) {
        reply.header("cache-control", "public, max-age=86400");
      }
      return reply.type(type).send(content);
    });
  }

  app.post<{ Body: { password: string } }>(
    "/api/login",
    { ...OPEN, bodyLimit: 8 * 1024, schema: { body: object({ password: text(1_000) }) } },
    async (request, reply) => {
      const visitor = visitorKey(request, publicUrl);
      const waitMs = Math.max(perVisitor.waitMs(visitor), everyone.waitMs("all"));

      if (waitMs > 0) {
        return reply
          .code(429)
          .header("retry-after", Math.ceil(waitMs / 1000))
          .send({
            error: {
              message: `Too many wrong passwords. Try again in ${describeWait(waitMs)}.`,
            },
          });
      }

      // Counted first, so many tries at the same moment do not get past the limit.
      perVisitor.add(visitor);
      everyone.add("all");

      if (!(await checkPassword(request.body.password, passwordHash))) {
        request.log.warn({ visitor }, "wrong password");
        return reply.code(401).send({ error: { message: "That password is not right." } });
      }

      perVisitor.giveBack(visitor);
      everyone.giveBack("all");
      giveCookie(request, reply, sessions.create());
      return { result: { ok: true } };
    },
  );

  app.post("/api/logout", { schema: { body: object({}) } }, async (request, reply) => {
    sessions.end(token(request));
    reply.clearCookie(cookieName(request), cookieOptions(request));
    return { result: { ok: true } };
  });
}
