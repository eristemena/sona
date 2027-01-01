import type { FastifyError, FastifyInstance } from "fastify";

import { CardWordsChangedError } from "@sona/services/content/card-lesson-service";
import { ContentDeleteRefusedError, SongRefusedError } from "@sona/services/content/content-actions";
import { ReviewAlreadyRecordedError, ReviewCardGoneError, UndoRefusedError } from "@sona/services/content/daily-review-service";
import { PaidLimitError } from "@sona/services/limits/paid-limit";
import { ClaudeError } from "@sona/services/providers/claude-error";

/** Answers with plain words. Paths, keys and program details stay in the log. */
export function registerErrorHandler(app: FastifyInstance) {
  app.setErrorHandler((error: FastifyError, request, reply) => {
    const send = (status: number, message: string) =>
      reply.code(status).send({ error: { message } });

    if (
      error instanceof CardWordsChangedError ||
      error instanceof ReviewAlreadyRecordedError ||
      error instanceof UndoRefusedError ||
      error instanceof ContentDeleteRefusedError ||
      error instanceof SongRefusedError
    ) {
      return send(409, error.message);
    }

    if (error instanceof ReviewCardGoneError) {
      return send(404, error.message);
    }

    if (error instanceof PaidLimitError) {
      return send(429, error.message);
    }

    if (error instanceof ClaudeError) {
      if (error.failedCheck !== undefined) {
        // Only the number and a name of Sona's own list. The line and the answer are the learner's own.
        const { failedCheck, refusedFact } = error;
        request.log.warn({ failedCheck, refusedFact }, "A breakdown did not pass a check.");
      }
      return send(424, error.message);
    }

    if (error.statusCode === 413) {
      return send(413, "That is too large to send to Sona.");
    }

    if (error.statusCode !== undefined && error.statusCode < 500) {
      return send(error.statusCode, "Sona received input it cannot use.");
    }

    request.log.error(error);

    if (/was not found|no longer available/i.test(error.message)) {
      return send(404, "That item was not found. Reload the page.");
    }

    return send(500, "Something went wrong in Sona.");
  });
}
