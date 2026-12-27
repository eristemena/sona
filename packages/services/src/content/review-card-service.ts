import { randomUUID } from 'node:crypto'

import { State, createEmptyCard } from 'ts-fsrs'

import { DEFAULT_ACTIVE_NEW_CARD_LIMIT } from "@sona/domain/content/review-pacing";

import type {
  AddToDeckInput,
  AddToDeckResult,
  ReviewCardRecord,
} from "@sona/domain/content/review-card";
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'

import { hashSentenceContext } from './annotation-cache-service.js'

interface ReviewCardServiceOptions {
  repository: SqliteContentLibraryRepository
  now?: () => number
  activeNewCardLimit?: number
}

export class ReviewCardService {
  private readonly now: () => number;
  private readonly activeNewCardLimit: number;

  constructor(private readonly options: ReviewCardServiceOptions) {
    this.now = options.now ?? (() => Date.now());
    this.activeNewCardLimit =
      options.activeNewCardLimit ?? DEFAULT_ACTIVE_NEW_CARD_LIMIT;
  }

  addToDeck(input: AddToDeckInput): AddToDeckResult {
    const block = this.options.repository.getReadingBlock(input.blockId);
    if (!block) {
      return createUnavailableResult(
        "This sentence is not in the lesson any more. Open the lesson again.",
      );
    }

    const canonicalForm = normalizeToken(input.canonicalForm || input.token);
    const surface = normalizeToken(input.token);

    if (!canonicalForm || !surface) {
      return createUnavailableResult(
        "This word was not saved.",
      );
    }

    const createdAt = this.now();
    // In a lesson from cards, 우산을 is the card 우산.
    const place = this.options.repository.findLessonCard(block.id, surface);
    if (place?.card?.activationState === "known") {
      return createUnavailableResult("You know this word.");
    }
    const duplicate =
      place?.card ??
      this.options.repository.findReviewCardByCanonical(canonicalForm, [
        "active",
        "deferred",
      ]);
    if (duplicate) {
      if (place) {
        this.options.repository.setLessonCard(place, duplicate.id);
      }
      return duplicate.activationState === "active"
        ? createDuplicateBlockedResult(duplicate)
        : createDeferredResult(duplicate);
    }

    const reviewCard: ReviewCardRecord = createPersistedReviewCard({
      id: randomUUID(),
      canonicalForm,
      surface,
      meaning: input.meaning ?? null,
      grammarPattern: input.grammarPattern ?? null,
      grammarDetails: input.grammarDetails ?? null,
      romanization: input.romanization ?? null,
      sourceBlockId: block.id,
      sourceContentItemId: block.contentItemId,
      sentenceContextHash: hashSentenceContext(input.sentenceContext),
      sentenceContext: input.sentenceContext,
      sentenceTranslation: input.sentenceTranslation ?? null,
      createdAt,
    });

    // Every new card waits first, so it never starts before an older one.
    this.options.repository.cardTexts.add(reviewCard, input.language ?? "en");
    if (place) {
      this.options.repository.setLessonCard(place, reviewCard.id);
    }
    this.options.repository.startWaitingReviewCards(
      this.activeNewCardLimit,
      createdAt,
    );

    return this.options.repository.getReviewCard(reviewCard.id)
      ?.activationState === "active"
      ? createCreatedResult(reviewCard)
      : createDeferredResult(reviewCard);
  }
}

function normalizeToken(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function createUnavailableResult(message: string): AddToDeckResult {
  return {
    disposition: "deferred",
    reviewCardId: null,
    message,
  };
}

function createCreatedResult(card: ReviewCardRecord): AddToDeckResult {
  return {
    disposition: "created",
    reviewCardId: card.id,
    message: "In your deck.",
  };
}

function createDeferredResult(card: ReviewCardRecord): AddToDeckResult {
  return {
    disposition: "deferred",
    reviewCardId: card.id,
    message: "Saved. Its card comes later.",
  };
}

function createDuplicateBlockedResult(card: ReviewCardRecord): AddToDeckResult {
  return {
    disposition: "duplicate-blocked",
    reviewCardId: card.id,
    message: "In your deck.",
  };
}

function createPersistedReviewCard(input: {
  id: string;
  canonicalForm: string;
  surface: string;
  meaning: string | null;
  grammarPattern: string | null;
  grammarDetails: string | null;
  romanization: string | null;
  sourceBlockId: string;
  sourceContentItemId: string;
  sentenceContextHash: string;
  sentenceContext: string;
  sentenceTranslation: string | null;
  createdAt: number;
}): ReviewCardRecord {
  const card = createEmptyCard(new Date(input.createdAt));

  return {
    id: input.id,
    canonicalForm: normalizeToken(input.canonicalForm),
    surface: normalizeToken(input.surface),
    meaning: input.meaning,
    grammarPattern: input.grammarPattern,
    grammarDetails: input.grammarDetails,
    romanization: input.romanization,
    sentenceContext: input.sentenceContext,
    sentenceTranslation: input.sentenceTranslation,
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
    activationState: "deferred",
    createdAt: input.createdAt,
    updatedAt: input.createdAt,
  };
}