'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content/review-card'
import type { ReviewSentenceAudioAsset } from '@sona/domain/contracts/content-review'
import type { WindowSona } from '@sona/domain/contracts/window-sona'

import { explainError } from './web-api'

function getReviewApi(): WindowSona['review'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.review
}

function getSettingsApi(): WindowSona['settings'] | null {
  if (typeof window === 'undefined' || typeof window.sona === 'undefined') {
    return null
  }

  return window.sona.settings
}

export function useReviewSentenceAudio(card: ReviewQueueCard | null, isFlipped: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [isConfigured, setIsConfigured] = useState(false)
  const [asset, setAsset] = useState<ReviewSentenceAudioAsset | null>(null)
  const [failureMessage, setFailureMessage] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    const settingsApi = getSettingsApi()

    if (!settingsApi) {
      return () => {
        active = false
      }
    }

    void settingsApi.getOpenAiApiKeyStatus().then((status) => {
      if (active) {
        setIsConfigured(status.configured)
      }
    })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setAsset(null)
    setFailureMessage(null)
  }, [card?.front.id])

  useEffect(() => {
    if (!isConfigured || !isFlipped || !card?.back.sentenceContext) {
      return
    }

    const reviewApi = getReviewApi()
    if (!reviewApi) {
      return
    }

    let cancelled = false

    void reviewApi.ensureSentenceAudio({ reviewCardId: card.front.id }).then(async (nextAsset) => {
      if (cancelled) {
        return
      }

      setAsset(nextAsset)
      setFailureMessage(nextAsset.failureMessage ?? null)
      if (nextAsset.state === 'ready' && nextAsset.audioUrl) {
        await playAudio(audioRef.current, nextAsset.audioUrl)
      }
    }).catch((error) => {
      if (!cancelled) {
        setFailureMessage(explainError(error, 'Sentence audio is unavailable right now.'))
      }
    })

    return () => {
      cancelled = true
    }
  }, [card?.back.sentenceContext, card?.front.id, isConfigured, isFlipped])

  const canReplay = asset?.state === 'ready' && Boolean(asset.audioUrl)

  return {
    audioRef,
    isConfigured,
    canReplay,
    failureMessage,
    replay: async () => {
      if (!canReplay || !asset?.audioUrl) {
        return
      }

      await playAudio(audioRef.current, asset.audioUrl, true)
    },
  }
}

async function playAudio(audio: HTMLAudioElement | null, audioUrl: string, restart = false) {
  if (!audio) {
    return
  }

  if (audio.src !== audioUrl) {
    audio.src = audioUrl
    audio.load()
  }

  if (restart) {
    audio.currentTime = 0
  }

  try {
    const result = audio.play()
    if (typeof result?.catch === 'function') {
      await result.catch(() => undefined)
    }
  } catch {
    return
  }
}
