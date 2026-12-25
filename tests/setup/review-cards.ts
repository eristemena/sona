import type { ReviewQueueCard } from "../../packages/domain/src/content/review-card.js";

export const reviewCard = (id: string, surface: string, meaning: string): ReviewQueueCard => ({
  front: { id, surface, canonicalForm: surface, dueAt: 1, fsrsState: "Review" },
  back: {
    meaning,
    grammarPattern: null,
    grammarDetails: null,
    romanization: null,
    sentenceContext: null,
    sentenceTranslation: null,
    provenance: { sourceBlockId: "b", sourceContentItemId: "l", sentenceContextHash: "h" },
  },
  activationState: "active",
});

/** The answers of a server with these due cards. A rated or known card is not due any more. */
export function reviewAnswers(cards: ReviewQueueCard[]) {
  let due = [...cards];
  let loaded = 0;
  const saved: Array<{ reviewCardId: string; rating: string }> = [];
  const take = (id: string) => {
    due = due.filter(({ front }) => front.id !== id);
  };

  return {
    saved,
    take,
    answers: {
      "review/getQueue": () => ({
        generatedAt: ++loaded,
        dueCount: due.length,
        sessionLimit: 50,
        cards: due,
      }),
      "review/getKnownWordOnboardingStatus": () => ({ shouldOnboard: false, availableSeedPacks: [] }),
      "review/submitRating": (input: { reviewCardId: string; rating: string }) => {
        saved.push({ reviewCardId: input.reviewCardId, rating: input.rating });
        take(input.reviewCardId);
        return { reviewCardId: input.reviewCardId, scheduledDays: 3 };
      },
      "review/updateCardDetails": (input: { reviewCardId: string; meaning: string }) => {
        due = due.map((card) =>
          card.front.id === input.reviewCardId
            ? { ...card, back: { ...card.back, meaning: input.meaning } }
            : card,
        );
        return { reviewCardId: input.reviewCardId, updatedAt: 1 };
      },
      "review/markKnownWord": (input: { reviewCardId: string }) => {
        take(input.reviewCardId);
        return {};
      },
      "review/clearKnownWord": (input: { reviewCardId: string }) => {
        due = [...cards.filter(({ front }) => front.id === input.reviewCardId), ...due];
        return {};
      },
    } as Record<string, (input: any) => unknown>,
  };
}
