'use client'

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react'

import { splitWords, type BuildLine } from '@sona/domain/content/build-line'
import type { PlayableReadingAudioAsset } from '@sona/domain/content/reading-audio'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

import { readSounds, waitForSound } from './sound-starts'
import { useKaraokeSync } from './use-karaoke-sync'
import { useWait } from './use-wait'
import { explainError } from './web-api'

const NO_VOICE = 'The voice does not play.'
/** The learner did not ask for this voice, so a tap can start it when it is late. */
const PATIENCE_MS = 3000
/** The browser itself tells the time only 4 times a second. A short word needs more. */
const TIME_STEP_MS = 50

interface VoiceState {
  status: 'idle' | 'waiting' | 'playing' | 'paused'
  timeMs: number
  /** Why the voice did not play after a tap. Without a tap, nothing is said. */
  failure: string | null
  /** It started without a tap. */
  isByItself: boolean
  /** The way into a new line: it needs a tap, the tap did not help, or the voice spoke. */
  entry: 'tap' | 'failed' | 'open'
}

/** A line without a clip gets one when it speaks. */
export interface VoiceLine extends Pick<BuildLine, 'blockId' | 'korean'> {
  clip: PlayableReadingAudioAsset | null
  /** Of the clip, when it is not the speed of the round. */
  speed?: SpeechSpeed
}

interface BuildVoiceOptions {
  audioRef: RefObject<HTMLAudioElement | null>
  /** Empty when the page does not know them before it needs them. */
  lines: VoiceLine[]
  /** The number of the line to start with. */
  first?: number
  speed: SpeechSpeed
  /** The voice said the line to its end. */
  onEnd: () => void
}

/** One voice for all lines of a round. A phone allows the sound only where a tap started it once. */
export function useBuildVoice({ audioRef, first = 0, lines, onEnd, speed: firstSpeed }: BuildVoiceOptions) {
  const [state, setState] = useState<VoiceState>({
    status: 'idle',
    timeMs: 0,
    failure: null,
    isByItself: false,
    entry: 'tap',
  })
  const now = useRef(state)
  const update = useCallback((patch: Partial<VoiceState>) => {
    now.current = { ...now.current, ...patch }
    setState(now.current)
  }, [])

  const [speed, setSpeed] = useState(firstSpeed)
  const speedNow = useRef(speed)
  const [line, setLine] = useState(lines[first] ?? null)
  const lineNow = useRef(line)

  const nameOf = ({ blockId }: VoiceLine) => `${speedNow.current} ${blockId}`
  const clips = useRef(new Map(lines.flatMap(({ blockId, clip }) => (clip ? [[`${firstSpeed} ${blockId}`, clip]] : []))))
  /** The clips whose word times wait for the sound. */
  const refined = useRef(new Set<PlayableReadingAudioAsset>())
  /** The clip that is in the audio element. */
  const loaded = useRef<string | null>(null)
  /** Only the newest try may play or say something. */
  const latestTry = useRef(0)
  const patience = useRef<number | undefined>(undefined)
  const isOpen = useRef(true)

  /** Reads the clip, so the browser has it, and the yellow word waits for the sound. */
  const refine = useCallback(
    (name: string) => {
      const clip = clips.current.get(name)
      if (!clip?.audioUrl || refined.current.has(clip)) {
        return
      }
      refined.current.add(clip)
      void readSounds(clip.audioUrl).then((sounds) => {
        if (sounds && isOpen.current && clips.current.get(name) === clip) {
          const better = { ...clip, timings: waitForSound(clip.timings, sounds) }
          refined.current.add(better)
          clips.current.set(name, better)
          update({})
        }
      })
    },
    [update],
  )

  /** Gives the reason when there is no clip. The voice only says the text on the page. */
  async function ask(one: VoiceLine): Promise<string | null> {
    const name = nameOf(one)
    try {
      const { blockId, korean } = one
      const clip = await window.sona.listen.ensureClip({ blockId, korean, speed: speedNow.current })
      if (clip.state !== 'ready' || !clip.audioUrl) {
        return clip.failureMessage ?? NO_VOICE
      }
      clips.current.set(name, clip)
      return null
    } catch (error) {
      return explainError(error, NO_VOICE)
    }
  }

  /** Stops the voice. The state changes first, so the "pause" of the browser finds nothing to do. */
  function silence(patch: Partial<VoiceState>) {
    latestTry.current += 1
    window.clearTimeout(patience.current)
    update(patch)
    audioRef.current?.pause()
  }

  function fail(message: string) {
    silence(
      now.current.isByItself
        ? { status: 'idle', timeMs: 0, entry: 'tap' }
        : { status: 'idle', timeMs: 0, entry: 'failed', failure: message },
    )
  }

  function speak(one: VoiceLine | null, timeMs: number, isByItself: boolean) {
    const audio = audioRef.current
    if (!audio || !one) {
      return
    }
    silence({ status: 'waiting', timeMs, isByItself, failure: null })
    const thisTry = latestTry.current
    if (isByItself) {
      patience.current = window.setTimeout(() => fail(NO_VOICE), PATIENCE_MS)
    }

    const start = () => {
      const name = nameOf(one)
      const clip = clips.current.get(name)!
      refine(name)
      if (loaded.current !== name) {
        loaded.current = name
        audio.src = clip.audioUrl!
        audio.load()
        audio.playbackRate = clip.playbackRate ?? 1
      }
      if (Math.abs(audio.currentTime * 1000 - timeMs) > TIME_STEP_MS) {
        audio.currentTime = timeMs / 1000
      }
      Promise.resolve(audio.play()).catch((error: unknown) => {
        // A clip that does not work has its own event.
        if (thisTry === latestTry.current && error instanceof DOMException && error.name === 'NotAllowedError') {
          fail(NO_VOICE)
        }
      })
    }

    if (clips.current.has(nameOf(one))) {
      // In the same moment as the tap, or the browser can refuse it.
      start()
      return
    }
    if (!loaded.current) {
      // A phone plays sound only when a tap asked for it. The clip can come seconds later.
      audio.load()
    }
    void ask(one).then((reason) => {
      if (thisTry !== latestTry.current) {
        return
      }
      if (reason === null) {
        start()
      } else {
        fail(reason)
      }
    })
  }

  function play() {
    speak(lineNow.current, now.current.status === 'paused' ? now.current.timeMs : 0, false)
  }

  function pause() {
    const { entry, isByItself, status, timeMs } = now.current
    if (status === 'playing') {
      silence({ status: 'paused', timeMs: Math.round((audioRef.current?.currentTime ?? 0) * 1000) })
    } else if (isByItself) {
      fail(NO_VOICE)
    } else {
      silence({ status: timeMs > 0 ? 'paused' : 'idle', entry: entry === 'failed' ? 'tap' : entry })
    }
  }

  /** The other speed is another clip, so the line starts again. */
  function changeSpeed(next: SpeechSpeed) {
    if (next === speedNow.current) {
      return
    }
    const { status } = now.current
    speedNow.current = next
    setSpeed(next)
    // The buttons work also when this is not saved.
    window.sona.settings.saveReadingPreferences({ speed: next }).catch(() => undefined)
    if (status === 'playing' || status === 'waiting') {
      speak(lineNow.current, 0, false)
    } else if (status === 'paused') {
      update({ status: 'idle', timeMs: 0 })
    }
  }

  /** The next clip is there before it is needed, so there is almost no silence between two lines. */
  async function prepareNext() {
    const next = lineNow.current && lines[lines.indexOf(lineNow.current) + 1]
    if (next) {
      const name = nameOf(next)
      if (clips.current.has(name) || (await ask(next)) === null) {
        refine(name)
      }
    }
  }

  const onPlaying = () => {
    // It was stopped just before it started.
    if (now.current.status !== 'waiting') {
      return
    }
    window.clearTimeout(patience.current)
    update({ status: 'playing', entry: 'open' })
    void prepareNext()
  }

  const onPause = () => {
    // Not by Sona: the headphones, or another app on a phone.
    if (now.current.status === 'playing' && !audioRef.current?.ended) {
      pause()
    }
  }

  const onEnded = () => {
    if (now.current.status === 'playing') {
      update({ status: 'idle', timeMs: 0 })
      onEnd()
    }
  }

  const onError = () => {
    if (loaded.current) {
      clips.current.delete(loaded.current)
      loaded.current = null
      if (now.current.status === 'playing' || now.current.status === 'waiting') {
        fail(NO_VOICE)
      }
    }
  }

  // The player belongs to the page, because it stays for the next round.
  const handlers = useRef({ onEnded, onError, onPause, onPlaying })
  useEffect(() => {
    handlers.current = { onEnded, onError, onPause, onPlaying }
  })
  useEffect(() => {
    isOpen.current = true
    const audio = audioRef.current
    const listeners = {
      ended: () => handlers.current.onEnded(),
      error: () => handlers.current.onError(),
      pause: () => handlers.current.onPause(),
      playing: () => handlers.current.onPlaying(),
    }
    const events = Object.entries(listeners)
    events.forEach(([name, listener]) => audio?.addEventListener(name, listener))
    return () => {
      isOpen.current = false
      latestTry.current += 1
      window.clearTimeout(patience.current)
      events.forEach(([name, listener]) => audio?.removeEventListener(name, listener))
      audio?.pause()
    }
  }, [audioRef])

  useEffect(() => {
    if (lineNow.current) {
      refine(`${speedNow.current} ${lineNow.current.blockId}`)
    }
  }, [refine])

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
  }, [audioRef, isPlaying, update])

  const words = useMemo(() => (line ? splitWords(line.korean) : []), [line])
  const block = useMemo(() => ({ tokens: words.map(({ text }, index) => ({ index, surface: text })) }), [words])
  const isHeard = isPlaying || state.status === 'paused'
  const clip = isHeard && line ? (clips.current.get(`${speed} ${line.blockId}`) ?? null) : null
  const { highlightedTokenIndex } = useKaraokeSync(block, clip, state.timeMs)

  const wait = useWait(state.status === 'waiting' && !state.isByItself)
  const isOn = isPlaying || state.status === 'waiting'

  return {
    ...state,
    /** The learner hears it, or will soon. */
    isOn,
    isSlow: wait !== 'none',
    speed,
    /** Where the word of now starts and ends in the line. */
    spokenWord: highlightedTokenIndex === null ? null : (words[highlightedTokenIndex] ?? null),
    changeSpeed,
    forgetFailure: () => update({ failure: null }),
    /** Another line, or this one from its first word, without a tap on Play. */
    start(next: VoiceLine) {
      if (next.clip && next.speed) {
        clips.current.set(`${next.speed} ${next.blockId}`, next.clip)
      }
      lineNow.current = next
      setLine(next)
      update({ entry: 'open' })
      speak(next, 0, true)
    },
    stop: () => silence({ status: 'idle', timeMs: 0, failure: null }),
    toggle: isOn ? pause : play,
  }
}

export type BuildVoice = ReturnType<typeof useBuildVoice>
