import fastifyStatic from "@fastify/static";
import Fastify, { type FastifyServerOptions } from "fastify";

import type { SonaServices } from "@sona/services/create-services";

import { registerErrorHandler } from "./errors.js";
import { registerAudioRoute } from "./routes/audio.js";
import { registerContentRoutes } from "./routes/content.js";
import { registerReadingRoutes } from "./routes/reading.js";
import { registerReviewRoutes } from "./routes/review.js";
import { registerSettingsRoutes } from "./routes/settings.js";
import { registerShellRoutes } from "./routes/shell.js";
import { registerSecurity } from "./security.js";

export interface BuildAppOptions {
  services: SonaServices;
  rendererDirectory: string;
  audioDirectory: string;
  port: number;
  logger?: FastifyServerOptions["logger"];
}

export async function buildApp(options: BuildAppOptions) {
  const app = Fastify({
    logger: options.logger ?? false,
    bodyLimit: 2 * 1024 * 1024,
    // Refuse wrong input instead of silently changing it.
    ajv: { customOptions: { removeAdditional: false, coerceTypes: false } },
  });

  registerSecurity(app, () => options.port);
  registerErrorHandler(app);
  await app.register(fastifyStatic, { root: options.rendererDirectory });

  registerShellRoutes(app, options.services);
  registerSettingsRoutes(app, options.services);
  registerContentRoutes(app, options.services);
  registerReadingRoutes(app, options.services);
  registerReviewRoutes(app, options.services);
  registerAudioRoute(app, options.audioDirectory);

  return app;
}
