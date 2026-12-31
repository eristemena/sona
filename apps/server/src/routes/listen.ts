import type { FastifyInstance } from "fastify";

import { LINES_IN_ROUND, type BuildClipInput, type BuildRoundInput, type BuildStep } from "@sona/domain/content/build-line";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import { audioUrl } from "./audio.js";
import { askedLanguage, boolean, id, list, nullable, object, oneOf, rpc, text } from "./rpc.js";

export function registerListenRoutes(app: FastifyInstance, { buildLineService }: SonaServices) {
  rpc<BuildRoundInput>(app, "listen/getRound", object({ without: list(id, LINES_IN_ROUND), language: askedLanguage }, ["language"]), (input) => {
    const { lines, ...round } = buildLineService.getRound(input);
    return { ...round, lines: lines.map(({ clip, ...line }) => ({ ...line, clip: clip && toPlayableAudio(clip, audioUrl) })) };
  });
  rpc<BuildClipInput>(
    app,
    "listen/ensureClip",
    object({ blockId: id, korean: text(), speed: oneOf("slow", "normal") }),
    async (input) => toPlayableAudio(await buildLineService.ensureClip(input), audioUrl),
  );
  rpc<BuildStep>(app, "listen/goTo", object({ round: id, line: nullable(id), isShown: boolean }), (input) => buildLineService.goTo(input));
}
