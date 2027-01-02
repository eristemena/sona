import { randomUUID } from 'node:crypto'

import { Card, State, fsrs } from 'ts-fsrs'

import type {
  ReviewCardRecord,
  ReviewQueueCard,
  ReviewRating,
  ReviewQueueSnapshot,
  RoundEnd,
  RoundEndResult,
  SubmitReviewRatingInput,
  SubmitReviewRatingResult,
  UndoReviewRatingInput,
  UndoReviewRatingResult,
  UpdateReviewCardDetailsInput,
  UpdateReviewCardDetailsResult,
} from '@sona/domain/content/review-card'
import { DEFAULT_ACTIVE_NEW_CARD_LIMIT } from '@sona/domain/content/review-pacing'
import { pickCardTexts, type CardSides } from '@sona/domain/content/card-texts'
import type { AskedLanguage, MeaningLanguage } from '@sona/domain/content/meaning-language'
import type { HomeDashboardSnapshot, WaitingRound } from '@sona/domain/content/home-dashboard'
import type {
  DueReviewCard,
  SqliteContentLibraryRepository,
} from '@sona/data/sqlite/content-library-repository'
import type { UndoRefusal } from '@sona/data/sqlite/last-rating-repository'
import type { CardWordType } from '@sona/domain/content/word-type'
import type { SqliteSettingsRepository } from '@sona/data/sqlite/settings-repository'

import { saveRoundEnd, toStudySession } from './round-end.js'

interface DailyReviewServiceOptions {
  repository: SqliteContentLibraryRepository
  settingsRepository: SqliteSettingsRepository
  now?: () => number
  activeNewCardLimit?: number
  /** For the part "Listen and build" on Today. */
  hasLinesToBuild?: () => boolean
  /** For the part "Build from meaning" on Today. */
  hasMeaningsToBuild?: (language: AskedLanguage | undefined) => boolean
  /** The round of "Build from meaning" that is not finished. */
  findWaitingRound?: (language: AskedLanguage | undefined) => WaitingRound | null
  /** The round of "Listen and build" that is not finished. */
  findWaitingListenRound?: () => WaitingRound | null
}

const DEFAULT_QUEUE_LIMIT = 50

export class ReviewCardGoneError extends Error {
  constructor() {
    super('This card is not there any more.')
  }
}

export class ReviewAlreadyRecordedError extends Error {
  constructor() {
    super('This card was already reviewed.')
  }
}

const UNDO_REFUSALS: Record<UndoRefusal, string> = {
  gone: 'This card is not there any more.',
  known: 'You know this word.',
  'rated-again': 'This card was reviewed again.',
}

/** The card changed since the rating, so it cannot be taken back. */
export class UndoRefusedError extends Error {
  constructor(refusal: UndoRefusal) {
    super(UNDO_REFUSALS[refusal])
  }
}

export class DailyReviewService {
  private readonly now: () => number
  private readonly activeNewCardLimit: number
  private readonly scheduler = fsrs()

  constructor(private readonly options: DailyReviewServiceOptions) {
    this.now = options.now ?? (() => Date.now())
    this.activeNewCardLimit = options.activeNewCardLimit ?? DEFAULT_ACTIVE_NEW_CARD_LIMIT
  }

  getQueue(limit?: number, asked?: AskedLanguage): ReviewQueueSnapshot {
    const generatedAt = this.now()
    const language = this.options.settingsRepository.findLanguage(asked)
    // Today and Review both come here, so this is where a waiting card gets a free place.
    this.options.repository.startWaitingReviewCards(this.activeNewCardLimit, generatedAt)
    const dueCount = this.options.repository.countDueReviewCards(generatedAt)
    const due = this.options.repository.listDueReviewCards(generatedAt, clampReviewQueueLimit(limit))
    const sides = this.options.repository.cardTexts.find(due.map(({ id }) => id))
    const wordTypes = this.options.repository.cardWordTypes.find(due.map(({ id }) => id))
    const cards = due.map((card) =>
      toReviewQueueCard(card, sides.get(card.id)!, wordTypes.get(card.id), wantedOf(asked, language)),
    )

    return {
      generatedAt,
      language,
      dueCount,
      roundSize: this.options.settingsRepository.getRoundSize(),
      cards,
    }
  }

  getHomeDashboard(asked?: AskedLanguage): HomeDashboardSnapshot {
    const { repository } = this.options
    // The same question as Review asks, so both show the same card.
    const { cards, dueCount, generatedAt, language, roundSize } = this.getQueue(1, asked)

    return {
      generatedAt,
      dueCount,
      roundSize,
      firstCard: cards[0] ?? null,
      recentVocabulary: [],
      lesson: repository.getLessonToContinue(),
      studyDays: repository.getStudyDays(generatedAt),
      hasLinesToBuild: this.options.hasLinesToBuild?.() ?? false,
      hasMeaningsToBuild: this.options.hasMeaningsToBuild?.(asked) ?? false,
      waitingRound: this.options.findWaitingRound?.(asked) ?? null,
      waitingListenRound: this.options.findWaitingListenRound?.() ?? null,
      language,
    }
  }

  submitRating(input: SubmitReviewRatingInput): SubmitReviewRatingResult {
    const currentCard = this.options.repository.getReviewCard(input.reviewCardId)
    if (!currentCard) {
      throw new ReviewCardGoneError()
    }

    if (
      input.expectedDueAt !== undefined &&
      input.expectedDueAt !== currentCard.dueAt
    ) {
      throw new ReviewAlreadyRecordedError()
    }

    const reviewedAt = this.now()
    const result = this.scheduler.next(
      toFsrsCard(currentCard, this.getLearningStep(currentCard)),
      new Date(reviewedAt),
      toFsrsGrade(input.rating),
    )
    const updatedCard: ReviewCardRecord = {
      ...currentCard,
      fsrsState: State[result.card.state],
      dueAt: result.card.due.getTime(),
      stability: result.card.stability,
      difficulty: result.card.difficulty,
      elapsedDays: result.card.elapsed_days,
      scheduledDays: result.card.scheduled_days,
      reps: result.card.reps,
      lapses: result.card.lapses,
      lastReviewAt: result.card.last_review?.getTime() ?? null,
      updatedAt: reviewedAt,
    }

    const ratingId = randomUUID()
    this.options.repository.applyReviewUpdate(
      updatedCard,
      {
        id: ratingId,
        reviewCardId: currentCard.id,
        rating: input.rating,
        fsrsGrade: toFsrsGrade(input.rating),
        reviewedAt,
        previousState: currentCard.fsrsState,
        nextState: updatedCard.fsrsState,
        previousDueAt: currentCard.dueAt,
        nextDueAt: updatedCard.dueAt,
        scheduledDays: updatedCard.scheduledDays,
      },
      input.sessionCompletion ? toStudySession(input.sessionCompletion, reviewedAt) : null,
    )

    return {
      ratingId,
      reviewCardId: currentCard.id,
      rating: input.rating,
      fsrsGrade: toFsrsGrade(input.rating),
      reviewedAt,
      nextDueAt: updatedCard.dueAt,
      fsrsState: updatedCard.fsrsState,
      scheduledDays: updatedCard.scheduledDays,
    }
  }

  /** The card gets its numbers from before the rating. What else changed since then stays. */
  undoRating({ ratingId, reviewCardId, studySessionId }: UndoReviewRatingInput): UndoReviewRatingResult {
    const { repository } = this.options
    const refusal = repository.inOneStep(() => {
      const reason = repository.lastRatings.undo({
        reviewCardId,
        ratingId,
        newCardLimit: this.activeNewCardLimit,
        now: this.now(),
      })
      if (!reason && studySessionId) {
        repository.deleteStudySession(studySessionId)
      }
      return reason
    })
    if (refusal) {
      throw new UndoRefusedError(refusal)
    }

    return { reviewCardId, dueAt: repository.getReviewCard(reviewCardId)!.dueAt }
  }

  /** For a round whose last card is gone, so no action can save its end. */
  endRound(end: RoundEnd): RoundEndResult {
    return { studySessionId: saveRoundEnd(this.options.repository, end) }
  }

  /**
   * ts-fsrs has two learning steps, 1 minute and 10 minutes, and Good moves a card on by one.
   * Again goes back to the first, and Hard changes nothing. So the ratings tell the step.
   */
  private getLearningStep(card: ReviewCardRecord): 0 | 1 {
    return mapFsrsState(card.fsrsState) === State.Learning &&
      this.options.repository.getLastRatingExceptHard(card.id) === 'good'
      ? 1
      : 0
  }

  updateCardDetails(
    input: UpdateReviewCardDetailsInput,
  ): UpdateReviewCardDetailsResult {
    const updatedAt = this.now()
    if (!this.options.repository.cardTexts.edit(input.language ?? 'en', input, updatedAt)) {
      throw new ReviewCardGoneError()
    }

    return {
      reviewCardId: input.reviewCardId,
      updatedAt,
    }
  }
}

function clampReviewQueueLimit(limit?: number): number {
  if (typeof limit !== 'number' || !Number.isFinite(limit)) {
    return DEFAULT_QUEUE_LIMIT
  }

  return Math.max(1, Math.min(DEFAULT_QUEUE_LIMIT, Math.trunc(limit)))
}

/** A page from before Indonesian gets no Indonesian at all: it has no sign for it. */
const wantedOf = (asked: AskedLanguage | undefined, language: MeaningLanguage) => (asked === undefined ? null : language)

function toReviewQueueCard(
  card: DueReviewCard,
  sides: CardSides,
  wordType: CardWordType | undefined,
  wanted: MeaningLanguage | null,
): ReviewQueueCard {
  const texts = pickCardTexts(sides, wanted)
  return {
    front: {
      id: card.id,
      surface: card.surface,
      canonicalForm: card.canonicalForm,
      dueAt: card.dueAt,
      fsrsState: card.fsrsState,
    },
    back: {
      ...texts,
      wordType: wordType
        ? { kind: wordType.kind, basicForm: wordType.basicForm, meaning: wordType.meanings[texts.language] }
        : null,
      romanization: card.romanization,
      sentenceContext: card.sentenceContext,
      provenance: {
        sourceBlockId: card.sourceBlockId,
        sourceContentItemId: card.sourceContentItemId,
        sentenceContextHash: card.sentenceContextHash,
      },
      lessonTitle: card.lessonTitle,
    },
    activationState: card.activationState,
  }
}

function toFsrsGrade(rating: ReviewRating): 1 | 2 | 3 | 4 {
  switch (rating) {
    case 'again':
      return 1
    case 'hard':
      return 2
    case 'good':
      return 3
    case 'easy':
      return 4
  }
}

function toFsrsCard(card: ReviewCardRecord, learningStep: number): Card {
  const fsrsCard = {
    due: new Date(card.dueAt),
    stability: card.stability,
    difficulty: card.difficulty,
    elapsed_days: card.elapsedDays,
    scheduled_days: card.scheduledDays,
    learning_steps: learningStep,
    reps: card.reps,
    lapses: card.lapses,
    state: mapFsrsState(card.fsrsState),
  }

  return card.lastReviewAt
    ? { ...fsrsCard, last_review: new Date(card.lastReviewAt) }
    : fsrsCard
}

function mapFsrsState(value: string): State {
  switch (value) {
    case 'New':
      return State.New
    case 'Learning':
      return State.Learning
    case 'Review':
      return State.Review
    case 'Relearning':
      return State.Relearning
    default:
      return State.New
  }
}