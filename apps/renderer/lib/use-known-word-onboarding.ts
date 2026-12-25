'use client'

import { useEffect, useState } from 'react'

import { KNOWN_WORD_SEED_PACKS_BY_ID } from '@sona/domain/content/known-word-seeds'

import { explainError, NOT_READY_MESSAGE } from './web-api'

/** The basic words of a level. Sona does not make cards for them. */
export function useKnownWordOnboarding() {
  const [shouldAsk, setShouldAsk] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true

    // Without an answer the question does not show. Settings has the same button.
    window.sona?.review?.getKnownWordOnboardingStatus().then(
      (status) => active && setShouldAsk(status.shouldOnboard),
      () => undefined,
    )

    return () => {
      active = false
    }
  }, [])

  async function addBasicWords() {
    setIsAdding(true)
    setErrorMessage(null)

    try {
      if (!window.sona) {
        throw new Error(NOT_READY_MESSAGE)
      }

      const { koreanLevel } = await window.sona.settings.getStudyPreferences()
      const pack = KNOWN_WORD_SEED_PACKS_BY_ID.get(koreanLevel)
      if (!pack) {
        throw new Error('There are no basic words for your level.')
      }

      const { insertedCount } = await window.sona.review.completeKnownWordOnboarding({
        seedPackId: pack.id,
        selectedWords: pack.words,
      })
      setShouldAsk(false)
      setMessage(`${insertedCount} words added. Sona does not make cards for them.`)
    } catch (error) {
      setErrorMessage(explainError(error, 'The words were not added.'))
    } finally {
      setIsAdding(false)
    }
  }

  return { addBasicWords, errorMessage, isAdding, message, shouldAsk }
}
