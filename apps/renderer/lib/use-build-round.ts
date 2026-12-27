'use client'

import { useLayoutEffect, useRef, useState, type RefObject } from 'react'

import { splitWords, type BuildLine, type BuildRound } from '@sona/domain/content/build-line'

import { checkOrder, isFull, nextWord, place, startWords, takeBack, takeBackLast, type Words } from './build-words'
import { useBuildVoice } from './use-build-voice'

/** "Check" and "Next line" are the same place, so a double tap would skip the line. */
const NO_DOUBLE_TAP_MS = 500

const wordsOf = ({ korean }: BuildLine) => splitWords(korean).map(({ text }) => text)

interface BuildRoundOptions {
  audioRef: RefObject<HTMLAudioElement | null>
  round: BuildRound
  /** The learner left the last line. */
  onDone: () => void
}

/** The steps of a round. Nothing of it is saved. */
export function useBuildRound({ audioRef, onDone, round: { lines, speed } }: BuildRoundOptions) {
  const [index, setIndex] = useState(0)
  /** First only the voice, then the words, then the line itself. */
  const [step, setStep] = useState<'listen' | 'build' | 'line'>('listen')
  const line = lines[index]!
  const [words, setWords] = useState(() => startWords(wordsOf(line)))
  const [isNotYet, setIsNotYet] = useState(false)
  /** The word of the last tap, for a screen reader. */
  const [placed, setPlaced] = useState<number | null>(null)

  const voice = useBuildVoice({
    audioRef,
    lines,
    speed,
    onEnd: () => setStep((before) => (before === 'listen' ? 'build' : before)),
  })

  const isLast = index === lines.length - 1
  /** What the large button does. */
  const main =
    step === 'line' || (step === 'listen' && voice.entry === 'failed')
      ? 'next'
      : step === 'listen' && voice.entry === 'tap'
        ? 'play'
        : 'check'

  const shownAt = useRef(0)
  useLayoutEffect(() => {
    shownAt.current = Date.now()
  }, [index, main])

  function change(next: Words, justPlaced: number | null = null) {
    if (next !== words) {
      setWords(next)
      setPlaced(justPlaced)
      setIsNotYet(false)
    }
  }

  function showLine() {
    setStep('line')
    setIsNotYet(false)
    voice.start(line)
  }

  function check() {
    if (step !== 'build' || !isFull(words)) {
      return
    }
    const { isRight, words: checked } = checkOrder(words, wordsOf(line))
    if (isRight) {
      showLine()
    } else {
      voice.forgetFailure()
      change(checked)
      setIsNotYet(true)
    }
  }

  function goOn() {
    if (Date.now() - shownAt.current < NO_DOUBLE_TAP_MS) {
      return
    }
    const next = lines[index + 1]
    if (!next) {
      onDone()
      return
    }
    setIndex(index + 1)
    setStep('listen')
    setWords(startWords(wordsOf(next)))
    setPlaced(null)
    voice.start(next)
  }

  /** The second tap of a double tap would stop the voice before it speaks. */
  function playLine() {
    if (!voice.isOn || voice.isSlow) {
      voice.toggle()
    }
  }

  const canBuild = step === 'build'

  return {
    index,
    isLast,
    isNotYet,
    /** Only when the learner may see it. */
    line: step === 'line' ? line : null,
    main,
    placed,
    step,
    voice,
    /** Before the voice said the line once, nobody knows them. */
    words: canBuild ? words : null,
    pressMain: main === 'play' ? playLine : main === 'next' ? goOn : check,
    place: (number: number) => canBuild && change(place(words, number), number),
    takeBack: (number: number) => canBuild && change(takeBack(words, number)),
    takeBackLast: () => canBuild && change(takeBackLast(words)),
    showNextWord() {
      const next = nextWord(words, wordsOf(line))
      if (next) {
        change(next)
      } else {
        showLine()
      }
    },
    showLine,
  }
}

export type Round = ReturnType<typeof useBuildRound>
