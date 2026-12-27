import { findSmallLetterWords } from '@sona/domain/content/english-parts'

export interface Square {
  /** Empty for a square that only fills its row. */
  text: string
  /** Where it starts in the sentence, or -1. */
  start: number
  kind: 'letter' | 'half' | 'word' | 'sign' | 'space' | 'empty'
  /** An English word stands whole in one box, as wide as so many squares. */
  span: number
}

const MAX_COLUMNS = 20
/** A phone always has this many. The squares get smaller. */
const MIN_COLUMNS = 10
/** On a card: the largest size with which the sentence needs at most two rows. */
const SIZES = [61, 49, 41]
const SMALLEST_SIZE = 41

const EMPTY: Square = { text: '', start: -1, kind: 'empty', span: 1 }

// Dots in a row share one square. Small letters and digits stand two in one square, as on Korean paper.
const PARTS = /[.…]{2,}|…|[\p{Ll}\p{Nd}]{1,2}|[^]/gu
const letters = new Intl.Segmenter('ko', { granularity: 'grapheme' })

/** The letters of an English word, and the free room beside them, as a part of a square. */
const WORD_LETTER = 0.62
const WORD_ROOM = 0.24
/** The widths of Gowun Batang 700, in hundredths of the letter size. They are fixed, so nothing jumps when the font comes. */
const LETTER_WIDTHS: Record<string, number> = {}
for (const [width, characters] of Object.entries({
  23: "'", 27: '’', 28: 'ijl', 30: '.', 33: 'I', 34: 'J', 37: 'ft', 40: 'r', 42: 'z', 43: 's', 45: '-', 49: 'c', 50: 'aex1',
  51: 'g', 54: 'kyF', 55: 'ovS', 56: 'dqu23456789', 57: 'hpEL', 58: 'bn', 59: 'P', 60: 'BZ0', 64: 'RT', 65: 'Y', 66: 'KX',
  70: 'V', 71: 'AC', 72: 'N', 73: 'DU', 75: 'H', 76: 'G', 78: 'w', 81: 'OQ', 87: 'mM&', 96: 'W',
})) {
  for (const character of characters) {
    LETTER_WIDTHS[character] = Number(width)
  }
}

function spanOf(word: string): number {
  // "é" is as wide as "e".
  const letters = Array.from(word.normalize('NFD').replace(/\p{M}/gu, ''))
  const width = letters.reduce((sum, letter) => sum + (LETTER_WIDTHS[letter] ?? 60), 0) / 100
  return Math.ceil(width * WORD_LETTER + WORD_ROOM)
}

/** The squares of a word. An English word that does not fit in a row gets squares with two letters. */
export function toSquares(word: string, wordStart = 0, columns = Infinity): Square[] {
  const squares: Square[] = []
  let cursor = 0

  for (const { index, word: english } of findSmallLetterWords(word)) {
    const span = spanOf(english)
    if (span <= columns) {
      squares.push(...cutLetters(word.slice(cursor, index), wordStart + cursor))
      squares.push({ text: english, start: wordStart + index, kind: 'word', span })
      cursor = index + english.length
    }
  }

  return [...squares, ...cutLetters(word.slice(cursor), wordStart + cursor)]
}

function cutLetters(text: string, textStart: number): Square[] {
  const squares: Square[] = []

  for (const { segment, index } of letters.segment(text)) {
    const last = squares.at(-1)
    const joined = last ? last.text + segment : segment

    if (last && (joined.match(PARTS) ?? []).length === 1) {
      last.text = joined
      last.kind = kindOf(joined)
      continue
    }

    squares.push({ text: segment, start: textStart + index, kind: kindOf(segment), span: 1 })
  }

  return squares
}

/** A digit alone in its square is as large as a capital. */
const kindOf = (text: string): Square['kind'] =>
  /^(?:\p{Ll}|\p{Nd}{2})/u.test(text) ? 'half' : /^[\p{L}\p{Nd}]/u.test(text) ? 'letter' : 'sign'

/** How many squares wide these are together. */
export const squaresIn = (squares: Square[]): number => squares.reduce((sum, { span }) => sum + span, 0)

/** Neighbours share a border of 1 px. */
export const squareStyle = ({ kind, span }: Square, size: number, letter = 0.66) => ({
  width: span * (size - 1) + 1,
  height: size,
  fontSize: size * (kind === 'word' ? WORD_LETTER : kind === 'half' ? 0.5 : letter),
  lineHeight: `${size - 2}px`,
})

/** One sentence in rows of squares. It breaks between words. Only a word that is longer than a row breaks inside. */
export function layOutSquares(sentence: string, columns: number, fillsOneRow = false): Square[][] {
  const rows: Square[][] = [[]]

  for (const { 0: word, index } of sentence.matchAll(/\S+/g)) {
    const squares = toSquares(word, index, columns)
    const row = rows.at(-1)!

    if (row.length > 0 && squaresIn(row) + 1 + squaresIn(squares) <= columns) {
      row.push({ text: ' ', start: index - 1, kind: 'space', span: 1 }, ...squares)
      continue
    }

    if (row.length > 0) {
      rows.push([])
    }
    for (const square of squares) {
      if (squaresIn(rows.at(-1)!) + square.span > columns) {
        rows.push([])
      }
      rows.at(-1)!.push(square)
    }
  }

  return rows.length === 1 && !fillsOneRow
    ? rows
    : rows.map((row) => [...row, ...Array<Square>(columns - squaresIn(row)).fill(EMPTY)])
}

/** The size of the squares and their rows for this much free width. Without a width: as many as fit at most. */
export function fitSquares(sentence: string, width: number): { size: number; rows: Square[][] } {
  if (width === 0) {
    return { size: SMALLEST_SIZE, rows: layOutSquares(sentence, MAX_COLUMNS) }
  }

  // Neighbours share a border of 1 px.
  const columnsOf = (size: number) => Math.min(MAX_COLUMNS, Math.floor((width - 1) / (size - 1)))

  for (const size of SIZES) {
    if (columnsOf(size) >= MIN_COLUMNS) {
      const rows = layOutSquares(sentence, columnsOf(size))
      if (rows.length <= 2 || size === SMALLEST_SIZE) {
        return { size, rows }
      }
    }
  }

  return { size: (width - 1) / MIN_COLUMNS + 1, rows: layOutSquares(sentence, MIN_COLUMNS) }
}

/** How many squares stand in a row of a lesson, and their size. It is the same for all sentences. */
export function fitLessonSquares(width: number): { columns: number; size: number } {
  if (width === 0) {
    return { columns: MAX_COLUMNS, size: SMALLEST_SIZE }
  }

  const columns = Math.floor((width - 1) / (SMALLEST_SIZE - 1))
  // A little smaller is better than one or two squares less, so a large window always has the same rows.
  const wanted = columns < MIN_COLUMNS ? MIN_COLUMNS : columns >= MAX_COLUMNS - 2 ? MAX_COLUMNS : columns
  return { columns: wanted, size: Math.min(SMALLEST_SIZE, (width - 1) / wanted + 1) }
}

/** The parts of a row, with the squares of the marked place together. Signs at its ends stay outside. */
export function splitRow(row: Square[], from: number, to: number): Array<{ squares: Square[]; isMarked: boolean }> {
  const isLetter = ({ kind, start, text }: Square) =>
    // The marked word can be only a part of an English word.
    kind === 'word' ? start < to && start + text.length > from : (kind === 'letter' || kind === 'half') && start >= from && start < to
  const first = row.findIndex(isLetter)
  if (first === -1) {
    return [{ squares: row, isMarked: false }]
  }

  const end = row.length - [...row].reverse().findIndex(isLetter)
  return [
    { squares: row.slice(0, first), isMarked: false },
    { squares: row.slice(first, end), isMarked: true },
    { squares: row.slice(end), isMarked: false },
  ]
}
