'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { ReviewQueueCard } from '@sona/domain/content/review-card'

import { explainError, NOT_READY_MESSAGE } from './web-api'

interface Clip {
  audioUrl: string
  playbackRate?: number | undefined
}

type State = 'none' | 'loading' | 'slow' | 'ready'

/** The sound of the sentence of a card. It plays by itself when the answer opens, and with a click before that. */
export function useReviewSentenceAudio(card: ReviewQueueCard | null, isFlipped: boolean) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const clip = useRef<Clip | null>(null)
  const latestRequest = useRef(0)
  const [state, setState] = useState<State>('none')
  const [failureMessage, setFailureMessage] = useState<string | null>(null)
  const cardId = card?.front.id
  const hasSentence = Boolean(card?.back.sentenceContext)

  const play = useCallback(async () => {
    if (clip.current) {
      return playAudio(audioRef.current, clip.current)
    }

    if (!cardId || !hasSentence) {
      return
    }

    const request = ++latestRequest.current
    const isLatest = () => request === latestRequest.current
    const slow = window.setTimeout(() => isLatest() && setState('slow'), 500)
    setState('loading')
    setFailureMessage(null)

    try {
      if (!window.sona?.review) {
        throw new Error(NOT_READY_MESSAGE)
      }

      const asset = await window.sona.review.ensureSentenceAudio({ reviewCardId: cardId })
      if (!isLatest()) {
        return
      }

      const isReady = asset.state === 'ready' && Boolean(asset.audioUrl)
      setState(isReady ? 'ready' : 'none')
      setFailureMessage(asset.failureMessage ?? (isReady ? null : 'Audio is unavailable right now.'))
      if (isReady) {
        clip.current = { audioUrl: asset.audioUrl!, playbackRate: asset.playbackRate }
        await playAudio(audioRef.current, clip.current)
      }
    } catch (error) {
      if (isLatest()) {
        setState('none')
        setFailureMessage(explainError(error, 'Audio is unavailable right now.'))
      }
    } finally {
      window.clearTimeout(slow)
    }
  }, [cardId, hasSentence])

  useEffect(() => {
    return () => {
      latestRequest.current += 1
      clip.current = null
      setState('none')
      setFailureMessage(null)
    }
  }, [cardId])

  useEffect(() => {
    if (isFlipped) {
      void play()
    }
  }, [isFlipped, play])

  return {
    audioRef,
    canPlay: hasSentence && !failureMessage && state !== 'loading' && state !== 'slow',
    failureMessage,
    isSlow: state === 'slow',
    play,
  }
}

async function playAudio(audio: HTMLAudioElement | null, { audioUrl, playbackRate = 1 }: Clip) {
  if (!audio) {
    return
  }

  if (audio.getAttribute('src') !== audioUrl) {
    audio.src = audioUrl
    audio.load()
  }
  audio.playbackRate = playbackRate
  audio.currentTime = 0

  // The browser can refuse to play without a click. The button still works then.
  await Promise.resolve(audio.play()).catch(() => undefined)
}
