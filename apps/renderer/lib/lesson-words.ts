import type { ReadingBlock } from '@sona/domain/content'

import type { Square } from './text-squares'

export interface LessonWord {
  tokenIndex: number
  text: string
  start: number
  end: number
}

export type SentencePart =
  | { kind: 'word'; word: LessonWord }
  /** `word` is the word that a sign touches. A click on the sign opens it. */
  | { kind: 'rest'; start: number; text: string; word: LessonWord | null }

export interface RowPart {
  squares: Square[]
  word: LessonWord | null
  /** False for signs, spaces and empty squares. */
  isWord: boolean
}

/** Where the words of a sentence are. */
export function findWords({ korean, tokens }: Pick<ReadingBlock, 'korean' | 'tokens'>): LessonWord[] {
  const words: LessonWord[] = []
  let cursor = 0

  for (const { index, surface } of tokens) {
    const start = surface ? korean.indexOf(surface, cursor) : -1
    if (start !== -1) {
      cursor = start + surface.length
      words.push({ tokenIndex: index, text: surface, start, end: cursor })
    }
  }

  return words
}

/** The word that this sign touches: the one before it, or the one after it. */
function findNeighbour(sentence: string, words: LessonWord[], from: number, to: number): LessonWord | null {
  const before = words.findLast(({ end }) => end <= from)
  if (before && !/\s/.test(sentence.slice(before.end, to))) {
    return before
  }
  const after = words.find(({ start }) => start >= to)
  return after && !/\s/.test(sentence.slice(from, after.start)) ? after : null
}

/** A sentence as a normal line: words, and what stands between them. */
export function splitSentence(sentence: string, words: LessonWord[]): SentencePart[] {
  const parts: SentencePart[] = []
  const addRest = (from: number, to: number) => {
    for (const { 0: text, index } of sentence.slice(from, to).matchAll(/\s+|\S+/g)) {
      const start = from + index
      parts.push({ kind: 'rest', start, text, word: text.trim() ? findNeighbour(sentence, words, start, start + text.length) : null })
    }
  }

  let cursor = 0
  for (const word of words) {
    addRest(cursor, word.start)
    parts.push({ kind: 'word', word })
    cursor = word.end
  }
  addRest(cursor, sentence.length)
  return parts
}

/** A row of squares, with the squares of each word together. */
export function splitRowIntoWords(row: Square[], sentence: string, words: LessonWord[]): RowPart[] {
  const parts: RowPart[] = []

  for (const square of row) {
    const { start, text } = square
    const inside = start === -1 ? undefined : words.find((word) => start >= word.start && start < word.end)
    const word =
      inside ?? (square.kind === 'space' || start === -1 ? null : findNeighbour(sentence, words, start, start + text.length))
    const last = parts.at(-1)

    if (last && last.isWord === Boolean(inside) && last.word === word) {
      last.squares.push(square)
    } else {
      parts.push({ squares: [square], word, isWord: Boolean(inside) })
    }
  }

  return parts
}
