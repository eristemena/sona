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
  /** Another one for each failure. */
  id: number
  place: 'card' | 'form' | 'undo'
  text: string
  help: string | null
}

let failures = 0

function describeFailure(
  place: ReviewFailure['place'],
  error: unknown,
  fallback: string,
  nextStep: string,
): ReviewFailure {
  const id = ++failures
  if (error instanceof NotReadyError) {
    return { id, place, text: NOT_READY_MESSAGE, help: null }
  }

  // With a status, the server said why. The same action does not help then.
  return {
    id,
    place,
    text: explainError(error, fallback),
    help: errorStatus(error) === null ? nextStep : null,
  }
}

/** The server says that Undo does not work any more, and why. A server from before Undo says 404. */
const isUndoRefused = (error: unknown) => errorStatus(error) === 409
const isUndoUnknown = (error: unknown) => errorStatus(error) === 404

function describeReturn(surface: string, days: number): string {
  const when = days < 1 ? 'soon' : days === 1 ? 'tomorrow' : `in ${days} days`
  return `${surface} comes back ${when}.`
}

/** A rating or a known word. Only the last one can be taken back. */
interface LastAction {
  text: string
  /** As it was in the list. */
  card: ReviewQueueCard
  /** Null when the server gave no id for the rating. */
  takeBack: ((reviewApi: WindowSona['review'], end: { studySessionId?: string }) => Promise<unknown>) | null
}

interface Round {
  /** How many cards it had at the start. It never gets longer. */
  size: number
  /** They can be due again soon, but not in this round. */
  ratedIds: string[]
  startedAt: number
  /** Its end is saved. A card that is due after that belongs to the next round. Only Undo opens it again. */
  isOver: boolean
}

const startRound = ({ cards, roundSize }: ReviewQueueSnapshot): Round => ({
  size: Math.min(roundSize, cards.length),
  ratedIds: [],
  startedAt: Date.now(),
  isOver: false,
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
  const [isUndoing, setIsUndoing] = useState(false)
  const [failure, setFailure] = useState<ReviewFailure | null>(null)
  /** It stays until another card is rated or known, or the round is left. */
  const [lastAction, setLastAction] = useState<LastAction | null>(null)
  const isBusy = useRef(false)
  /** The id of the end that was not saved with a rating. Undo takes it back. */
  const savedEnd = useRef<Promise<string | null>>(Promise.resolve(null))

  useEffect(() => {
    if (snapshot && !round) {
      setRound(startRound(snapshot))
    }
  }, [round, snapshot])

  const cards = snapshot?.cards.filter((card) => !round?.ratedIds.includes(card.front.id)) ?? []
  const cardsDone = round?.ratedIds.length ?? 0
  // A known word leaves the round. The next card takes its place, when there is one.
  const cardsInRound = !round ? 0 : round.isOver ? cardsDone : Math.min(round.size, cardsDone + cards.length)
  const find = (id: string | null) => cards.find((card) => card.front.id === id)
  // A card with an open answer stays, also when the new list starts with another card.
  const currentCard: ReviewQueueCard | null =
    cardsDone < cardsInRound ? (find(openCardId) ?? find(nextCardId) ?? cards[0] ?? null) : null
  const isFlipped = currentCard !== null && currentCard.front.id === openCardId
  const isEditing = isFlipped && currentCard.front.id === editingCardId
  const isWorking = isSubmitting || isSavingDetails || isUpdatingKnownWord || isUndoing || isStartingRound

  // The last card was rated or deleted in another tab, so no action saved the end. The learner does not notice this.
  const startedAt = round?.startedAt
  const isEndMissing = round !== null && !round.isOver && cardsDone > 0 && !currentCard && !isWorking
  useEffect(() => {
    if (!isEndMissing || startedAt === undefined) {
      return
    }

    setRound((current) => current && { ...current, isOver: true })
    savedEnd.current = getReviewApi()
      .endRound({ startedAt, cardsReviewed: cardsDone })
      .then(
        ({ studySessionId }) => studySessionId,
        () => null,
      )
  }, [cardsDone, isEndMissing, startedAt])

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
    // A failed Undo keeps its text until the next answer, so that nothing jumps.
    setFailure((current) => (current?.place === 'undo' ? current : null))

    try {
      await action(getReviewApi())
      setFailure(null)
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

    const card = currentCard
    const { id: reviewCardId, dueAt: expectedDueAt, surface } = card.front
    const isLastCard = round !== null && cardsDone + 1 >= cardsInRound

    await run(
      setIsSubmitting,
      async (reviewApi) => {
        const { ratingId, scheduledDays } = await reviewApi.submitRating({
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
        setRound(
          (current) => current && { ...current, ratedIds: [...current.ratedIds, reviewCardId], isOver: isLastCard },
        )
        closeCard(reviewCardId)
        setLastAction({
          text: describeReturn(surface, scheduledDays),
          card,
          takeBack: ratingId ? (api, end) => api.undoRating({ reviewCardId, ratingId, ...end }) : null,
        })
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

    const card = currentCard
    const { id: reviewCardId, canonicalForm, surface } = card.front
    // Without a rating there is no end to save.
    const isLastCard = round !== null && cardsDone > 0 && cards.length === 1

    await run(
      setIsUpdatingKnownWord,
      async (reviewApi) => {
        const { studySessionId } = await reviewApi.markKnownWord({
          canonicalForm,
          surface,
          source: 'manual',
          sourceDetail: 'Marked from review.',
          reviewCardId,
          ...(isLastCard
            ? { sessionCompletion: { startedAt: round.startedAt, cardsReviewed: cardsDone } }
            : {}),
        })
        if (isLastCard) {
          savedEnd.current = Promise.resolve(studySessionId)
          setRound((current) => current && { ...current, isOver: true })
        }
        closeCard(reviewCardId)
        setLastAction({
          text: `You know ${surface}. It does not come back.`,
          card,
          takeBack: (api, end) => api.clearKnownWord({ canonicalForm, reviewCardId, ...end }),
        })
        void refresh()
      },
      (error) => describeFailure('card', error, 'This word was not saved.', 'Try again.'),
    )
  }

  /** The card of the last action is the next card again, with its answer closed. */
  async function undo() {
    if (!lastAction?.takeBack) {
      return
    }

    const { card, takeBack } = lastAction
    const reviewCardId = card.front.id

    await run(
      setIsUndoing,
      async (reviewApi) => {
        const studySessionId = await savedEnd.current
        await takeBack(reviewApi, studySessionId ? { studySessionId } : {})
        savedEnd.current = Promise.resolve(null)
        setLastAction(null)
        setRound(
          (current) =>
            current && { ...current, ratedIds: current.ratedIds.filter((id) => id !== reviewCardId), isOver: false },
        )
        setNextCardId(reviewCardId)
        setOpenCardId(null)
        // After Again it can be in the list already.
        changeCards((current) => [card, ...current.filter(({ front }) => front.id !== reviewCardId)])
        void refresh()
      },
      (error) => {
        if (isUndoRefused(error)) {
          setLastAction(null)
          void refresh()
        }

        return describeFailure('undo', isUndoUnknown(error) ? null : error, 'Undo did not work.', 'Try again.')
      },
    )
  }

  async function startNextRound() {
    if (isBusy.current) {
      // Undo can open this round again.
      return
    }

    isBusy.current = true
    setIsStartingRound(true)
    setFailure(null)
    const next = await refreshForRound()
    isBusy.current = false
    setIsStartingRound(false)
    setHasRoundFailed(!next)

    if (next) {
      savedEnd.current = Promise.resolve(null)
      setLastAction(null)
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
    isBusy: isWorking,
    isSavingDetails,
    isUpdatingKnownWord,
    isStartingRound,
    /** Why the next round did not start. */
    roundFailure: hasRoundFailed ? errorMessage : null,
    /** What happened to the last card. */
    message: lastAction?.text ?? null,
    failure,
    canUndo: Boolean(lastAction?.takeBack),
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
    undo,
    startNextRound,
    reload: refresh,
  }
}
