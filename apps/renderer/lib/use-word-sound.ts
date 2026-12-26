'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

import type { WordAudioInput } from '@sona/domain/content/reading-audio'

import { useWait } from './use-wait'
import { explainError, NOT_READY_MESSAGE } from './web-api'

const NO_AUDIO = 'Audio is unavailable right now.'

/** The sound of the word in the word note, alone and slow. It never plays by itself. */
export function useWordSound(word: WordAudioInput | null) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  /** The word that should sound as soon as it can. */
  const wish = useRef<string | null>(null)
  const [isWaiting, setIsWaiting] = useState(false)
  const [failureMessage, setFailureMessage] = useState<string | null>(null)
  const name = word && `${word.blockId} ${word.tokenIndex}`

  const stop = useCallback(() => {
    wish.current = null
    audioRef.current?.pause()
    setIsWaiting(false)
  }, [])

  // Another word, or a closed note: silence, and a clip that comes later does not play.
  useEffect(
    () => () => {
      stop()
      audioRef.current?.removeAttribute('src')
      setFailureMessage(null)
    },
    [name, stop],
  )

  async function play() {
    if (!word || wish.current === name) {
      return
    }

    const audio = (audioRef.current ??= new Audio())
    if (audio.hasAttribute('src')) {
      audio.currentTime = 0
      setFailureMessage(await start(audio))
      return
    }

    // A phone plays sound only when a tap asked for it. The clip can come seconds later.
    audio.load()
    wish.current = name
    setIsWaiting(true)
    setFailureMessage(null)
    let failure: string | null = null
    try {
      if (!window.sona?.reading) {
        throw new Error(NOT_READY_MESSAGE)
      }
      const { audioUrl, failureMessage: reason } = await window.sona.reading.ensureWordAudio({
        blockId: word.blockId,
        tokenIndex: word.tokenIndex,
      })
      if (!audioUrl) {
        failure = reason ?? NO_AUDIO
      } else if (wish.current === name) {
        audio.src = audioUrl
        failure = await start(audio)
      }
    } catch (error) {
      failure = explainError(error, NO_AUDIO)
    }

    if (wish.current === name) {
      wish.current = null
      setIsWaiting(false)
      setFailureMessage(failure)
    }
  }

  return { failureMessage, isSlow: useWait(isWaiting) !== 'none', play, stop }
}

/** Gives the reason when this clip cannot play. */
async function start(audio: HTMLAudioElement): Promise<string | null> {
  try {
    await audio.play()
    return null
  } catch (error) {
    if (error instanceof DOMException && error.name === 'NotSupportedError') {
      audio.removeAttribute('src')
      return NO_AUDIO
    }
    // It was stopped, or the browser wants a new click. The button still works then.
    return null
  }
}

export type WordSound = ReturnType<typeof useWordSound>
