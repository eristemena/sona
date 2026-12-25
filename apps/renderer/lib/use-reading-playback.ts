'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReadingPlaybackState } from '@sona/domain/content'

interface UseReadingPlaybackOptions {
  audioUrl: string | null
  initialTimeMs: number
  playbackRate: number
  fallbackDurationMs: number | null
  onTimeChange: (currentTimeMs: number) => void
  onPlaybackStateChange: (state: ReadingPlaybackState) => void
}

/** The browser itself tells the time only 4 times a second. A short word needs more. */
const TIME_STEP_MS = 50

export function useReadingPlayback(options: UseReadingPlaybackOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const [durationMs, setDurationMs] = useState<number>(options.fallbackDurationMs ?? 0)
  const playableAudioSrc = options.audioUrl
  const onTimeChange = useRef(options.onTimeChange)
  onTimeChange.current = options.onTimeChange

  useEffect(() => {
    setDurationMs(options.fallbackDurationMs ?? 0)
  }, [options.fallbackDurationMs])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
      return
    }

    audio.pause()
    audio.load()
  }, [playableAudioSrc])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    const handleLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDurationMs(Math.round(audio.duration * 1000))
      }

      if (options.initialTimeMs > 0) {
        audio.currentTime = options.initialTimeMs / 1000
      }

      audio.playbackRate = options.playbackRate
    }

    const handleTimeUpdate = () => {
      options.onTimeChange(Math.round(audio.currentTime * 1000))
    }

    const handlePlay = () => {
      options.onPlaybackStateChange('playing')
    }

    const handlePause = () => {
      if (audio.ended) {
        return
      }

      options.onPlaybackStateChange('paused')
    }

    const handleEnded = () => {
      options.onTimeChange(0)
      options.onPlaybackStateChange('ended')
    }

    audio.addEventListener('loadedmetadata', handleLoadedMetadata)
    audio.addEventListener('timeupdate', handleTimeUpdate)
    audio.addEventListener('play', handlePlay)
    audio.addEventListener('pause', handlePause)
    audio.addEventListener('ended', handleEnded)

    return () => {
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata)
      audio.removeEventListener('timeupdate', handleTimeUpdate)
      audio.removeEventListener('play', handlePlay)
      audio.removeEventListener('pause', handlePause)
      audio.removeEventListener('ended', handleEnded)
    }
  }, [options])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    let frame = 0
    let lastTimeMs = 0
    const follow = () => {
      const timeMs = Math.round(audio.currentTime * 1000)
      if (Math.abs(timeMs - lastTimeMs) >= TIME_STEP_MS) {
        lastTimeMs = timeMs
        onTimeChange.current(timeMs)
      }
      frame = requestAnimationFrame(follow)
    }
    const start = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(follow)
    }
    const stop = () => cancelAnimationFrame(frame)

    audio.addEventListener('playing', start)
    audio.addEventListener('pause', stop)
    audio.addEventListener('ended', stop)
    audio.addEventListener('emptied', stop)
    return () => {
      stop()
      audio.removeEventListener('playing', start)
      audio.removeEventListener('pause', stop)
      audio.removeEventListener('ended', stop)
      audio.removeEventListener('emptied', stop)
    }
  }, [])

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = options.playbackRate
    }
  }, [options.playbackRate])

  async function play() {
    const audio = audioRef.current
    if (!audio || !playableAudioSrc) {
      return
    }

    options.onPlaybackStateChange('buffering')

    try {
      const result = audio.play()
      if (typeof result?.catch === 'function') {
        await result.catch(() => undefined)
      }
    } catch {
      options.onPlaybackStateChange('paused')
    }
  }

  function pause() {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.pause()
  }

  function replay() {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.currentTime = 0
    options.onTimeChange(0)
    void play()
  }

  function seek(nextTimeMs: number) {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    audio.currentTime = Math.max(0, nextTimeMs) / 1000
    options.onTimeChange(Math.max(0, nextTimeMs))
  }

  return {
    audioRef,
    durationMs,
    playableAudioSrc,
    play,
    pause,
    replay,
    seek,
  }
}
