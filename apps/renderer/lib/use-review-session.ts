'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard, ReviewQueueSnapshot, ReviewRating } from '@sona/domain/content'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { hasLoginEnded } from './unsaved-text'
import { useFreshNumbers } from './use-return'
import { useReviewQueue } from './use-review-queue'
import { errorStatus, explainError, NOT_READY_MESSAGE } from './web-api'

function getReviewApi(): WindowSona['review'] {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    throw new NotReadyError()
  }

  return window.sona.review
}

class NotReadyError extends Error {}

/** Where the learner looks when it fails: the reason, and then what to do. */
interface ReviewFailure {
  place: 'card' | 'form' | 'undo'
  text: string
  help: string | null
}

function describeFailure(
  place: ReviewFailure['place'],
  error: unknown,
  fallback: string,
  nextStep: string,
): ReviewFailure {
  if (error instanceof NotReadyError) {
    return { place, text: NOT_READY_MESSAGE, help: null }
  }

  // With a status, the server said why. The same action does not help then.
  return {
    place,
    text: explainError(error, fallback),
    help: errorStatus(error) === null ? nextStep : null,
  }
}

function describeReturn(surface: string, days: number): string {
  const when = days < 1 ? 'soon' : days === 1 ? 'tomorrow' : `in ${days} days`
  return `${surface} comes back ${when}.`
}

interface Round {
  /** How many cards it had at the start. It never gets longer. */
  size: number
  /** They can be due again soon, but not in this round. */
  ratedIds: string[]
  startedAt: number
}

const startRound = ({ cards, roundSize }: ReviewQueueSnapshot): Round => ({
  size: Math.min(roundSize, cards.length),
  ratedIds: [],
  startedAt: Date.now(),
})

/** Rounds of cards. `firstOpenCardId` is a card that starts with its answer open. */
export function useReviewSession(firstOpenCardId: string | null = null) {
  const { snapshot, errorMessage, refresh, refreshForRound, changeCards } = useReviewQueue()
  const [round, setRound] = useState<Round | null>(null)
  const [openCardId, setOpenCardId] = useState<string | null>(firstOpenCardId)
  const [nextCardId, setNextCardId] = useState<string | null>(null)
  const [editingCardId, setEditingCardId] = useState<string | null>(null)
  /** Its sentence was changed in another tab. The form stays open, so the new text can be copied. */
  const [goneCardId, setGoneCardId] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSavingDetails, setIsSavingDetails] = useState(false)
  const [isUpdatingKnownWord, setIsUpdatingKnownWord] = useState(false)
  const [isStartingRound, setIsStartingRound] = useState(false)
  const [hasRoundFailed, setHasRoundFailed] = useState(false)
  const [submissionMessage, setSubmissionMessage] = useState<string | null>(null)
  const [failure, setFailure] = useState<ReviewFailure | null>(null)
  const [undoKnownWord, setUndoKnownWord] = useState<ReviewQueueCard | null>(null)
  const isBusy = useRef(false)

  useEffect(() => {
    if (snapshot && !round) {
      setRound(startRound(snapshot))
    }
  }, [round, snapshot])

  const cards = snapshot?.cards.filter((card) => !round?.ratedIds.includes(card.front.id)) ?? []
  const cardsDone = round?.ratedIds.length ?? 0
  // A known word leaves the round. The next card takes its place, when there is one.
  const cardsInRound = round ? Math.min(round.size, cardsDone + cards.length) : 0
  const find = (id: string | null) => cards.find((card) => card.front.id === id)
  // A card with an open answer stays, also when the new list starts with another card.
  const currentCard: ReviewQueueCard | null =
    cardsDone < cardsInRound ? (find(openCardId) ?? find(nextCardId) ?? cards[0] ?? null) : null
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

    const { id: reviewCardId, dueAt: expectedDueAt, surface } = currentCard.front
    const isLastCard = round !== null && cardsDone + 1 >= cardsInRound

    await run(
      setIsSubmitting,
      async (reviewApi) => {
        const result = await reviewApi.submitRating({
          reviewCardId,
          rating,
          expectedDueAt,
          ...(isLastCard
            ? {
                sessionCompletion: {
                  startedAt: round.startedAt,
                  cardsReviewed: cardsInRound,
                },
              }
            : {}),
        })
        setRound((current) => current && { ...current, ratedIds: [...current.ratedIds, reviewCardId] })
        closeCard(reviewCardId)
        setUndoKnownWord(null)
        setSubmissionMessage(describeReturn(surface, result.scheduledDays))
        void refresh()
      },
      (error) => {
        // Rated or removed in another tab: this card is not due any more.
        if ([404, 409].includes(errorStatus(error) ?? 0)) {
          closeCard(reviewCardId)
          void refresh()
        }

        return describeFailure('card', error, 'Your rating was not saved.', 'Choose your rating again.')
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
    const { language } = currentCard.back

    await run(
      setIsSavingDetails,
      async (reviewApi) => {
        await reviewApi.updateCardDetails({ reviewCardId, language, ...input })
        changeCards((current) =>
          current.map((card) =>
            card.front.id === reviewCardId ? { ...card, back: { ...card.back, ...input } } : card,
          ),
        )
        setEditingCardId(null)
        void refresh()
      },
      (error) => {
        const failure = describeFailure('form', error, 'The card was not saved.', 'Try again.')
        if (errorStatus(error) !== 404) {
          return failure
        }

        setGoneCardId(reviewCardId)
        return { ...failure, help: 'It cannot be saved. Copy your new text.' }
      },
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
        setUndoKnownWord(currentCard)
        void refresh()
      },
      (error) => describeFailure('card', error, 'This word was not saved.', 'Try again.'),
    )
  }

  async function undoMarkKnownWord() {
    if (!undoKnownWord) {
      return
    }

    const { canonicalForm, id: reviewCardId } = undoKnownWord.front

    await run(
      setIsUpdatingKnownWord,
      async (reviewApi) => {
        await reviewApi.clearKnownWord({ canonicalForm, reviewCardId })
        setUndoKnownWord(null)
        setNextCardId(reviewCardId)
        changeCards((current) => [undoKnownWord, ...current.filter(({ front }) => front.id !== reviewCardId)])
        void refresh()
      },
      (error) => describeFailure('undo', error, 'Undo did not work.', 'Try again.'),
    )
  }

  async function startNextRound() {
    setIsStartingRound(true)
    setFailure(null)
    const next = await refreshForRound()
    setIsStartingRound(false)
    setHasRoundFailed(!next)

    if (next) {
      setSubmissionMessage(null)
      setUndoKnownWord(null)
      setOpenCardId(null)
      setNextCardId(null)
      setRound(startRound(next))
    }
  }

  useFreshNumbers((isNewDay) => {
    if (currentCard || isBusy.current) {
      // An open round never changes by itself.
      return
    }
    // The end page of yesterday is over. Without a round there was nothing to review, and now there can be.
    void (round && (isNewDay || cardsDone === 0) ? startNextRound() : refresh())
  })

  return {
    /** All cards that are due now. `null` until they are loaded. */
    dueCount: snapshot?.dueCount ?? null,
    roundSize: snapshot?.roundSize ?? 0,
    isLoading: round === null && !errorMessage,
    errorMessage,
    currentCard,
    /** The card has no meaning in the language of the round, so it shows the other one. */
    isOtherLanguage: Boolean(currentCard && snapshot && currentCard.back.language !== snapshot.language),
    cardsDone,
    cardsInRound,
    isFlipped,
    isEditing,
    isBusy: isSubmitting || isSavingDetails || isUpdatingKnownWord || isStartingRound,
    isSavingDetails,
    isUpdatingKnownWord,
    isStartingRound,
    /** Why the next round did not start. */
    roundFailure: hasRoundFailed ? errorMessage : null,
    message:
      submissionMessage ?? (undoKnownWord ? `You know ${undoKnownWord.front.surface}. It does not come back.` : null),
    failure,
    canUndo: undoKnownWord !== null,
    revealAnswer: () => setOpenCardId(currentCard?.front.id ?? null),
    startEditing: () => setEditingCardId(currentCard?.front.id ?? null),
    stopEditing: () => {
      setEditingCardId(null)
      setFailure(null)
      if (editingCardId !== null && editingCardId === goneCardId) {
        closeCard(editingCardId)
        void refresh()
      }
    },
    markCurrentCardKnown,
    saveCardDetails,
    submitRating,
    undoMarkKnownWord,
    startNextRound,
    reload: refresh,
  }
}
