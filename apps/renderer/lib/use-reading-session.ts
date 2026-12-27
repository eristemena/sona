'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { ExposureLogEntry, ReadingSessionProgress, ReadingSessionSnapshot } from '@sona/domain/content'

import { explainError, NOT_READY_MESSAGE } from './web-api'

const getReadingApi = () => (typeof window === 'undefined' ? undefined : window.sona?.reading)

/** Loads one lesson. */
export function useReadingSession(contentItemId: string) {
  const [session, setSession] = useState<ReadingSessionSnapshot | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [loadCount, setLoadCount] = useState(0)

  useEffect(() => {
    let active = true
    setSession(null)
    setErrorMessage(null)

    const readingApi = getReadingApi()
    if (!readingApi) {
      setErrorMessage(NOT_READY_MESSAGE)
      return
    }

    readingApi.getReadingSession(contentItemId, 'chosen').then(
      (snapshot) => active && setSession(snapshot),
      (error: unknown) => active && setErrorMessage(explainError(error, 'The lesson could not be loaded.')),
    )
    return () => {
      active = false
    }
  }, [contentItemId, loadCount])

  return { session, errorMessage, reloadSession: () => setLoadCount((count) => count + 1) }
}

const savingPlaces = new Set<Promise<unknown>>()

export const isSavingPlace = () => savingPlaces.size > 0

/** Waits until the places are saved, but not longer than a few seconds. */
export async function placesSaved() {
  if (isSavingPlace()) {
    await Promise.race([Promise.all(savingPlaces), new Promise((resolve) => setTimeout(resolve, 3000))])
  }
}

/** Saves the place in a lesson, and the words that were heard. */
export function useReadingLog(contentItemId: string) {
  const words = useRef(new Map<string, ExposureLogEntry>())

  const savePlace = useCallback(
    // It runs in the background. The next request that shows something says when the server is away.
    (place: ReadingSessionProgress) => {
      const saving = Promise.resolve(getReadingApi()?.saveReadingProgress({ contentItemId, ...place }))
        .catch(() => undefined)
        .finally(() => savingPlaces.delete(saving))
      savingPlaces.add(saving)
    },
    [contentItemId],
  )

  const logWord = useCallback((blockId: string, token: string) => {
    const key = `${blockId}::${token}`
    if (token && !words.current.has(key)) {
      words.current.set(key, { blockId, token, seenAt: Date.now() })
    }
  }, [])

  const saveWords = useCallback(() => {
    const entries = [...words.current.values()]
    words.current.clear()
    if (entries.length > 0) {
      void Promise.resolve(getReadingApi()?.flushExposureLog({ entries })).catch(() => undefined)
    }
  }, [])

  return { logWord, savePlace, saveWords }
}
