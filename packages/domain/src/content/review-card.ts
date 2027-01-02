import { Rating, State, createEmptyCard } from "ts-fsrs";

import type { MeaningLanguage } from "./meaning-language.js";
import type { WordType } from "./word-type.js";

export type AddToDeckDisposition = "created" | "duplicate-blocked" | "deferred";
export type ReviewCardActivationState =
  | "active"
  | "deferred"
  | "duplicate-blocked"
  | "known";
export type ReviewRating = "again" | "hard" | "good" | "easy";

export interface ReviewCardProvenance {
  sourceBlockId: string;
  sourceContentItemId: string;
  sentenceContextHash: string;
}

export interface ReviewCardFront {
  id: string;
  surface: string;
  canonicalForm: string;
  dueAt: number;
  fsrsState: string;
}

export interface ReviewCardBack {
  /** Of all its texts. Not the one of the queue when the card has no meaning there. */
  language: MeaningLanguage;
  meaning: string | null;
  grammarPattern: string | null;
  grammarDetails: string | null;
  wordType: WordType | null;
  romanization: string | null;
  sentenceContext: string | null;
  sentenceTranslation: string | null;
  provenance: ReviewCardProvenance;
  /** The lesson the word comes from. */
  lessonTitle: string | null;
}

export interface ReviewQueueCard {
  front: ReviewCardFront;
  back: ReviewCardBack;
  activationState: ReviewCardActivationState;
}

export interface ReviewQueueSnapshot {
  generatedAt: number;
  /** The one that was asked. */
  language: MeaningLanguage;
  dueCount: number;
  /** How many cards a round has. */
  roundSize: number;
  cards: ReviewQueueCard[];
}

/** The end of a round, as the page knows it. */
export interface RoundEnd {
  /** The server knows a round by this. */
  startedAt: number;
  /** Only the rated ones. */
  cardsReviewed: number;
}

export interface RoundEndResult {
  /** For Undo. Null when no card was rated since the start. */
  studySessionId: string | null;
}

export interface SubmitReviewRatingInput {
  reviewCardId: string;
  rating: ReviewRating;
  /** Due time of the card as the screen saw it. A different value means it was already reviewed. */
  expectedDueAt?: number;
  /** With the last card of a round. */
  sessionCompletion?: RoundEnd;
}

export interface SubmitReviewRatingResult {
  /** For Undo. A server from before Undo does not give it. */
  ratingId?: string;
  reviewCardId: string;
  rating: ReviewRating;
  fsrsGrade: 1 | 2 | 3 | 4;
  reviewedAt: number;
  nextDueAt: number;
  fsrsState: string;
  scheduledDays: number;
}

export interface UndoReviewRatingInput {
  reviewCardId: string;
  ratingId: string;
  /** The end of the round, when it was not saved with this rating. */
  studySessionId?: string;
}

export interface UndoReviewRatingResult {
  reviewCardId: string;
  /** As before the rating. */
  dueAt: number;
}

export interface UpdateReviewCardDetailsInput {
  reviewCardId: string;
  meaning: string | null;
  grammarPattern: string | null;
  grammarDetails: string | null;
  /** Of these texts. Without it: a page from before Indonesian, so English. */
  language?: MeaningLanguage;
}

export interface UpdateReviewCardDetailsResult {
  reviewCardId: string;
  updatedAt: number;
}

export interface EnsureReviewSentenceAudioInput {
  reviewCardId: string;
}

export interface ReviewSentenceAudioAsset {
  reviewCardId: string;
  state: "ready" | "unavailable" | "failed";
  audioFilePath: string | null;
  modelId: string;
  voice: string;
  /** Only for a clip that the player has to slow down itself. */
  playbackRate?: number;
  failureMessage?: string;
  fromCache: boolean;
}

/** What the UI receives: an address it can play, never a path on disk. */
export type PlayableReviewSentenceAudioAsset = Omit<
  ReviewSentenceAudioAsset,
  "audioFilePath"
> & {
  audioUrl: string | null;
};

export interface ReviewEventRecord {
  id: string;
  reviewCardId: string;
  rating: ReviewRating;
  fsrsGrade: 1 | 2 | 3 | 4;
  reviewedAt: number;
  previousState: string;
  nextState: string;
  previousDueAt: number;
  nextDueAt: number;
  scheduledDays: number;
}

export interface AddToDeckInput {
  blockId: string;
  token: string;
  canonicalForm: string;
  sentenceContext: string;
  meaning?: string | null;
  grammarPattern?: string | null;
  grammarDetails?: string | null;
  romanization?: string | null;
  sentenceTranslation?: string | null;
  /** Of these texts. Without it: a page from before Indonesian, so English. */
  language?: MeaningLanguage;
}

export interface AddToDeckResult {
  disposition: AddToDeckDisposition;
  reviewCardId: string | null;
  message: string;
}

export interface ExposureLogEntry {
  blockId: string;
  token: string;
  seenAt: number;
}

export interface ExposureLogInput {
  entries: ExposureLogEntry[];
}

export interface ExposureLogResult {
  written: number;
}

export interface ReviewCardRecord {
  id: string;
  canonicalForm: string;
  surface: string;
  meaning: string | null;
  grammarPattern: string | null;
  grammarDetails: string | null;
  romanization: string | null;
  sentenceContext: string | null;
  sentenceTranslation: string | null;
  sourceBlockId: string;
  sourceContentItemId: string;
  sentenceContextHash: string;
  fsrsState: string;
  dueAt: number;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  lastReviewAt: number | null;
  activationState: ReviewCardActivationState;
  createdAt: number;
  updatedAt: number;
}

interface CreateReviewCardRecordInput {
  id: string;
  canonicalForm: string;
  surface: string;
  meaning?: string | null;
  grammarPattern?: string | null;
  grammarDetails?: string | null;
  romanization?: string | null;
  sentenceContext?: string | null;
  sentenceTranslation?: string | null;
  sourceBlockId: string;
  sourceContentItemId: string;
  sentenceContextHash: string;
  activationState: Exclude<ReviewCardActivationState, "duplicate-blocked">;
  createdAt: number;
}

export function normalizeReviewToken(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

export function createReviewCardRecord(
  input: CreateReviewCardRecordInput,
): ReviewCardRecord {
  const card = createEmptyCard(new Date(input.createdAt));

  return {
    id: input.id,
    canonicalForm: normalizeReviewToken(input.canonicalForm),
    surface: normalizeReviewToken(input.surface),
    meaning: input.meaning ?? null,
    grammarPattern: input.grammarPattern ?? null,
    grammarDetails: input.grammarDetails ?? null,
    romanization: input.romanization ?? null,
    sentenceContext: input.sentenceContext ?? null,
    sentenceTranslation: input.sentenceTranslation ?? null,
    sourceBlockId: input.sourceBlockId,
    sourceContentItemId: input.sourceContentItemId,
    sentenceContextHash: input.sentenceContextHash,
    fsrsState: State[card.state],
    dueAt: card.due.getTime(),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays: card.elapsed_days,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    lastReviewAt: card.last_review ? card.last_review.getTime() : null,
    activationState: input.activationState,
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}

export function mapReviewRatingToFsrsGrade(
  rating: ReviewRating,
): 1 | 2 | 3 | 4 {
  switch (rating) {
    case "again":
      return 1;
    case "hard":
      return 2;
    case "good":
      return 3;
    case "easy":
      return 4;
  }
}

export function mapReviewRatingToFsrsRating(rating: ReviewRating): Rating {
  switch (rating) {
    case "again":
      return Rating.Again;
    case "hard":
      return Rating.Hard;
    case "good":
      return Rating.Good;
    case "easy":
      return Rating.Easy;
  }
}

export function createReviewCardCreatedResult(
  card: ReviewCardRecord,
): AddToDeckResult {
  return {
    disposition: "created",
    reviewCardId: card.id,
    message: "In your deck.",
  };
}

export function createReviewCardDeferredResult(
  card: ReviewCardRecord,
): AddToDeckResult {
  return {
    disposition: "deferred",
    reviewCardId: card.id,
    message: "Saved. Its card comes later.",
  };
}

export function createReviewDuplicateBlockedResult(
  card: ReviewCardRecord,
): AddToDeckResult {
  return {
    disposition: "duplicate-blocked",
    reviewCardId: card.id,
    message: "In your deck.",
  };
}

export function createReviewCaptureUnavailableResult(
  message = "This word was not saved.",
): AddToDeckResult {
  return {
    disposition: "deferred",
    reviewCardId: null,
    message,
  };
}
