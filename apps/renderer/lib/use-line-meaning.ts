'use client'

import { useEffect, useRef, useState } from 'react'

import type { LineText, ReadingBlock } from '@sona/domain/content'
import type { MeaningLanguage } from '@sona/domain/content/meaning-language'
import { hasKorean } from '@sona/domain/content/korean-text'

import { useWait } from './use-wait'
import { explainError, NOT_READY_MESSAGE } from './web-api'

/** What the note says about the current line. */
export type LineMeaningNote =
  | { kind: 'text'; text: string }
  | { kind: 'writing' }
  /** The answer can come in a moment, so the note is still empty. */
  | { kind: 'soon' }
  | { kind: 'failed'; message: string; isChanged: boolean }
  | { kind: 'no-korean' }

/** The translation of the lines. It is hidden until the learner wants to see it, and hides again at the next line. */
export function useLineMeaning(
  blocks: Array<Pick<ReadingBlock, 'id' | 'korean' | 'translation'>>,
  currentBlockId: string | null,
  language: MeaningLanguage,
  {
    changedMessage = 'This line was changed. Reload the page.',
    onTexts,
  }: { changedMessage?: string; onTexts?: (lines: LineText[]) => void } = {},
) {
  const [texts, setTexts] = useState(() => new Map(blocks.flatMap(({ id, translation }) => (translation ? [[id, translation]] : []))))
  const [openBlockId, setOpenBlockId] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ blockId: string; message: string } | null>(null)
  /** This page has an old text for them, so the text of the server never fits. */
  const [changedIds, setChangedIds] = useState<ReadonlySet<string>>(new Set())
  /** The lines that the server was asked for, and that have no answer yet. */
  const asked = useRef(new Set<string>())

  useEffect(() => setOpenBlockId(null), [currentBlockId])

  const block = blocks.find(({ id }) => id === openBlockId && id === currentBlockId)
  const text = block && texts.get(block.id)
  const isChanged = Boolean(block && changedIds.has(block.id))
  const message = isChanged ? changedMessage : failure?.blockId === block?.id ? failure?.message : undefined
  const isWriting = Boolean(block && !text && hasKorean(block.korean) && !message)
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
      const lines = await window.sona.reading.ensureLineText(blockId, language)
      // The lesson can be edited on another page. The text of other Korean never shows here.
      const good = lines.filter((line) => blocks.some(({ id, korean }) => id === line.blockId && korean === line.korean))
      setTexts((before) => new Map([...before, ...good.map((line) => [line.blockId, line.text] as const)]))
      onTexts?.(good)
      if (!good.some((line) => line.blockId === blockId)) {
        setChangedIds((before) => new Set([...before, blockId]))
      }
    } catch (error) {
      setFailure({ blockId, message: explainError(error, 'The meaning could not be made.') })
    } finally {
      asked.current.delete(blockId)
    }
  }

  function open() {
    const current = blocks.find(({ id }) => id === currentBlockId)
    if (current) {
      setOpenBlockId(current.id)
      if (!texts.has(current.id) && !changedIds.has(current.id) && hasKorean(current.korean)) {
        void ask(current.id)
      }
    }
  }

  let note: LineMeaningNote | null = null
  if (block) {
    note = text
      ? { kind: 'text', text }
      : !hasKorean(block.korean)
        ? { kind: 'no-korean' }
        : message
          ? { kind: 'failed', message, isChanged }
          : { kind: wait === 'none' ? 'soon' : 'writing' }
  }

  return {
    /** Null while it is closed. */
    note,
    close: () => setOpenBlockId(null),
    open,
    /** The server made this one together with another answer. */
    setText(blockId: string, text: string) {
      setTexts((before) => new Map(before).set(blockId, text))
      onTexts?.(blocks.flatMap(({ id, korean }) => (id === blockId ? [{ blockId, korean, text }] : [])))
    },
    textOf: (blockId: string) => texts.get(blockId),
  }
}
