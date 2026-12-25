'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard, ReviewRating } from '@sona/domain/content'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { hasLoginEnded } from './unsaved-text'
import { useReviewQueue } from './use-review-queue'
import { errorStatus, explainError, SERVER_UNREACHABLE_MESSAGE } from './web-api'

function getReviewApi(): WindowSona['review'] {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    throw new NotReadyError()
  }

  return window.sona.review
}

class NotReadyError extends Error {}

/** The reason, and then what to do. */
function describeFailure(error: unknown, fallback: string, nextStep = ''): string {
  if (error instanceof NotReadyError) {
    return 'Sona is not ready yet. Reload the page.'
  }

  const reason = explainError(error, fallback)
  if (!nextStep || errorStatus(error) !== null) {
    return reason
  }

  return reason === SERVER_UNREACHABLE_MESSAGE
    ? `${reason} Then ${nextStep}`
    : `${reason} ${nextStep.charAt(0).toUpperCase()}${nextStep.slice(1)}`
}

/** Where the learner looks when it fails. */
interface ReviewFailure {
  place: 'card' | 'form' | 'undo'
  text: string
}

export function useReviewSession(limit = 50) {
  const { snapshot, isLoading, errorMessage, refresh, changeCards } = useReviewQueue(limit)
  const [openCardId, setOpenCardId] = useState<string | null>(null)
  const [editingCardId, setEditingCardId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSavingDetails, setIsSavingDetails] = useState(false)
  const [isUpdatingKnownWord, setIsUpdatingKnownWord] = useState(false)
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<ReviewFailure | null>(null)
  const [sessionStartedAt, setSessionStartedAt] = useState<number | null>(null)
  const [sessionStartDueCount, setSessionStartDueCount] = useState<
    number | null
  >(null);
  const [undoKnownWord, setUndoKnownWord] = useState<{
    canonicalForm: string
    reviewCardId: string
    surface: string
  } | null>(null)
  const isBusy = useRef(false)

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
  // A card with an open answer stays, also when the new list starts with another card.
  const currentCard: ReviewQueueCard | null = hasCompletedSession
    ? null
    : (cards.find((card) => card.front.id === openCardId) ?? cards[0] ?? null);
  const isFlipped = currentCard !== null && currentCard.front.id === openCardId
  const isEditing = isFlipped && currentCard.front.id === editingCardId

  function closeCard(reviewCardId: string) {
    changeCards((current) => current.filter((card) => card.front.id !== reviewCardId))
    setOpenCardId(null)
    setEditingCardId(null)
  }

  /** One action at a time. A failure changes nothing on the screen but its own message. */
  async function run(
    setIsRunning: (running: boolean) => void,
    action: (reviewApi: WindowSona['review']) => Promise<void>,
    explain: (error: unknown) => ReviewFailure,
  ) {
    if (isBusy.current) {
      return
    }

    isBusy.current = true
    setIsRunning(true)
    setSubmissionMessage(null)
    setFailure(null)

    try {
      await action(getReviewApi())
    } catch (error) {
      // The form has its own message for a login that ended.
      setFailure(hasLoginEnded() ? null : explain(error))
    } finally {
      isBusy.current = false
      setIsRunning(false)
    }
  }

  async function submitRating(rating: ReviewRating) {
    if (!currentCard || !isFlipped || isEditing) {
      return
    }

    const { id: reviewCardId, dueAt: expectedDueAt } = currentCard.front
    const reachedSessionEnd =
      sessionStartedAt !== null &&
      sessionCardTotal > 0 &&
      cardsCompleted + 1 >= sessionCardTotal

    await run(
      setIsSubmitting,
      async (reviewApi) => {
        const result = await reviewApi.submitRating({
          reviewCardId,
          rating,
          expectedDueAt,
          ...(reachedSessionEnd
            ? {
                sessionCompletion: {
                  startedAt: sessionStartedAt,
                  cardsReviewed: sessionCardTotal,
                },
              }
            : {}),
        })
        closeCard(reviewCardId)
        if (reachedSessionEnd) {
          setSessionStartedAt(null)
        }
        setSubmissionMessage(`Saved ${rating}. Next review in ${result.scheduledDays} day${result.scheduledDays === 1 ? '' : 's'}.`)
        void refresh()
      },
      (error) => {
        // Rated or removed in another tab: this card is not due any more.
        if ([404, 409].includes(errorStatus(error) ?? 0)) {
          closeCard(reviewCardId)
          void refresh()
        }

        return {
          place: 'card',
          text: describeFailure(error, 'Your rating was not saved.', 'choose your rating again.'),
        }
      },
    )
  }

  async function saveCardDetails(input: {
    meaning: string | null
    grammarPattern: string | null
    grammarDetails: string | null
  }) {
    if (!currentCard) {
      return
    }

    const reviewCardId = currentCard.front.id

    await run(
      setIsSavingDetails,
      async (reviewApi) => {
        await reviewApi.updateCardDetails({ reviewCardId, ...input })
        changeCards((current) =>
          current.map((card) =>
            card.front.id === reviewCardId ? { ...card, back: { ...card.back, ...input } } : card,
          ),
        )
        setEditingCardId(null)
        setSubmissionMessage('Saved review details for this card.')
        void refresh()
      },
      (error) => ({
        place: 'form',
        text: describeFailure(error, 'The card was not saved. Try again.'),
      }),
    )
  }

  async function markCurrentCardKnown() {
    if (!currentCard) {
      return
    }

    const { id: reviewCardId, canonicalForm, surface } = currentCard.front

    await run(
      setIsUpdatingKnownWord,
      async (reviewApi) => {
        await reviewApi.markKnownWord({
          canonicalForm,
          surface,
          source: 'manual',
          sourceDetail: 'Marked from review.',
          reviewCardId,
        })
        closeCard(reviewCardId)
        setUndoKnownWord({ canonicalForm, reviewCardId, surface })
        void refresh()
      },
      (error) => ({
        place: 'card',
        text: describeFailure(error, 'This word was not saved.', 'try again.'),
      }),
    )
  }

  async function undoMarkKnownWord() {
    if (!undoKnownWord) {
      return
    }

    const { canonicalForm, reviewCardId, surface } = undoKnownWord

    await run(
      setIsUpdatingKnownWord,
      async (reviewApi) => {
        await reviewApi.clearKnownWord({ canonicalForm, reviewCardId })
        setUndoKnownWord(null)
        setSubmissionMessage(`Restored ${surface} to review.`)
        void refresh()
      },
      (error) => ({
        place: 'undo',
        text: describeFailure(error, 'Undo did not work.'),
      }),
    )
  }

  return {
    snapshot,
    currentCard,
    cardsCompleted,
    sessionCardTotal,
    hasCompletedSession,
    isLoading,
    errorMessage,
    isFlipped,
    isEditing,
    isSubmitting,
    isSavingDetails,
    isUpdatingKnownWord,
    // Undo stays until another word is known.
    submissionMessage:
      submissionMessage ?? (undoKnownWord ? `Marked ${undoKnownWord.surface} as known.` : null),
    failure,
    undoKnownWord,
    revealAnswer: () => setOpenCardId(currentCard?.front.id ?? null),
    startEditing: () => setEditingCardId(currentCard?.front.id ?? null),
    stopEditing: () => {
      setEditingCardId(null)
      setFailure(null)
    },
    markCurrentCardKnown,
    saveCardDetails,
    submitRating,
    undoMarkKnownWord,
  };
}
