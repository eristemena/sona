'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard, ReviewQueueSnapshot } from '@sona/domain/content'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { explainError, NOT_READY_MESSAGE } from './web-api'

function getReviewApi(): WindowSona['review'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.review
}

export function useReviewQueue(limit = 50) {
  const [snapshot, setSnapshot] = useState<ReviewQueueSnapshot | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const latestRequest = useRef(0)

  /** The cards that are open stay, also when this fails. */
  const refresh = useCallback(async () => {
    const request = ++latestRequest.current
    const isLatest = () => request === latestRequest.current

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      setErrorMessage(NOT_READY_MESSAGE)
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const nextSnapshot = await reviewApi.getQueue(limit)
      if (isLatest()) {
        setSnapshot(nextSnapshot)
      }
    } catch (error) {
      if (isLatest()) {
        setErrorMessage(explainError(error, 'The cards could not be loaded.'))
      }
    } finally {
      if (isLatest()) {
        setIsLoading(false)
      }
    }
  }, [limit])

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
    isLoading,
    errorMessage,
    refresh,
    changeCards,
  }
}
