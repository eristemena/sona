import path from "node:path";

import type { FastifyInstance } from "fastify";

/** Address of a stored clip. */
export function audioUrl(stored: string): string {
  return `/audio/${encodeURIComponent(path.basename(stored))}`;
}

export function registerAudioRoute(
  app: FastifyInstance,
  audioDirectory: string,
) {
  app.get<{ Params: { name: string } }>(
    "/audio/:name",
    (request, reply) => {
      const { name } = request.params;

      if (!/^[^./\\][^/\\]*\.mp3$/.test(name)) {
        return reply.callNotFound();
      }

      // Handles range requests, which the player needs to jump inside a clip.
      return reply.sendFile(name, audioDirectory);
    },
  );
}
