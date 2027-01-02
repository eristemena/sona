import {
  normalizeKnownWord,
} from '@sona/domain/content/known-word'
import { DEFAULT_ACTIVE_NEW_CARD_LIMIT } from '@sona/domain/content/review-pacing'
import type {
  ClearKnownWordInput,
  ClearKnownWordResult,
  KnownWordRecord,
  MarkKnownWordInput,
  MarkKnownWordResult,
  WordStudyStatus,
  WordStudyStatusInput,
} from '@sona/domain/content/known-word'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'

import { saveRoundEnd } from './round-end.js'

interface KnownWordServiceOptions {
  repository: SqliteContentLibraryRepository
  now?: () => number
  activeNewCardLimit?: number
}

export class KnownWordService {
  private readonly now: () => number
  private readonly activeNewCardLimit: number

  constructor(private readonly options: KnownWordServiceOptions) {
    this.now = options.now ?? (() => Date.now())
    this.activeNewCardLimit =
      options.activeNewCardLimit ?? DEFAULT_ACTIVE_NEW_CARD_LIMIT
  }

  /** With the end of the round when it was its last card. All of it, or nothing. */
  markKnownWord(input: MarkKnownWordInput): MarkKnownWordResult {
    return this.options.repository.inOneStep(() => this.mark(input))
  }

  /** The same way back. */
  clearKnownWord(input: ClearKnownWordInput): ClearKnownWordResult {
    return this.options.repository.inOneStep(() => this.clear(input))
  }

  private mark(input: MarkKnownWordInput): MarkKnownWordResult {
    const canonicalForm = normalizeKnownWord(input.canonicalForm)
    const updatedAt = this.now()
    const existing = this.options.repository.getKnownWord(canonicalForm)
    const record: KnownWordRecord = {
      canonicalForm,
      surface: normalizeKnownWord(input.surface),
      source: input.source,
      sourceDetail: input.sourceDetail ?? null,
      createdAt: existing?.createdAt ?? updatedAt,
      updatedAt,
    }

    this.options.repository.saveKnownWord(record)

    const reviewCard = input.reviewCardId
      ? this.options.repository.getReviewCard(input.reviewCardId)
      : this.options.repository.findReviewCardByCanonical(canonicalForm, [
          'active',
          'deferred',
          'known',
        ])

    if (reviewCard) {
      this.options.repository.setReviewCardActivationState(
        reviewCard.id,
        'known',
        updatedAt,
      )
    }

    return {
      canonicalForm,
      source: record.source,
      affectedReviewCardId: reviewCard?.id ?? null,
      studySessionId: input.sessionCompletion ? saveRoundEnd(this.options.repository, input.sessionCompletion) : null,
    }
  }

  private clear(input: ClearKnownWordInput): ClearKnownWordResult {
    const canonicalForm = normalizeKnownWord(input.canonicalForm)
    this.options.repository.deleteKnownWord(canonicalForm)
    if (input.studySessionId) {
      this.options.repository.deleteStudySession(input.studySessionId)
    }

    const reviewCard = input.reviewCardId
      ? this.options.repository.getReviewCard(input.reviewCardId)
      : this.options.repository.findReviewCardByCanonical(canonicalForm, ['known'])

    if (!reviewCard) {
      return {
        canonicalForm,
        affectedReviewCardId: null,
        activationState: null,
      }
    }

    // Undo in Review names its card. It was active, so it is active again.
    // Only a card without a review needs a free place.
    const updatedAt = this.now()
    const needsPlace = !input.reviewCardId && reviewCard.reps === 0
    this.options.repository.setReviewCardActivationState(
      reviewCard.id,
      needsPlace ? 'deferred' : 'active',
      updatedAt,
    )
    this.options.repository.startWaitingReviewCards(this.activeNewCardLimit, updatedAt)
    const isActive =
      this.options.repository.getReviewCard(reviewCard.id)?.activationState === 'active'

    return {
      canonicalForm,
      affectedReviewCardId: reviewCard.id,
      activationState: isActive ? 'active' : 'deferred',
    }
  }

  getWordStudyStatus(input: WordStudyStatusInput): WordStudyStatus {
    const place = input.blockId
      ? this.options.repository.findLessonCard(input.blockId, normalizeKnownWord(input.surface))
      : null
    // In a lesson from cards, 우산을 is the card 우산.
    const cardForm = place && (place.card?.canonicalForm ?? place.cardWord)
    if (place && cardForm) {
      const status = this.getStatusOf(cardForm)
      if (status.eligibility !== 'eligible') {
        return { ...status, lessonCardWord: place.card?.surface ?? place.cardWord }
      }
    }

    return this.getStatusOf(normalizeKnownWord(input.canonicalForm || input.surface))
  }

  private getStatusOf(canonicalForm: string): WordStudyStatus {
    const knownWord = this.options.repository.getKnownWord(canonicalForm)
    if (knownWord) {
      return {
        canonicalForm,
        eligibility: 'known-word',
        reviewCardId: null,
        knownWordSource: knownWord.source,
      }
    }

    const activeCard = this.options.repository.findReviewCardByCanonical(canonicalForm, ['active'])
    if (activeCard) {
      return {
        canonicalForm,
        eligibility: 'already-in-deck',
        reviewCardId: activeCard.id,
        knownWordSource: null,
      }
    }

    const deferredCard = this.options.repository.findReviewCardByCanonical(canonicalForm, ['deferred'])
    if (deferredCard) {
      return {
        canonicalForm,
        eligibility: 'deferred',
        reviewCardId: deferredCard.id,
        knownWordSource: null,
      }
    }

    return {
      canonicalForm,
      eligibility: 'eligible',
      reviewCardId: null,
      knownWordSource: null,
    }
  }
}