'use client'

import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'

import type { CheckedLine, ExerciseRound } from '@sona/domain/content/exercise'

import {
  move,
  moveTo,
  place,
  placedPieces,
  putLine,
  startPieces,
  takeBack,
  takeBackLast,
  type Pieces,
} from './exercise-pieces'
import { useBuildVoice } from './use-build-voice'
import { useWait } from './use-wait'
import { explainError } from './web-api'

/**
 * "Check" and "Next line" are the same place, so a double tap would skip the line. On a phone, "Next piece" and "Build
 * this line again" are the same place too.
 */
const NO_DOUBLE_TAP_MS = 500

type Step =
  | { kind: 'build' }
  /** The server compares, or looks for the next piece. */
  | { kind: 'asking' }
  | { kind: 'line'; answer: CheckedLine }
  /** The line was edited and prepared again, or it is gone. */
  | { kind: 'changed' }

interface ExerciseRoundOptions {
  audioRef: RefObject<HTMLAudioElement | null>
  round: ExerciseRound
  /** How many lines the next round has. Claude can prepare some in the meantime. */
  onMore: (more: number | null) => void
  /** The learner left the last line. */
  onDone: () => void
}

/** The steps of a round of "Build from meaning". The server keeps the place, so the learner can come back to it. */
export function useExerciseRound({
  audioRef,
  onDone,
  onMore,
  round: { answer: firstAnswer, id: roundId, lines, place: firstPlace, speed },
}: ExerciseRoundOptions) {
  const [index, setIndex] = useState(firstPlace)
  const line = lines[index]!
  const [step, setStep] = useState<Step>(firstAnswer ? { kind: 'line', answer: firstAnswer } : { kind: 'build' })
  const [pieces, setPieces] = useState(() => startPieces(line))
  const [form, setForm] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  /** Of the last piece that came to the paper, for a screen reader. */
  const [placedAt, setPlacedAt] = useState<number | null>(null)
  /** By the id of its line. A breakdown can bring a newer one, also when the learner is at the next line. */
  const [newMeanings, setNewMeanings] = useState<ReadonlyMap<string, string>>(new Map())
  // The page does not know a line of a lesson before "Check", so the voice gets each one then.
  const voice = useBuildVoice({ audioRef, lines: [], speed, onEnd: () => undefined })
  const wait = useWait(step.kind === 'asking')

  const isOpen = useRef(true)
  useEffect(() => {
    isOpen.current = true
    return () => {
      isOpen.current = false
    }
  }, [])

  function speak({ blockId, clip, lesson, speed }: CheckedLine) {
    voice.start({ blockId, korean: lesson.text, clip, speed })
  }
  const speakFirst = useRef(() => firstAnswer && speak(firstAnswer))
  // The learner came back to a checked line.
  useEffect(() => void speakFirst.current(), [])

  /** The page never waits for it. When it does not arrive, the learner comes back one step earlier. */
  function save(line: string | null) {
    window.sona.build
      .goTo({ round: roundId!, line })
      .then((result) => result && onMore(result.more))
      .catch(() => undefined)
  }

  const isLast = index === lines.length - 1
  const isOver = step.kind === 'line' || step.kind === 'changed'
  const canBuild = step.kind === 'build'
  const canCheck = pieces.line.length > 0 && form !== null

  /** The line of the lesson again is nothing to build again. */
  const canBuildAgain = step.kind === 'line' && step.answer.result !== 'same'

  /** When this line started again. */
  const againAt = useRef(0)
  const shownAt = useRef(0)
  useLayoutEffect(() => {
    shownAt.current = Date.now()
  }, [index, isOver])

  function change(next: Pieces) {
    if (canBuild && next !== pieces) {
      setPieces(next)
      setPlacedAt(next.line.length > pieces.line.length ? next.at - 1 : null)
      setFailure(null)
    }
  }

  function choose(next: string | null) {
    if (canBuild) {
      setForm(next)
      setFailure(null)
    }
  }

  /** One question at a time. Everything on the paper stays when the server does not answer. */
  async function ask<Answer>(question: () => Promise<Answer>, use: (answer: Answer) => void) {
    if (!canBuild) {
      return
    }
    setStep({ kind: 'asking' })
    try {
      const answer = await question()
      if (isOpen.current) {
        setFailure(null)
        use(answer)
      }
    } catch (error) {
      if (isOpen.current) {
        setStep({ kind: 'build' })
        setFailure(explainError(error, 'The line could not be compared.'))
      }
    }
  }

  const compare = (built: Pick<Parameters<typeof window.sona.build.check>[0], 'pieces' | 'form'>) =>
    window.sona.build.check({ round: roundId!, id: line.id, ...built }).then((answer) => () => {
      if (answer.kind === 'changed') {
        setStep(answer)
        return
      }
      setStep({ kind: 'line', answer })
      speak(answer)
    })
  const showLine = () => compare({ pieces: [], form: null })

  const isDoubleTap = (since: number) => Date.now() - since < NO_DOUBLE_TAP_MS

  function start(number: number) {
    save(lines[number]!.id)
    setIndex(number)
    setStep({ kind: 'build' })
    setPieces(startPieces(lines[number]!))
    setForm(null)
    setPlacedAt(null)
  }

  function goOn() {
    if (isDoubleTap(shownAt.current)) {
      return
    }
    voice.stop()
    if (isLast) {
      save(null)
      onDone()
    } else {
      start(index + 1)
    }
  }

  function buildAgain() {
    if (canBuildAgain && !isDoubleTap(shownAt.current)) {
      voice.stop()
      start(index)
      againAt.current = Date.now()
    }
  }

  return {
    index,
    isLast,
    line,
    meaning: newMeanings.get(line.id) ?? line.meaning,
    setNewMeaning: (meaning: string) => setNewMeanings((before) => new Map(before).set(line.id, meaning)),
    step,
    pieces,
    form,
    failure,
    placedAt,
    voice,
    /** The line of the learner, or of the lesson, is there. "Next line" is the way on. */
    isOver,
    canBuildAgain,
    /** The same line with an empty paper. */
    buildAgain,
    canCheck,
    isSlow: wait !== 'none',
    pressMain: isOver
      ? goOn
      : () => void (canCheck && ask(() => compare({ pieces: placedPieces(pieces), form }), (use) => use())),
    choose,
    place: (number: number) => change(place(pieces, number)),
    takeBack: (number: number) => change(takeBack(pieces, number)),
    takeBackLast: () => change(takeBackLast(pieces)),
    move: (by: -1 | 1) => change(move(pieces, by)),
    moveTo: (at: number) => change(moveTo(pieces, at)),
    showLine: () => void ask(showLine, (use) => use()),
    /** When all of them are right, it shows the line. */
    showNextPiece: () =>
      !isDoubleTap(againAt.current) &&
      void ask(
        async () => {
          const next = await window.sona.build.nextPiece({ id: line.id, pieces: placedPieces(pieces), form })
          if (next.kind === 'done') {
            return showLine()
          }
          return () => {
            if (next.kind === 'changed') {
              setStep(next)
              return
            }
            setStep({ kind: 'build' })
            if (next.kind === 'form') {
              setForm(next.form)
            } else {
              setPieces(putLine(pieces, next.pieces, next.place))
              setPlacedAt(next.place)
            }
          }
        },
        (use) => use(),
      ),
  }
}

export type ExerciseSteps = ReturnType<typeof useExerciseRound>
