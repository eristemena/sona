import fastifyCookie from "@fastify/cookie";
import fastifyStatic from "@fastify/static";
import type Database from "better-sqlite3";
import Fastify, { type FastifyServerOptions } from "fastify";

import type { SonaServices } from "@sona/services/create-services";

import type { ServerConfig } from "./config.js";
import { registerErrorHandler } from "./errors.js";
import { registerLogin } from "./login.js";
import { registerPages } from "./pages.js";
import { passwordId } from "./password.js";
import { registerAudioRoute } from "./routes/audio.js";
import { registerBuildRoutes } from "./routes/build.js";
import { registerContentRoutes } from "./routes/content.js";
import { registerListenRoutes } from "./routes/listen.js";
import { registerReadingRoutes } from "./routes/reading.js";
import { registerReviewRoutes } from "./routes/review.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerShellRoutes } from "./routes/shell.js";
import { registerSecurity } from "./security.js";
import { SessionStore } from "./sessions.js";
import { registerVersion } from "./version.js";

export interface BuildAppOptions {
  services: SonaServices;
  database: Database.Database;
  config: Pick<ServerConfig, "passwordHash" | "publicUrl">;
  rendererDirectory: string;
  audioDirectory: string;
  port: number;
  logger?: FastifyServerOptions["logger"];
  now?: () => number;
}

export async function buildApp(options: BuildAppOptions) {
  const { config, now, port, rendererDirectory } = options;
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 2 * 1024 * 1024,
    // Old desktop clips have names of 130 characters. The normal limit is 100.
    routerOptions: { maxParamLength: 1_000 },
    // Refuse wrong input instead of silently changing it.
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });

  registerSecurity(app, { port, publicUrl: config.publicUrl, rendererDirectory });
  registerErrorHandler(app);
  await app.register(fastifyCookie);
  registerLogin(app, {
    sessions: new SessionStore(options.database, passwordId(config.passwordHash), now),
    passwordHash: config.passwordHash,
    publicUrl: config.publicUrl,
    now,
  });
  registerVersion(app, rendererDirectory);
  await app.register(fastifyStatic, {
    root: rendererDirectory,
    cacheControl: false,
    setHeaders: (reply, file) => {
      // Pages keep `no-store`.
      if (file.includes("/_next/static/")) {
        // The name changes with the content.
        reply.header("cache-control", "private, max-age=31536000, immutable");
      } else if (/\.(woff2|mp3)$|\/fonts\/fonts\.css$/.test(file)) {
        reply.header("cache-control", "private, max-age=604800");
      }
    },
  });

  registerPages(app, rendererDirectory);
  registerShellRoutes(app, options.services);
  registerSettingsRoutes(app, options.services);
  registerContentRoutes(app, options.services);
  registerReadingRoutes(app, options.services);
  registerReviewRoutes(app, options.services);
  registerListenRoutes(app, options.services);
  registerBuildRoutes(app, options.services);
  registerAudioRoute(app, options.audioDirectory);

  return app;
}
