import type { FastifyInstance } from "fastify";

import { LINES_IN_ROUND } from "@sona/domain/content/build-line";
import { MOST_PIECES, type BuiltLine, type ExerciseRoundInput } from "@sona/domain/content/exercise";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import { audioUrl } from "./audio.js";
import { askedLanguage, id, list, nullable, object, oneOf, rpc, text } from "./rpc.js";

const builtLine = object({
  id,
  pieces: list(object({ kind: oneOf("word", "particle"), text: text(200) }), MOST_PIECES + 1),
  form: nullable(text(200)),
});

export function registerBuildRoutes(app: FastifyInstance, { exerciseService }: SonaServices) {
  rpc<ExerciseRoundInput>(
    app,
    "build/getRound",
    object({ without: list(id, LINES_IN_ROUND), language: askedLanguage }),
    async (input) => {
      const { failedChecks, ...round } = await exerciseService.getRound(input);
      if (failedChecks.length > 0) {
        // Only the numbers. The lines and the answers are the learner's own.
        app.log.warn({ failedChecks }, "A line for an exercise did not pass a check.");
      }
      return round;
    },
  );
  rpc<BuiltLine>(app, "build/nextPiece", builtLine, (input) => exerciseService.nextPiece(input));
  rpc<BuiltLine>(app, "build/check", builtLine, (input) => {
    const answer = exerciseService.check(input);
    return answer.kind === "line" && answer.clip
      ? { ...answer, clip: toPlayableAudio(answer.clip, audioUrl) }
      : answer;
  });
}
