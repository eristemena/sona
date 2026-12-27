'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard, ReviewQueueSnapshot } from '@sona/domain/content'
import type { AskedLanguage, WindowSona } from '@sona/domain/contracts/window-sona'

import { explainError, NOT_READY_MESSAGE } from './web-api'

function getReviewApi(): WindowSona['review'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.review
}

export function useReviewQueue() {
  const [snapshot, setSnapshot] = useState<ReviewQueueSnapshot | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const latestRequest = useRef(0)
  /** Cards that are loaded again in the middle of a round keep its language. */
  const language = useRef<AskedLanguage>('chosen')

  const load = useCallback(async (asked: AskedLanguage): Promise<ReviewQueueSnapshot | null> => {
    const request = ++latestRequest.current
    const isLatest = () => request === latestRequest.current

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setErrorMessage(NOT_READY_MESSAGE)
      return null
    }

    setErrorMessage(null)

    try {
      const nextSnapshot = await reviewApi.getQueue(asked)
      if (isLatest()) {
        language.current = nextSnapshot.language
        setSnapshot(nextSnapshot)
        return nextSnapshot
      }
    } catch (error) {
      if (isLatest()) {
        setErrorMessage(explainError(error, 'The cards could not be loaded.'))
      }
    }

    return null
  }, [])
  /** The cards that are open stay, also when this fails. Gives the new list when it came. */
  const refresh = useCallback(() => load(language.current), [load])
  /** For a new round, in the language that Settings has now. */
  const refreshForRound = useCallback(() => load('chosen'), [load])

  useEffect(() => {
    void refresh()

    return () => {
      latestRequest.current += 1
    }
  }, [refresh])

  /** Shows what was just saved without waiting for the server. Load the cards again after it. */
  function changeCards(change: (cards: ReviewQueueCard[]) => ReviewQueueCard[]) {
    // An answer that is on its way does not have the change.
    latestRequest.current += 1
    setSnapshot((current) => {
      if (!current) {
        return current
      }

      const cards = change(current.cards)
      const dueCount = Math.max(0, current.dueCount - (current.cards.length - cards.length))
      return { ...current, cards, dueCount }
    })
  }

  return {
    snapshot,
    errorMessage,
    refresh,
    refreshForRound,
    changeCards,
  }
}
