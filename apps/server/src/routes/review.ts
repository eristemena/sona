import type { FastifyInstance } from "fastify";

import type {
  ClearKnownWordInput,
  CompleteKnownWordOnboardingInput,
  MarkKnownWordInput,
  RoundEnd,
  SubmitReviewRatingInput,
  UndoReviewRatingInput,
  UpdateReviewCardDetailsInput,
} from "@sona/domain/contracts/content-review";
import type { AskedLanguage, MeaningLanguage } from "@sona/domain/content/meaning-language";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import { audioUrl } from "./audio.js";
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

export function registerReviewRoutes(
  app: FastifyInstance,
  {
    cardKindService,
    cardTextService,
    dailyReviewService,
    reviewAudioService,
    knownWordService,
    knownWordOnboardingService,
  }: SonaServices,
) {
  // Without `input`, or with only the number: a page from before Indonesian, that is still open.
  app.post(
    "/api/review/getQueue",
    { schema: { body: object({ input: { anyOf: [integer, object({ limit: integer, language: askedLanguage }, ["limit"])] } }, ["input"]) } },
    async (request) => {
      const { input } = request.body as { input?: number | { limit?: number; language: AskedLanguage } };
      return {
        result:
          typeof input === "object"
            ? dailyReviewService.getQueue(input.limit, input.language)
            : dailyReviewService.getQueue(input),
      };
    },
  );
  rpc<{ reviewCardId: string }>(
    app,
    "review/ensureSentenceAudio",
    object({ reviewCardId: id }),
    async (input) =>
      toPlayableAudio(
        await reviewAudioService.ensureSentenceAudio(input),
        audioUrl,
      ),
  );
  const roundEnd = object({ startedAt: number, cardsReviewed: integer });
  rpc<SubmitReviewRatingInput>(
    app,
    "review/submitRating",
    object(
      {
        reviewCardId: id,
        rating: oneOf("again", "hard", "good", "easy"),
        expectedDueAt: number,
        sessionCompletion: roundEnd,
      },
      ["expectedDueAt", "sessionCompletion"],
    ),
    (input) => dailyReviewService.submitRating(input),
  );
  rpc<UndoReviewRatingInput>(
    app,
    "review/undoRating",
    object({ reviewCardId: id, ratingId: id, studySessionId: id }, ["studySessionId"]),
    (input) => dailyReviewService.undoRating(input),
  );
  rpc<RoundEnd>(app, "review/endRound", roundEnd, (input) => dailyReviewService.endRound(input));
  const detail = nullable(text());
  rpc<UpdateReviewCardDetailsInput>(
    app,
    "review/updateCardDetails",
    object(
      {
        reviewCardId: id,
        meaning: detail,
        grammarPattern: detail,
        grammarDetails: detail,
        language: meaningLanguage,
      },
      ["language"],
    ),
    (input) => dailyReviewService.updateCardDetails(input),
  );
  rpc(app, "review/getCardTexts", null, () => cardTextService.getSnapshot());
  rpc<MeaningLanguage>(app, "review/startCardTexts", meaningLanguage, (language) => cardTextService.start(language));
  rpc(app, "review/closeCardTexts", null, () => cardTextService.close());
  rpc(app, "review/getCardKinds", null, () => cardKindService.getSnapshot());
  rpc(app, "review/startCardKinds", null, () => cardKindService.start());
  rpc(app, "review/closeCardKinds", null, () => cardKindService.close());
  rpc(app, "review/getKnownWordOnboardingStatus", null, () =>
    knownWordOnboardingService.getStatus(),
  );
  rpc<CompleteKnownWordOnboardingInput>(
    app,
    "review/completeKnownWordOnboarding",
    object({
      seedPackId: id,
      selectedWords: list({ type: "object" }, 5_000),
    }),
    (input) => knownWordOnboardingService.complete(input),
  );
  rpc<MarkKnownWordInput>(
    app,
    "review/markKnownWord",
    object(
      {
        canonicalForm: text(500),
        surface: text(500),
        source: text(100),
        sourceDetail: nullable(text()),
        reviewCardId: nullable(id),
        sessionCompletion: roundEnd,
      },
      ["sourceDetail", "reviewCardId", "sessionCompletion"],
    ),
    (input) => knownWordService.markKnownWord(input),
  );
  rpc<ClearKnownWordInput>(
    app,
    "review/clearKnownWord",
    object({ canonicalForm: text(500), reviewCardId: nullable(id), studySessionId: id }, [
      "reviewCardId",
      "studySessionId",
    ]),
    (input) => knownWordService.clearKnownWord(input),
  );
}
