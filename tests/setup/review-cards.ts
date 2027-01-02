import { vi } from "vitest";

import type { HomeDashboardSnapshot } from "../../packages/domain/src/content/home-dashboard.js";
import type { ReviewQueueCard } from "../../packages/domain/src/content/review-card.js";

export const reviewCard = (id: string, surface: string, meaning: string): ReviewQueueCard => ({
  front: { id, surface, canonicalForm: surface, dueAt: 1, fsrsState: "Review" },
  back: {
    language: "en",
    meaning,
    grammarPattern: null,
    grammarDetails: null,
    wordType: null,
    romanization: null,
    sentenceContext: null,
    sentenceTranslation: null,
    provenance: { sourceBlockId: "b", sourceContentItemId: "l", sentenceContextHash: "h" },
    lessonTitle: "At the bakery",
  },
  activationState: "active",
});

/** What the page around Review does. */
export const reviewCalls = () => ({
  onAddLesson: vi.fn(),
  onMakeLesson: vi.fn(),
  onRead: vi.fn(),
  onRoundOpenChange: vi.fn(),
  onStop: vi.fn(),
});

export const pretendLesson = {
  contentItemId: "l",
  title: "At the bakery",
  sentence: "빵 주세요",
  sentenceNumber: 7,
  sentenceCount: 30,
  isFinished: false,
  isSong: false,
};

/** The answers of a server with these due cards. A rated or known card is not due any more. */
export function reviewAnswers(cards: ReviewQueueCard[], roundSize = 5) {
  let due = [...cards];
  let loaded = 0;
  const saved: Array<{ reviewCardId: string; rating: string }> = [];
  const undone: Array<{ reviewCardId: string; ratingId: string }> = [];
  /** The card is due again. */
  const giveBack = (card: ReviewQueueCard) => {
    due = [...due, card];
  };
  const take = (id: string) => {
    due = due.filter(({ front }) => front.id !== id);
  };

  return {
    saved,
    undone,
    giveBack,
    take,
    answers: {
      "review/getQueue": () => ({
        generatedAt: ++loaded,
        dueCount: due.length,
        roundSize,
        language: "en",
        cards: due,
      }),
      "shell/getHomeDashboard": (): HomeDashboardSnapshot => ({
        generatedAt: 1,
        dueCount: due.length,
        roundSize,
        firstCard: due[0] ?? null,
        recentVocabulary: [],
        lesson: pretendLesson,
        hasLinesToBuild: false,
        hasMeaningsToBuild: false,
        studyDays: { today: "2026-12-25", thisMonth: ["2026-12-25"], last: "2026-08-29", total: 14 },
      }),
      "review/getKnownWordOnboardingStatus": () => ({ shouldOnboard: false, availableSeedPacks: [] }),
      "review/submitRating": (input: { reviewCardId: string; rating: string }) => {
        saved.push({ reviewCardId: input.reviewCardId, rating: input.rating });
        take(input.reviewCardId);
        return { reviewCardId: input.reviewCardId, scheduledDays: 3, ratingId: `rating-${saved.length}` };
      },
      "review/undoRating": (input: { reviewCardId: string; ratingId: string }) => {
        undone.push(input);
        take(input.reviewCardId);
        due = [...cards.filter(({ front }) => front.id === input.reviewCardId), ...due];
        return { reviewCardId: input.reviewCardId, dueAt: 1 };
      },
      "review/endRound": () => ({ studySessionId: "end" }),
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
