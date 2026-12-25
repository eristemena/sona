'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard, ReviewRating } from '@sona/domain/content'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { useReviewQueue } from './use-review-queue'

function getReviewApi(): WindowSona['review'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.review
}

export function useReviewSession(limit = 50) {
  const { snapshot, isLoading, errorMessage, refresh } = useReviewQueue(limit)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSavingDetails, setIsSavingDetails] = useState(false)
  const [isUpdatingKnownWord, setIsUpdatingKnownWord] = useState(false)
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null)
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null)
  const [sessionStartDueCount, setSessionStartDueCount] = useState<
    number | null
  >(null);
  const [undoKnownWord, setUndoKnownWord] = useState<{
    canonicalForm: string
    reviewCardId: string
    surface: string
  } | null>(null)
  const preserveFlipAfterRefreshRef = useRef(false)

  useEffect(() => {
    setCurrentIndex(0)
    setIsFlipped(preserveFlipAfterRefreshRef.current)
    preserveFlipAfterRefreshRef.current = false
  }, [snapshot?.generatedAt])

  useEffect(() => {
    if (snapshot && sessionStartDueCount === null) {
      setSessionStartDueCount(snapshot.dueCount);
    }
  }, [sessionStartDueCount, snapshot]);

  useEffect(() => {
    if (snapshot && snapshot.dueCount > 0 && sessionStartedAt === null) {
      setSessionStartedAt(Date.now())
    }
  }, [sessionStartedAt, snapshot])

  const cards = snapshot?.cards ?? []
  const sessionCardTotal = Math.min(
    sessionStartDueCount ?? 0,
    snapshot?.sessionLimit ?? limit,
  );
  const cardsCompleted =
    sessionStartDueCount === null || !snapshot
      ? 0
      : Math.min(
          sessionCardTotal,
          Math.max(0, sessionStartDueCount - snapshot.dueCount),
        );
  const hasCompletedSession =
    sessionCardTotal > 0 && cardsCompleted >= sessionCardTotal;
  const currentCard: ReviewQueueCard | null = hasCompletedSession
    ? null
    : (cards[currentIndex] ?? null);

  async function submitRating(rating: ReviewRating) {
    if (!currentCard) {
      return
    }

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setSubmissionMessage('The desktop review bridge is unavailable.')
      return
    }

    setIsSubmitting(true)
    setSubmissionMessage(null)

    try {
      const nextCardsCompleted = cardsCompleted + 1
      const reachedSessionEnd =
        sessionStartedAt !== null &&
        sessionCardTotal > 0 &&
        nextCardsCompleted >= sessionCardTotal

      const result = await reviewApi.submitRating({
        reviewCardId: currentCard.front.id,
        rating,
        expectedDueAt: currentCard.front.dueAt,
        ...(reachedSessionEnd
          ? {
              sessionCompletion: {
                startedAt: sessionStartedAt,
                cardsReviewed: sessionCardTotal,
              },
            }
          : {}),
      })
      await refresh()
      if (reachedSessionEnd) {
        setSessionStartedAt(null)
      }
      setSubmissionMessage(`Saved ${rating}. Next review in ${result.scheduledDays} day${result.scheduledDays === 1 ? '' : 's'}.`)
    } catch (error) {
      setSubmissionMessage(
        error instanceof Error ? error.message : 'The rating could not be saved right now.',
      )
      await refresh()
    } finally {
      setIsSubmitting(false)
      setIsFlipped(false)
    }
  }

  async function saveCardDetails(input: {
    meaning: string | null
    grammarPattern: string | null
    grammarDetails: string | null
  }) {
    if (!currentCard) {
      return
    }

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setSubmissionMessage('The desktop review bridge is unavailable.')
      return
    }

    setIsSavingDetails(true)
    setSubmissionMessage(null)

    try {
      preserveFlipAfterRefreshRef.current = true
      await reviewApi.updateCardDetails({
        reviewCardId: currentCard.front.id,
        meaning: input.meaning,
        grammarPattern: input.grammarPattern,
        grammarDetails: input.grammarDetails,
      })
      await refresh()
      setSubmissionMessage('Saved review details for this card.')
    } catch {
      setSubmissionMessage('The card details could not be saved right now.')
    } finally {
      setIsSavingDetails(false)
    }
  }

  async function markCurrentCardKnown() {
    if (!currentCard) {
      return
    }

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setSubmissionMessage('The desktop review bridge is unavailable.')
      return
    }

    setIsUpdatingKnownWord(true)
    setSubmissionMessage(null)

    try {
      await reviewApi.markKnownWord({
        canonicalForm: currentCard.front.canonicalForm,
        surface: currentCard.front.surface,
        source: 'manual',
        sourceDetail: 'Marked from review.',
        reviewCardId: currentCard.front.id,
      })
      setUndoKnownWord({
        canonicalForm: currentCard.front.canonicalForm,
        reviewCardId: currentCard.front.id,
        surface: currentCard.front.surface,
      })
      await refresh()
      setSubmissionMessage(`Marked ${currentCard.front.surface} as known.`)
    } catch {
      setSubmissionMessage('The known-word update could not be saved right now.')
    } finally {
      setIsUpdatingKnownWord(false)
      setIsFlipped(false)
    }
  }

  async function undoMarkKnownWord() {
    if (!undoKnownWord) {
      return
    }

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setSubmissionMessage('The desktop review bridge is unavailable.')
      return
    }

    setIsUpdatingKnownWord(true)
    setSubmissionMessage(null)

    try {
      await reviewApi.clearKnownWord({
        canonicalForm: undoKnownWord.canonicalForm,
        reviewCardId: undoKnownWord.reviewCardId,
      })
      await refresh()
      setSubmissionMessage(`Restored ${undoKnownWord.surface} to review.`)
      setUndoKnownWord(null)
    } catch {
      setSubmissionMessage('The known-word status could not be cleared right now.')
    } finally {
      setIsUpdatingKnownWord(false)
    }
  }

  return {
    snapshot,
    cards,
    currentCard,
    currentIndex,
    cardsRemaining: cards.length,
    cardsCompleted,
    sessionCardTotal,
    hasCompletedSession,
    isLoading,
    errorMessage,
    isFlipped,
    isSubmitting,
    isSavingDetails,
    isUpdatingKnownWord,
    submissionMessage,
    undoKnownWord,
    revealAnswer: () => setIsFlipped(true),
    markCurrentCardKnown,
    saveCardDetails,
    submitRating,
    undoMarkKnownWord,
    refresh,
  };
}