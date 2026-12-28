import type { FastifyInstance } from "fastify";

import type {
  AddToDeckInput,
  ExposureLogInput,
  GrammarExplanationInput,
  SaveReadingProgressInput,
  WordAudioInput,
  WordLookupInput,
} from "@sona/domain/contracts/content-reading";
import type { AskedLanguage, MeaningLanguage } from "@sona/domain/content/meaning-language";
import type { WordStudyStatusInput } from "@sona/domain/contracts/content-review";
import type { SpeechSpeed } from "@sona/domain/settings/study-preferences";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import {
  askedLanguage,
  id,
  integer,
  list,
  meaningLanguage,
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
  language: meaningLanguage,
};

export function registerReadingRoutes(
  app: FastifyInstance,
  { readingSessionService, knownWordService, lineBreakdownService, lineTextService }: SonaServices,
) {
  rpc<string | { contentItemId: string; language: AskedLanguage }>(
    app,
    "reading/getReadingSession",
    // Only the name of the lesson: a page from before Indonesian, that is still open.
    { anyOf: [id, object({ contentItemId: id, language: askedLanguage })] },
    (input) =>
      typeof input === "string"
        ? readingSessionService.getReadingSession(input)
        : readingSessionService.getReadingSession(input.contentItemId, input.language),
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
  rpc<{ blockId: string; language: MeaningLanguage }>(
    app,
    "reading/ensureLineText",
    object({ blockId: id, language: meaningLanguage }),
    ({ blockId, language }) => lineTextService.ensure(blockId, language),
  );
  rpc<{ blockId: string; language: MeaningLanguage; again: boolean }>(
    app,
    "reading/ensureBreakdown",
    object({ blockId: id, language: meaningLanguage, again: { type: "boolean" } }),
    ({ again, blockId, language }) => lineBreakdownService.ensure(blockId, language, again),
  );
  // The name from before Indonesian, for a page that is still open.
  rpc<string>(app, "reading/ensureLineEnglish", id, async (blockId) =>
    (await lineTextService.ensure(blockId, "en")).map(({ text, ...line }) => ({ ...line, english: text })),
  );
  rpc<WordLookupInput>(app, "reading/lookupWord", object(lookup, ["language"]), (input) =>
    readingSessionService.lookupWord(input),
  );
  rpc<WordLookupInput>(app, "reading/ensureWordType", object(lookup, ["language"]), (input) =>
    readingSessionService.ensureWordType(input),
  );
  rpc<GrammarExplanationInput>(
    app,
    "reading/explainGrammar",
    object({ ...lookup, canonicalForm: text(500) }, ["canonicalForm", "language"]),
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
        language: meaningLanguage,
      },
      [
        "meaning",
        "grammarPattern",
        "grammarDetails",
        "romanization",
        "sentenceTranslation",
        "language",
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
