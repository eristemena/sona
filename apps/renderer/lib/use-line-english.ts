'use client'

import { useEffect, useRef, useState } from 'react'

import type { ReadingBlock } from '@sona/domain/content'
import { hasKorean } from '@sona/domain/content/korean-text'

import { useWait } from './use-wait'
import { explainError, NOT_READY_MESSAGE } from './web-api'

/** What the note says about the current line. */
export type LineEnglishNote =
  | { kind: 'english'; text: string }
  | { kind: 'writing' }
  /** The answer can come in a moment, so the note is still empty. */
  | { kind: 'soon' }
  | { kind: 'failed'; message: string }
  | { kind: 'no-korean' }

/** The English of the lines. It is hidden until the learner wants to see it, and hides again at the next line. */
export function useLineEnglish(blocks: ReadingBlock[], currentBlockId: string | null) {
  const [texts, setTexts] = useState(() => new Map(blocks.flatMap(({ english, id }) => (english ? [[id, english]] : []))))
  const [openBlockId, setOpenBlockId] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ blockId: string; message: string } | null>(null)
  /** The lines that the server was asked for, and that have no answer yet. */
  const asked = useRef(new Set<string>())

  useEffect(() => setOpenBlockId(null), [currentBlockId])

  const block = blocks.find(({ id }) => id === openBlockId && id === currentBlockId)
  const text = block && texts.get(block.id)
  const isWriting = Boolean(block && !text && hasKorean(block.korean) && failure?.blockId !== block.id)
  const wait = useWait(isWriting)

  async function ask(blockId: string) {
    if (asked.current.has(blockId)) {
      return
    }

    asked.current.add(blockId)
    setFailure(null)
    try {
      if (!window.sona?.reading) {
        throw new Error(NOT_READY_MESSAGE)
      }
      const lines = await window.sona.reading.ensureLineEnglish(blockId)
      // The lesson can be edited on another page. The English of other Korean never shows here.
      const good = lines.filter((line) => blocks.some(({ id, korean }) => id === line.blockId && korean === line.korean))
      setTexts((before) => new Map([...before, ...good.map((line) => [line.blockId, line.english] as const)]))
      if (!good.some((line) => line.blockId === blockId)) {
        setFailure({ blockId, message: 'This line was changed. Reload the page.' })
      }
    } catch (error) {
      setFailure({ blockId, message: explainError(error, 'The English could not be made.') })
    } finally {
      asked.current.delete(blockId)
    }
  }

  function open() {
    const current = blocks.find(({ id }) => id === currentBlockId)
    if (current) {
      setOpenBlockId(current.id)
      if (!texts.has(current.id) && hasKorean(current.korean)) {
        void ask(current.id)
      }
    }
  }

  let note: LineEnglishNote | null = null
  if (block) {
    note = text
      ? { kind: 'english', text }
      : !hasKorean(block.korean)
        ? { kind: 'no-korean' }
        : !isWriting
          ? { kind: 'failed', message: failure!.message }
          : { kind: wait === 'none' ? 'soon' : 'writing' }
  }

  return {
    /** Null while it is closed. */
    note,
    close: () => setOpenBlockId(null),
    open,
    textOf: (blockId: string) => texts.get(blockId),
  }
}
