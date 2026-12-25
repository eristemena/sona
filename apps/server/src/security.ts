import type { FastifyInstance } from "fastify";

/**
 * There is no login yet, so only the local page may call the server. The Host
 * check stops DNS rebinding, the Origin check stops other web pages.
 */
export function registerSecurity(app: FastifyInstance, getPort: () => number) {
  app.addHook("onRequest", async (request, reply) => {
    const hosts = [`127.0.0.1:${getPort()}`, `localhost:${getPort()}`];
    const host = request.headers.host ?? "";
    const origin = request.headers.origin;

    if (
      !hosts.includes(host) ||
      (origin !== undefined && !hosts.some((item) => origin === `http://${item}`))
    ) {
      return reply
        .code(403)
        .send({ error: { message: "This request is not allowed." } });
    }
  });

  // Another page can send text/plain without asking the browser first.
  app.removeContentTypeParser("text/plain");
}
