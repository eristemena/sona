import type { FastifyInstance } from "fastify";

import { LINES_IN_ROUND } from "@sona/domain/content/build-line";
import {
  MOST_PIECES,
  type BuiltLine,
  type CheckedLine,
  type ExerciseRoundInput,
  type ExerciseStep,
  type LineToCheck,
} from "@sona/domain/content/exercise";
import type { ReadingAudioAsset } from "@sona/domain/content/reading-audio";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import { audioUrl } from "./audio.js";
import { askedLanguage, id, list, nullable, object, oneOf, rpc, text } from "./rpc.js";

const builtLine = {
  id,
  pieces: list(object({ kind: oneOf("word", "particle"), text: text(200) }), MOST_PIECES + 1),
  form: nullable(text(200)),
};

const toPage = (answer: CheckedLine<ReadingAudioAsset>) => ({
  ...answer,
  clip: answer.clip && toPlayableAudio(answer.clip, audioUrl),
});

export function registerBuildRoutes(app: FastifyInstance, { exerciseService }: SonaServices) {
  // Only numbers and a reason of Sona's own list. The lines and the answers are the learner's own.
  exerciseService.log = (problem) => app.log.warn(problem, "Not every line for an exercise could be prepared.");

  rpc<ExerciseRoundInput>(
    app,
    "build/getRound",
    object({ without: list(id, LINES_IN_ROUND), language: askedLanguage }),
    async (input) => {
      const round = await exerciseService.getRound(input);
      return { ...round, answer: round.answer && toPage(round.answer) };
    },
  );
  rpc<BuiltLine>(app, "build/nextPiece", object(builtLine), (input) => exerciseService.nextPiece(input));
  rpc<LineToCheck>(app, "build/check", object({ ...builtLine, round: id }, ["round"]), (input) => {
    const answer = exerciseService.check(input);
    return answer.kind === "line" ? toPage(answer) : answer;
  });
  rpc<ExerciseStep>(app, "build/goTo", object({ round: id, line: nullable(id) }), (input) => exerciseService.goTo(input));
}
