import { useEffect, useRef, useState } from 'react'

import type { ReadingBlock } from '@sona/domain/content'
import { isTooLongToBreakDown, type Breakdown, type BreakdownAnswer, type ShownBreakdown } from '@sona/domain/content/breakdown'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'

import type { useLineMeaning } from './use-line-meaning'
import { useWait } from './use-wait'
import { explainError, NOT_READY_MESSAGE } from './web-api'

const CHANGED = 'This line was changed. Reload the page.'
const FAILED = 'The breakdown could not be made.'
/** So long "Made again" stands there. */
const MADE_AGAIN_MS = 4000

/** What the note shows under the meaning. */
export type LineBreakdownView =
  | { kind: 'closed' }
  | { kind: 'open'; breakdown: Breakdown }
  /** The answer can come in a moment, so without grey lines at first. */
  | { kind: 'writing'; isSlow: boolean }
  | { kind: 'failed'; message: string }
  /** Claude says that there is nothing to break down. It stands there without a tap. */
  | { kind: 'nothing' }
  | { kind: 'too-long' }

/** "Make it again", at the end of the breakdown. */
export interface RemakeState {
  isWriting: boolean
  isMade: boolean
  failure: string | null
}

/**
 * How the current line is built. Claude is asked only after a tap or the key B, and it needs the meaning first. It closes
 * together with the meaning.
 */
export function useLineBreakdown(
  blocks: Array<Pick<ReadingBlock, 'id' | 'korean' | 'translation' | 'breakdown'>>,
  currentBlockId: string | null,
  language: MeaningLanguage,
  meaning: Pick<ReturnType<typeof useLineMeaning>, 'note' | 'setText' | 'textOf'>,
) {
  /** By what they were made from, as on the server. So a new one shows at all equal lines. */
  const [saved, setSaved] = useState(
    () =>
      new Map<string, ShownBreakdown | 'too-long'>(
        blocks.flatMap(({ breakdown, korean, translation }) => (breakdown ? [[nameOf(korean, translation), breakdown]] : [])),
      ),
  )
  /** The line that the learner wants to see broken down. */
  const [wantedId, setWantedId] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ blockId: string; message: string } | null>(null)
  const [remaking, setRemaking] = useState<ReadonlySet<string>>(new Set())
  const [remakeFailure, setRemakeFailure] = useState<{ blockId: string; message: string } | null>(null)
  const [madeAgainId, setMadeAgainId] = useState<string | null>(null)
  /** The line whose breakdown came after a wait. */
  const [arrivedId, setArrivedId] = useState<string | null>(null)
  /** The lines that the server was asked for, and that have no answer yet. */
  const asked = useRef(new Set<string>())

  const isMeaningOpen = meaning.note !== null
  const openId = isMeaningOpen ? currentBlockId : null
  const latestOpenId = useRef(openId)
  useEffect(() => {
    latestOpenId.current = openId
    // Another line, or a closed note: next time it is closed again, without old reasons.
    return () => {
      if (openId === null) {
        return
      }
      setWantedId(null)
      setFailure(null)
      setRemakeFailure(null)
      setMadeAgainId(null)
      setArrivedId(null)
    }
  }, [openId])

  useEffect(() => {
    if (madeAgainId) {
      const timer = window.setTimeout(() => setMadeAgainId(null), MADE_AGAIN_MS)
      return () => window.clearTimeout(timer)
    }
    return undefined
  }, [madeAgainId])

  const block = blocks.find(({ id }) => id === currentBlockId)
  const shown = block && (isTooLongToBreakDown(block.korean) ? 'too-long' : saved.get(nameOf(block.korean, meaning.textOf(block.id))))
  const canBeBroken = shown !== 'nothing' && shown !== 'too-long'
  const isWanted = canBeBroken && wantedId !== null && wantedId === currentBlockId
  const message = failure !== null && failure.blockId === block?.id ? failure.message : null
  const hasMeaning = meaning.note?.kind === 'text'
  const isWriting = isWanted && hasMeaning && !shown && message === null
  const wait = useWait(isWriting)

  // Also when the meaning came just now. A line that failed waits for "Try again".
  useEffect(() => {
    if (isWriting && currentBlockId) {
      void askFirst(currentBlockId)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentBlockId, isWriting])

  async function askFirst(blockId: string) {
    if (asked.current.has(blockId)) {
      return
    }
    asked.current.add(blockId)
    try {
      await ask(blockId, false)
      if (latestOpenId.current === blockId) {
        setArrivedId(blockId)
      }
    } catch (error) {
      // A reason belongs to an open note. After closing, the next tap asks again.
      if (latestOpenId.current === blockId) {
        setFailure({ blockId, message: reasonOf(error) })
      }
    } finally {
      asked.current.delete(blockId)
    }
  }

  /** Throws the reason when there is no breakdown for the Korean of this page. */
  async function ask(blockId: string, again: boolean) {
    if (!window.sona?.reading) {
      throw new Error(NOT_READY_MESSAGE)
    }
    const answer = await window.sona.reading.ensureBreakdown(blockId, language, again)
    const korean = blocks.find(({ id }) => id === blockId)?.korean
    const shownAnswer = readAnswer(answer, korean)
    const name = nameOf(korean, 'meaning' in answer ? answer.meaning : meaning.textOf(blockId))
    setSaved((before) => new Map(before).set(name, shownAnswer))
    if ('meaning' in answer) {
      // The two always belong together.
      meaning.setText(blockId, answer.meaning)
    }
  }

  async function makeAgain() {
    const blockId = currentBlockId
    if (!blockId || remaking.has(blockId)) {
      return
    }
    const wasNothing = shown === 'nothing'
    setRemaking((before) => new Set(before).add(blockId))
    setRemakeFailure(null)
    setMadeAgainId(null)
    setArrivedId(null)
    try {
      await ask(blockId, true)
      if (latestOpenId.current === blockId) {
        setMadeAgainId(blockId)
        setArrivedId(blockId)
        if (wasNothing) {
          setWantedId(blockId)
        }
      }
    } catch (error) {
      if (latestOpenId.current === blockId) {
        setRemakeFailure({ blockId, message: reasonOf(error) })
      }
    } finally {
      setRemaking((before) => new Set([...before].filter((id) => id !== blockId)))
    }
  }

  let view: LineBreakdownView | null = null
  if (hasMeaning && block) {
    view =
      shown === 'nothing' || shown === 'too-long'
        ? { kind: shown }
        : !isWanted
          ? { kind: 'closed' }
          : shown
            ? { kind: 'open', breakdown: shown }
            : message !== null
              ? { kind: 'failed', message }
              : { kind: 'writing', isSlow: wait !== 'none' }
  }

  const remake: RemakeState = {
    isWriting: Boolean(block && remaking.has(block.id)),
    isMade: Boolean(block && madeAgainId === block.id),
    failure: remakeFailure !== null && remakeFailure.blockId === block?.id ? remakeFailure.message : null,
  }

  return {
    /** Null without a meaning. */
    view,
    remake,
    /** Also while the meaning is still made. */
    isWanted,
    /** A breakdown came after a wait, and the learner is still there. */
    isJustThere: arrivedId !== null && arrivedId === openId,
    /** Opens it, or asks again after a failure. The meaning must be open, or open in the same moment. */
    open() {
      if (block && canBeBroken) {
        setFailure(null)
        setWantedId(block.id)
      }
    },
    close() {
      setWantedId(null)
      setArrivedId(null)
    },
    makeAgain,
  }
}

const nameOf = (korean: string | undefined, meaning: string | null | undefined) => JSON.stringify([korean, meaning])

function readAnswer(answer: BreakdownAnswer, korean: string | undefined): ShownBreakdown | 'too-long' {
  if (answer.kind === 'too-long') {
    return 'too-long'
  }
  // The lesson can be edited on another page. The breakdown of other Korean never shows here.
  if (answer.kind === 'changed' || answer.korean !== korean) {
    throw new LineChanged()
  }
  return answer.kind === 'nothing' ? 'nothing' : answer.breakdown
}

class LineChanged extends Error {}

const reasonOf = (error: unknown) => (error instanceof LineChanged ? CHANGED : explainError(error, FAILED))
