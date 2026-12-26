import type { FastifyInstance } from "fastify";

import type {
  AddToDeckInput,
  ExposureLogInput,
  GrammarExplanationInput,
  SaveReadingProgressInput,
  WordAudioInput,
  WordLookupInput,
} from "@sona/domain/contracts/content-reading";
import type { WordStudyStatusInput } from "@sona/domain/contracts/content-review";
import type { SpeechSpeed } from "@sona/domain/settings/study-preferences";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import {
  id,
  integer,
  list,
  nullable,
  number,
  object,
  oneOf,
  rpc,
  text,
} from "./rpc.js";
import { audioUrl } from "./audio.js";

const lookup = {
  blockId: id,
  token: text(500),
  tokenIndex: integer,
  sentenceContext: text(),
};

export function registerReadingRoutes(
  app: FastifyInstance,
  { readingSessionService, knownWordService, lineEnglishService }: SonaServices,
) {
  rpc<string>(app, "reading/getReadingSession", id, (contentItemId) =>
    readingSessionService.getReadingSession(contentItemId),
  );
  rpc<string | { blockId: string; speed: SpeechSpeed }>(
    app,
    "reading/ensureBlockAudio",
    // Only the name of the sentence: a page from before the slow voice, that is still open.
    { anyOf: [id, object({ blockId: id, speed: oneOf("slow", "normal") })] },
    async (input) => {
      const { blockId, speed } =
        typeof input === "string" ? { blockId: input, speed: "normal" as const } : input;
      return toPlayableAudio(
        await readingSessionService.ensureBlockAudio(blockId, speed),
        audioUrl,
      );
    },
  );
  rpc<WordAudioInput>(
    app,
    "reading/ensureWordAudio",
    object({ blockId: id, tokenIndex: integer }),
    async (input) =>
      toPlayableAudio(await readingSessionService.ensureWordAudio(input), audioUrl),
  );
  rpc<string>(app, "reading/ensureLineEnglish", id, (blockId) => lineEnglishService.ensure(blockId));
  rpc<WordLookupInput>(app, "reading/lookupWord", object(lookup), (input) =>
    readingSessionService.lookupWord(input),
  );
  rpc<GrammarExplanationInput>(
    app,
    "reading/explainGrammar",
    object({ ...lookup, canonicalForm: text(500) }, ["canonicalForm"]),
    (input) => readingSessionService.explainGrammar(input),
  );
  const detail = nullable(text());
  rpc<AddToDeckInput>(
    app,
    "reading/addToDeck",
    object(
      {
        blockId: id,
        token: text(500),
        canonicalForm: text(500),
        sentenceContext: text(),
        meaning: detail,
        grammarPattern: detail,
        grammarDetails: detail,
        romanization: detail,
        sentenceTranslation: detail,
      },
      [
        "meaning",
        "grammarPattern",
        "grammarDetails",
        "romanization",
        "sentenceTranslation",
      ],
    ),
    (input) => readingSessionService.addToDeck(input),
  );
  rpc<WordStudyStatusInput>(
    app,
    "reading/getWordStudyStatus",
    object({ canonicalForm: text(500), surface: text(500), blockId: id }, ["blockId"]),
    (input) => knownWordService.getWordStudyStatus(input),
  );
  rpc<SaveReadingProgressInput>(
    app,
    "reading/saveReadingProgress",
    object({
      contentItemId: id,
      activeBlockId: nullable(id),
      playbackState: oneOf("idle", "buffering", "playing", "paused", "ended"),
      playbackRate: number,
      currentTimeMs: number,
      highlightedTokenIndex: nullable(integer),
    }),
    (input) => readingSessionService.saveReadingProgress(input),
  );
  rpc<ExposureLogInput>(
    app,
    "reading/flushExposureLog",
    object({
      entries: list(
        object({ blockId: id, token: text(500), seenAt: number }),
        5_000,
      ),
    }),
    (input) => readingSessionService.flushExposureLog(input),
  );
}
