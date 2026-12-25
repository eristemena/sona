import type { FastifyInstance } from "fastify";

import type {
  ClearKnownWordInput,
  CompleteKnownWordOnboardingInput,
  MarkKnownWordInput,
  SubmitReviewRatingInput,
  UpdateReviewCardDetailsInput,
} from "@sona/domain/contracts/content-review";
import { toPlayableAudio } from "@sona/services/content/audio-file";
import type { SonaServices } from "@sona/services/create-services";

import { audioUrl } from "./audio.js";
import { id, integer, list, nullable, number, object, oneOf, rpc, text } from "./rpc.js";

export function registerReviewRoutes(
  app: FastifyInstance,
  {
    dailyReviewService,
    reviewAudioService,
    knownWordService,
    knownWordOnboardingService,
  }: SonaServices,
) {
  // `getQueue` has an optional argument, so `input` may be left out.
  app.post(
    "/api/review/getQueue",
    { schema: { body: object({ input: integer }, ["input"]) } },
    async (request) => ({
      result: dailyReviewService.getQueue(
        (request.body as { input?: number }).input,
      ),
    }),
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
  rpc<SubmitReviewRatingInput>(
    app,
    "review/submitRating",
    object(
      {
        reviewCardId: id,
        rating: oneOf("again", "hard", "good", "easy"),
        expectedDueAt: number,
        sessionCompletion: object({
          startedAt: number,
          cardsReviewed: integer,
        }),
      },
      ["expectedDueAt", "sessionCompletion"],
    ),
    (input) => dailyReviewService.submitRating(input),
  );
  const detail = nullable(text());
  rpc<UpdateReviewCardDetailsInput>(
    app,
    "review/updateCardDetails",
    object({
      reviewCardId: id,
      meaning: detail,
      grammarPattern: detail,
      grammarDetails: detail,
    }),
    (input) => dailyReviewService.updateCardDetails(input),
  );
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
      },
      ["sourceDetail", "reviewCardId"],
    ),
    (input) => knownWordService.markKnownWord(input),
  );
  rpc<ClearKnownWordInput>(
    app,
    "review/clearKnownWord",
    object({ canonicalForm: text(500), reviewCardId: nullable(id) }, [
      "reviewCardId",
    ]),
    (input) => knownWordService.clearKnownWord(input),
  );
}
