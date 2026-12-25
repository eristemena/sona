'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ReadingSessionProgress, ReadingSessionSnapshot } from '@sona/domain/content'
import type { ReadingAudioAsset } from '@sona/domain/contracts/content-reading'

import { resolveKaraokeTimings, useKaraokeSync } from './use-karaoke-sync'
import { useReadingLog } from './use-reading-session'
import { errorStatus, explainError } from './web-api'

const NO_AUDIO = 'Audio is unavailable right now. You can still read the text.'
/** The browser itself tells the time only 4 times a second. A short word needs more. */
const TIME_STEP_MS = 50

export type PlayerStatus =
  | 'idle'
  /** The learner wants to hear it, and there is no voice yet. */
  | 'waiting'
  | 'playing'
  | 'paused'
  /** The last sentence was played to its end. */
  | 'finished'

interface PlayerState {
  blockId: string | null
  status: PlayerStatus
  timeMs: number
  /** The voice of this sentence has really started. Nothing is yellow before that. */
  isHeard: boolean
  /** Why this sentence has no audio. */
  failure: AudioFailure | null
}

export interface AudioFailure {
  message: string
  /** Another try does not help now. */
  isLimit: boolean
}

type Clips = Map<string, ReadingAudioAsset>

/** Plays a lesson, one sentence after the other. */
export function useLessonPlayer({ blocks, contentItemId, keepPlaying, progress }: ReadingSessionSnapshot) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { logWord, savePlace, saveWords } = useReadingLog(contentItemId)

  const [state, setState] = useState<PlayerState>(() => {
    const saved = blocks.find(({ id }) => id === progress.activeBlockId)
    return {
      blockId: (saved ?? blocks[0])?.id ?? null,
      status: saved && progress.currentTimeMs > 0 ? 'paused' : 'idle',
      timeMs: saved ? progress.currentTimeMs : 0,
      isHeard: false,
      failure: null,
    }
  })
  const now = useRef(state)
  const update = useCallback((patch: Partial<PlayerState>) => {
    now.current = { ...now.current, ...patch }
    setState(now.current)
  }, [])

  const [rate, setRate] = useState(progress.playbackRate)
  const rateNow = useRef(rate)

  const clips = useRef<Clips>(new Map())
  /** The sentence that should play as soon as it can. */
  const wish = useRef<string | null>(null)
  /** The two requests that can run: one for the wish, and one for the sentence after the one that plays. */
  const asked = useRef<{ wish: string | null; ahead: string | null }>({ wish: null, ahead: null })
  /** The clip that is in the audio element. */
  const loaded = useRef<string | null>(null)
  const hasUnsavedPlace = useRef(false)
  const isOpen = useRef(true)

  const indexOf = (blockId: string | null) => blocks.findIndex(({ id }) => id === blockId)
  const nextId = () => blocks[indexOf(now.current.blockId) + 1]?.id

  const save = useCallback(() => {
    if (now.current.status === 'playing' && audioRef.current) {
      // In a page that nobody sees, the small steps stand still.
      now.current = { ...now.current, timeMs: Math.round(audioRef.current.currentTime * 1000) }
    }
    const { blockId, isHeard, status, timeMs } = now.current
    const block = blocks.find(({ id }) => id === blockId)
    hasUnsavedPlace.current = status === 'playing'
    savePlace({
      activeBlockId: blockId,
      playbackState: toSavedState(status),
      playbackRate: rateNow.current,
      currentTimeMs: timeMs,
      highlightedTokenIndex:
        isHeard && blockId
          ? (resolveKaraokeTimings(block ?? null, clips.current.get(blockId) ?? null).timings.find(
              ({ startMs, endMs }) => timeMs >= startMs && timeMs < endMs,
            )?.tokenIndex ?? null)
          : null,
    })
  }, [blocks, savePlace])

  function ask(blockId: string, kind: 'wish' | 'ahead') {
    asked.current[kind] = blockId

    window.sona.reading
      .ensureBlockAudio(blockId)
      .catch((error: unknown) => ({
        failureMessage: explainError(error, NO_AUDIO),
        isLimit: errorStatus(error) === 429,
      }))
      .then((clip) => {
        asked.current[kind] = null
        if (!isOpen.current) {
          return
        }
        if ('audioUrl' in clip && clip.state === 'ready' && clip.audioUrl) {
          clips.current.set(blockId, clip)
        } else if (wish.current === blockId) {
          fail(clip.failureMessage ?? NO_AUDIO, 'isLimit' in clip && clip.isLimit)
          return
        }
        serveWish()
        // The learner went to another place while this was made. A sentence that failed is not asked again here.
        if (now.current.status === 'playing' && blockId !== nextId()) {
          askAhead()
        }
      })
  }

  function serveWish() {
    const blockId = wish.current
    // A sentence that plays already has what it needs.
    if (!blockId || !audioRef.current || now.current.status !== 'waiting') {
      return
    }
    if (clips.current.has(blockId)) {
      start(blockId)
    } else if (asked.current.ahead !== blockId && !asked.current.wish) {
      // While one request runs, only the newest wish waits. A fast click on Next does not make ten clips.
      ask(blockId, 'wish')
    }
  }

  function askAhead() {
    const next = nextId()
    if (keepPlaying && next && !asked.current.ahead && asked.current.wish !== next && !clips.current.has(next)) {
      ask(next, 'ahead')
    }
  }

  function fail(message: string, isLimit = false) {
    wish.current = null
    update({ status: 'idle', failure: { message, isLimit }, isHeard: false })
  }

  function start(blockId: string) {
    const audio = audioRef.current!
    if (loaded.current !== blockId) {
      loaded.current = blockId
      audio.src = clips.current.get(blockId)!.audioUrl!
      audio.load()
      audio.playbackRate = rateNow.current
    }
    if (Math.abs(audio.currentTime * 1000 - now.current.timeMs) > TIME_STEP_MS) {
      audio.currentTime = now.current.timeMs / 1000
    }

    Promise.resolve(audio.play()).catch((error: unknown) => {
      // The browser wants a new tap first. Every other reason has its own event.
      if (error instanceof DOMException && error.name === 'NotAllowedError' && wish.current === blockId) {
        wish.current = null
        update({ status: 'paused' })
      }
    })
  }

  /** Stops the voice. The state changes first, so the "pause" of the browser finds nothing to do. */
  function silence(patch: Partial<PlayerState>) {
    update(patch)
    audioRef.current?.pause()
  }

  function goTo(blockId: string, shouldPlay: boolean) {
    hasUnsavedPlace.current = false
    silence({ blockId, status: shouldPlay ? 'waiting' : 'idle', timeMs: 0, isHeard: false, failure: null })
    wish.current = shouldPlay ? blockId : null
    save()
    serveWish()
  }

  /** The learner chooses a sentence. When it was playing, it goes on there. */
  function choose(blockId: string, shouldPlay = false) {
    const isPlaying = now.current.status === 'playing' || now.current.status === 'waiting'
    if (blockId !== now.current.blockId || shouldPlay || now.current.status === 'finished') {
      unlock()
      goTo(blockId, shouldPlay || isPlaying)
    }
  }

  /** A phone plays sound only when a tap asked for it. The clip can come seconds later. */
  function unlock() {
    const audio = audioRef.current
    if (audio && !loaded.current) {
      audio.load()
    }
  }

  function play() {
    const { blockId, status } = now.current
    const first = blocks[0]?.id
    if (!blockId || !first) {
      return
    }
    if (status === 'finished') {
      goTo(first, true)
      return
    }

    unlock()
    wish.current = blockId
    update({ status: 'waiting', failure: null })
    serveWish()
  }

  function pause() {
    const wasWaiting = now.current.status === 'waiting'
    wish.current = null
    silence({
      status: 'paused',
      ...(wasWaiting || !audioRef.current ? {} : { timeMs: Math.round(audioRef.current.currentTime * 1000) }),
    })
    if (!wasWaiting) {
      save()
    }
  }

  function changeRate(nextRate: number) {
    rateNow.current = nextRate
    setRate(nextRate)
    if (audioRef.current) {
      audioRef.current.playbackRate = nextRate
    }
    save()
  }

  const onPlaying = () => {
    // It was paused, or another sentence was chosen, just before it started.
    if (wish.current !== loaded.current || !wish.current) {
      return
    }
    hasUnsavedPlace.current = true
    update({ status: 'playing', isHeard: true })
    askAhead()
  }

  const onPause = () => {
    // Not by Sona: the headphones, or another app on a phone.
    if (now.current.status === 'playing' && !audioRef.current?.ended) {
      pause()
    }
  }

  const onEnded = () => {
    if (now.current.status !== 'playing') {
      return
    }

    const next = nextId()
    if (next && keepPlaying) {
      goTo(next, true)
      return
    }
    wish.current = null
    update({ status: next ? 'idle' : 'finished', timeMs: 0, isHeard: false })
    save()
  }

  const onError = () => {
    const blockId = loaded.current
    if (blockId) {
      loaded.current = null
      clips.current.delete(blockId)
      if (blockId === now.current.blockId && now.current.status !== 'idle') {
        fail(NO_AUDIO)
      }
    }
  }

  // Follows the voice in small steps.
  const isPlaying = state.status === 'playing'
  useEffect(() => {
    if (!isPlaying) {
      return
    }

    let frame = 0
    const follow = () => {
      const timeMs = Math.round((audioRef.current?.currentTime ?? 0) * 1000)
      if (now.current.status === 'playing' && Math.abs(timeMs - now.current.timeMs) >= TIME_STEP_MS) {
        update({ timeMs })
      }
      frame = requestAnimationFrame(follow)
    }
    frame = requestAnimationFrame(follow)
    return () => cancelAnimationFrame(frame)
  }, [isPlaying, state.blockId, update])

  // React does not clean up when the page itself is closed. A phone only hides it.
  useEffect(() => {
    isOpen.current = true
    const audio = audioRef.current
    const saveAll = () => {
      if (hasUnsavedPlace.current) {
        save()
      }
      saveWords()
    }
    const saveWhenHidden = () => document.visibilityState === 'hidden' && saveAll()

    window.addEventListener('pagehide', saveAll)
    document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      isOpen.current = false
      window.removeEventListener('pagehide', saveAll)
      document.removeEventListener('visibilitychange', saveWhenHidden)
      if (now.current.status === 'playing') {
        now.current = { ...now.current, status: 'paused' }
      }
      wish.current = null
      saveAll()
      audio?.pause()
    }
  }, [save, saveWords])

  const block = useMemo(() => blocks.find(({ id }) => id === state.blockId) ?? null, [blocks, state.blockId])
  const clip = (state.isHeard && state.blockId && clips.current.get(state.blockId)) || null
  const { highlightedTokenIndex } = useKaraokeSync(block, clip, state.timeMs)

  useEffect(() => {
    const token = block?.tokens.find(({ index }) => index === highlightedTokenIndex)
    if (block && token) {
      logWord(block.id, token.normalized?.trim() || token.surface.trim())
    }
  }, [block, highlightedTokenIndex, logWord])

  const step = (by: number) => {
    const next = blocks[indexOf(now.current.blockId) + by]
    if (next) {
      choose(next.id)
    }
  }

  return {
    ...state,
    audioProps: { onEnded, onError, onPause, onPlaying, ref: audioRef },
    index: indexOf(state.blockId),
    rate,
    /** How much of the sentence was heard, from 0 to 1. */
    part: clip?.durationMs ? Math.min(1, state.timeMs / clip.durationMs) : 0,
    spokenTokenIndex: highlightedTokenIndex,
    changeRate,
    choose,
    closeFailure: () => update({ failure: null }),
    next: () => step(1),
    pause,
    play,
    previous: () => step(-1),
    /** The same sentence again, from its start. */
    repeat: () => now.current.blockId && choose(now.current.blockId, true),
  }
}

/** The words of the database are older than this page. */
function toSavedState(status: PlayerStatus): ReadingSessionProgress['playbackState'] {
  return status === 'finished' ? 'ended' : status === 'waiting' ? 'idle' : status
}

export type LessonPlayer = ReturnType<typeof useLessonPlayer>
