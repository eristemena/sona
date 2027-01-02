'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { ReadingSessionProgress, ReadingSessionSnapshot } from '@sona/domain/content'
import type { ReadingAudioAsset } from '@sona/domain/contracts/content-reading'
import type { KeepPlaying, SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { readSounds, waitForSound } from './sound-starts'
import { resolveKaraokeTimings, useKaraokeSync } from './use-karaoke-sync'
import { useReadingLog } from './use-reading-session'
import { useScreenOn } from './use-screen-on'
import { errorStatus, explainError } from './web-api'

const NO_AUDIO = 'Audio is unavailable right now. You can still read the text.'
/** The browser itself tells the time only 4 times a second. A short word needs more. */
const TIME_STEP_MS = 50
/** The silence before a sentence starts again. In that time a second click on the button also counts. */
const REST_MS = 1000
/** After this, "Previous" starts the same sentence again. */
const ONCE_MORE_AFTER_MS = 1000

export type PlayerStatus =
  | 'idle'
  /** The learner wants to hear it, and there is no voice yet. */
  | 'waiting'
  | 'playing'
  /** The short silence before the same sentence starts again. */
  | 'resting'
  | 'paused'
  /** The sentence was played to its end, and the voice stays there although it could go on. */
  | 'holding'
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

/** Plays a lesson, one sentence after the other. */
export function useLessonPlayer(
  { blocks, contentItemId, keepPlaying: savedKeepPlaying, progress, speed: savedSpeed }: ReadingSessionSnapshot,
  /** Opens at this line, only to look. The saved place stays until the learner plays or chooses a line. */
  line: number | null = null,
  onLookEnd?: () => void,
) {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { logWord, savePlace, saveWords } = useReadingLog(contentItemId)

  const [isLook, setIsLook] = useState(() => line !== null && blocks[line - 1] !== undefined)
  const isLookNow = useRef(isLook)
  const [state, setState] = useState<PlayerState>(() => {
    const looked = isLook ? blocks[line! - 1] : undefined
    if (looked) {
      return { blockId: looked.id, status: 'idle', timeMs: 0, isHeard: false, failure: null }
    }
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

  const [speed, setSpeed] = useState(savedSpeed)
  const speedNow = useRef(speed)
  const [keepPlaying, setKeepPlaying] = useState(savedKeepPlaying)
  const keepPlayingNow = useRef(keepPlaying)
  const restTimer = useRef<number | undefined>(undefined)

  /** A sentence has one clip for each speed. */
  const clipOf = useCallback((blockId: string) => `${speedNow.current} ${blockId}`, [])

  const clips = useRef(new Map<string, ReadingAudioAsset>())
  /** The sentence that should play as soon as it can. */
  const wish = useRef<string | null>(null)
  /** The clips of the two requests that can run: one for the wish, and one for the sentence after the one that plays. */
  const asked = useRef<{ wish: string | null; ahead: string | null }>({ wish: null, ahead: null })
  /** The clip that is in the audio element. */
  const loaded = useRef<string | null>(null)
  const hasUnsavedPlace = useRef(false)
  /** The voice does not go on after this sentence by itself. */
  const heldBlock = useRef<string | null>(null)
  const isOpen = useRef(true)

  const indexOf = (blockId: string | null) => blocks.findIndex(({ id }) => id === blockId)
  const nextId = () => blocks[indexOf(now.current.blockId) + 1]?.id
  const nextClip = () => {
    const next = nextId()
    return next ? clipOf(next) : null
  }

  const save = useCallback(() => {
    if (isLookNow.current) {
      return
    }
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
      playbackRate: progress.playbackRate,
      currentTimeMs: timeMs,
      highlightedTokenIndex:
        isHeard && blockId
          ? (resolveKaraokeTimings(block ?? null, clips.current.get(clipOf(blockId)) ?? null).timings.find(
              ({ startMs, endMs }) => timeMs >= startMs && timeMs < endMs,
            )?.tokenIndex ?? null)
          : null,
    })
  }, [blocks, clipOf, progress.playbackRate, savePlace])

  function ask(blockId: string, kind: 'wish' | 'ahead') {
    const name = clipOf(blockId)
    asked.current[kind] = name

    window.sona.reading
      .ensureBlockAudio(blockId, speedNow.current)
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
          keep(name, clip)
        } else if (wish.current && clipOf(wish.current) === name) {
          fail(clip.failureMessage ?? NO_AUDIO, 'isLimit' in clip && clip.isLimit)
          return
        }
        serveWish()
        // The learner went to another place while this was made. A sentence that failed is not asked again here.
        if (now.current.status === 'playing' && name !== nextClip()) {
          askAhead()
        }
      })
  }

  function keep(name: string, clip: ReadingAudioAsset) {
    clips.current.set(name, clip)
    if (clip.timings.length === 0) {
      return
    }
    // Playing does not wait for this. It is there long before the first pause.
    void readSounds(clip.audioUrl!).then((sounds) => {
      if (sounds && isOpen.current && clips.current.get(name) === clip) {
        clips.current.set(name, { ...clip, timings: waitForSound(clip.timings, sounds) })
        update({})
      }
    })
  }

  function serveWish() {
    const blockId = wish.current
    // A sentence that plays already has what it needs.
    if (!blockId || !audioRef.current || now.current.status !== 'waiting') {
      return
    }
    if (clips.current.has(clipOf(blockId))) {
      start(blockId)
    } else if (asked.current.ahead !== clipOf(blockId) && !asked.current.wish) {
      // While one request runs, only the newest wish waits. A fast click on Next does not make ten clips.
      ask(blockId, 'wish')
    }
  }

  function askAhead() {
    const next = nextId()
    if (keepPlayingNow.current === true && next && !asked.current.ahead && asked.current.wish !== clipOf(next) && !clips.current.has(clipOf(next))) {
      ask(next, 'ahead')
    }
  }

  function fail(message: string, isLimit = false) {
    wish.current = null
    update({ status: 'idle', failure: { message, isLimit }, isHeard: false })
  }

  function start(blockId: string) {
    const audio = audioRef.current!
    const name = clipOf(blockId)
    const clip = clips.current.get(name)!
    if (loaded.current !== name) {
      loaded.current = name
      audio.src = clip.audioUrl!
      audio.load()
      audio.playbackRate = clip.playbackRate ?? 1
    }
    if (clip.durationMs && now.current.timeMs >= clip.durationMs) {
      // The place was saved in a slower clip.
      update({ timeMs: 0 })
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

  /** The next place that is saved is a real one. */
  function endLook() {
    if (isLookNow.current) {
      isLookNow.current = false
      setIsLook(false)
      onLookEnd?.()
    }
  }

  function goTo(blockId: string, shouldPlay: boolean) {
    endLook()
    hasUnsavedPlace.current = false
    silence({ blockId, status: shouldPlay ? 'waiting' : 'idle', timeMs: 0, isHeard: false, failure: null })
    wish.current = shouldPlay ? blockId : null
    save()
    serveWish()
  }

  /** The learner chooses a sentence. When it was playing, it goes on there. */
  function choose(blockId: string, shouldPlay = false) {
    const isPlaying = isOn(now.current.status)
    if (blockId !== now.current.blockId || shouldPlay || now.current.status === 'finished' || isLookNow.current) {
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
    const next = nextId()
    if (status === 'holding' && next && keepPlayingNow.current === true) {
      goTo(next, true)
      return
    }

    unlock()
    wish.current = blockId
    update({ status: 'waiting', failure: null })
    if (isLookNow.current) {
      // At once, also when the sound does not come.
      endLook()
      save()
    }
    serveWish()
  }

  function pause() {
    const before = now.current.status
    wish.current = null
    silence({
      status: 'paused',
      ...(before === 'playing' && audioRef.current ? { timeMs: Math.round(audioRef.current.currentTime * 1000) } : {}),
    })
    if (before !== 'waiting') {
      save()
    }
  }

  /** The other speed is another clip, so the sentence starts again. */
  function changeSpeed(next: SpeechSpeed) {
    if (next === speedNow.current) {
      return
    }
    speedNow.current = next
    setSpeed(next)
    // The buttons work also when this is not saved.
    window.sona.settings.saveReadingPreferences({ speed: next }).catch(() => undefined)

    const { blockId, failure, status, timeMs } = now.current
    const isPlaying = isOn(status)
    if (blockId && (isPlaying || timeMs > 0 || failure)) {
      goTo(blockId, isPlaying)
    }
  }

  function changeKeepPlaying(next: KeepPlaying) {
    keepPlayingNow.current = next
    setKeepPlaying(next)
    window.sona.settings.saveReadingPreferences({ keepPlaying: next }).catch(() => undefined)
    // The button goes through all choices, so only the one that stays may ask for a clip or end a rest.
    decideSoon()
  }

  function decideSoon() {
    window.clearTimeout(restTimer.current)
    restTimer.current = window.setTimeout(() => {
      if (now.current.status === 'playing') {
        askAhead()
      } else if (now.current.status === 'resting') {
        if (repeats()) {
          play()
        } else {
          goOnOrStop()
        }
      }
    }, REST_MS)
  }

  /** Not in a page that nobody sees, or it would never end. */
  const repeats = () => keepPlayingNow.current === 'repeat' && document.visibilityState !== 'hidden'

  function goOnOrStop() {
    const next = nextId()
    const canGoOn = next && keepPlayingNow.current === true
    const isHeld = heldBlock.current === now.current.blockId
    if (canGoOn && !isHeld) {
      goTo(next, true)
      return
    }
    wish.current = null
    update({ status: canGoOn ? 'holding' : next ? 'idle' : 'finished', timeMs: 0, isHeard: false })
    save()
  }

  const onPlaying = () => {
    // It was paused, or another sentence was chosen, just before it started.
    if (!wish.current || clipOf(wish.current) !== loaded.current) {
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

    if (repeats()) {
      update({ status: 'resting', timeMs: 0, isHeard: false })
      decideSoon()
    } else {
      goOnOrStop()
    }
  }

  const onError = () => {
    const name = loaded.current
    if (name) {
      loaded.current = null
      clips.current.delete(name)
      if (now.current.blockId && name === clipOf(now.current.blockId) && now.current.status !== 'idle') {
        fail(NO_AUDIO)
      }
    }
  }

  useScreenOn(isOn(state.status), keepPlaying === 'repeat')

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
      window.clearTimeout(restTimer.current)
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
  const clip = (state.isHeard && state.blockId && clips.current.get(clipOf(state.blockId))) || null
  const { highlightedTokenIndex } = useKaraokeSync(block, clip, state.timeMs)

  useEffect(() => {
    const token = block?.tokens.find(({ index }) => index === highlightedTokenIndex)
    if (block && token) {
      logWord(block.id, token.normalized?.trim() || token.surface.trim())
    }
  }, [block, highlightedTokenIndex, logWord])

  const holdAfter = useCallback((blockId: string | null) => void (heldBlock.current = blockId), [])

  const step = (by: number) => {
    const next = blocks[indexOf(now.current.blockId) + by]
    if (next) {
      choose(next.id)
    }
  }

  /** As in a music player: first the start of this sentence, then the sentence before. */
  function previous() {
    const { blockId, status, timeMs } = now.current
    const isFirst = indexOf(blockId) === 0
    if (blockId && status !== 'idle' && (isFirst || status === 'holding' || timeMs > ONCE_MORE_AFTER_MS)) {
      unlock()
      goTo(blockId, isOn(status) || status === 'holding')
    } else {
      step(-1)
    }
  }

  return {
    ...state,
    audioProps: { onEnded, onError, onPause, onPlaying, ref: audioRef },
    index: indexOf(state.blockId),
    /** Nothing is saved yet. */
    isLook,
    isLast: indexOf(state.blockId) === blocks.length - 1,
    /** The learner wants to hear it: it plays, or it will soon. */
    isOn: isOn(state.status),
    keepPlaying,
    speed,
    /** How much of the sentence was heard, from 0 to 1. */
    part: state.status === 'holding' ? 1 : clip?.durationMs ? Math.min(1, state.timeMs / clip.durationMs) : 0,
    spokenTokenIndex: highlightedTokenIndex,
    changeKeepPlaying,
    changeSpeed,
    choose,
    /** At the end of this sentence the voice waits, and Play goes to the next one. Null: it goes on by itself. */
    holdAfter,
    closeFailure: () => update({ failure: null }),
    next: () => step(1),
    pause,
    play,
    previous,
  }
}

function isOn(status: PlayerStatus): boolean {
  return status === 'playing' || status === 'waiting' || status === 'resting'
}

/** The words of the database are older than this page. */
function toSavedState(status: PlayerStatus): ReadingSessionProgress['playbackState'] {
  return status === 'finished' ? 'ended' : status === 'waiting' || status === 'resting' || status === 'holding' ? 'idle' : status
}

export type LessonPlayer = ReturnType<typeof useLessonPlayer>
