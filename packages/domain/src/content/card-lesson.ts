import type { MeaningLanguage } from './meaning-language.js'
import type { ReviewRating } from './review-card.js'

export const CARD_LESSON_SENTENCES = 10
export const FEWEST_CARD_WORDS = 3
export const MOST_CARD_WORDS = 6
/** A lesson that takes longer than this is not made any more: the server stopped. */
export const CARD_LESSON_LOST_AFTER_MS = 150_000

/** A card that was reviewed, for "From your cards". */
export interface CardWord {
  reviewCardId: string
  /** As it stands on the card. */
  word: string
  meaning: string | null
  /** Of the meaning. */
  language: MeaningLanguage
  lastRating: ReviewRating
}

export interface CardWordChoice {
  /** At most 6, the hard ones first. */
  words: CardWord[]
  /** How many cards the next round would have. */
  nextRoundSize: number
  /** The one that was asked. */
  language: MeaningLanguage
}

export type CardLessonState =
  | { status: 'none' }
  | { status: 'making'; startedAt: number }
  | { status: 'ready'; contentItemId: string }
  | {
      status: 'failed'
      message: string
      /** True when the sentences were not good. False when Claude gave none. */
      canTryAgainNow: boolean
    }

/** The card words of one lesson, and the ones that no sentence has now. */
export interface LessonCards {
  wordCount: number
  missing: string[]
}

export interface ReviewedCard extends CardWord {
  lastReviewedAt: number
}

const HARDEST_FIRST: ReviewRating[] = ['again', 'hard', 'good', 'easy']

const byRatingThenNewest = (left: ReviewedCard, right: ReviewedCard) =>
  HARDEST_FIRST.indexOf(left.lastRating) - HARDEST_FIRST.indexOf(right.lastRating) ||
  right.lastReviewedAt - left.lastReviewedAt

/** The words of the last round come first, then the ones reviewed before it, the newest first. */
export function chooseCardWords(cards: ReviewedCard[], lastRoundStartedAt: number): CardWord[] {
  const isLastRound = ({ lastReviewedAt }: ReviewedCard) => lastReviewedAt >= lastRoundStartedAt
  const lastRound = cards.filter(isLastRound).sort(byRatingThenNewest)
  const before = cards
    .filter((card) => !isLastRound(card))
    .sort((left, right) => right.lastReviewedAt - left.lastReviewedAt)

  return [...lastRound, ...before]
    .slice(0, MOST_CARD_WORDS)
    .sort(byRatingThenNewest)
    .map(({ lastReviewedAt: _, ...word }) => word)
}

/** So many of the card words must be in the sentences, or the lesson is not saved. */
export const fewestWordsInLesson = (asked: number) => (asked >= 5 ? 4 : asked - 1)
