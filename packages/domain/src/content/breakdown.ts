import type { FactName } from './breakdown-facts.js'
import { hasKorean } from './korean-text.js'

/** A part of a word, in whole syllables. An ending that melts into a syllable is no piece. */
export type PieceKind = 'word' | 'particle' | 'ending'

export interface Piece {
  text: string
  kind: PieceKind
}

export interface FactPiece extends Piece {
  /** Null when no fact of the list fits, and for the word itself. */
  fact: FactName | null
}

export interface BreakdownWord {
  /** As in the line, without the signs around it. */
  text: string
  pieces: FactPiece[]
}

/** A word of the line, the basic form of a verb, or an ending or a particle alone. */
export interface KoreanPart {
  kind: PieceKind | 'basic'
  pieces: Piece[]
}

export interface BreakdownRow {
  meaning: string
  /** Without it the word has brackets: Claude added it. */
  isInMeaning: boolean
  /** Empty when `missing` says why. */
  korean: KoreanPart[]
  /** Left out: Korean has a word, but nobody says it here. Not there: Korean has no word for it. */
  missing: 'left-out' | 'not-there' | null
  reason: string
}

export interface VerbStep {
  form: string
  /** What is new in this step. Null in the first two: the basic form, and the same without 다. */
  ending: string | null
  fact: FactName | null
}

export interface BreakdownVerb {
  kind: 'verb' | 'adjective'
  steps: VerbStep[]
}

/** How a line is built. Every part of it passed the checks. */
export interface Breakdown {
  words: BreakdownWord[]
  /** In the order of the meaning. */
  rows: BreakdownRow[]
  /** In the order of the line. */
  verbs: BreakdownVerb[]
  note: string | null
}

/** The number of the form above, for a later version that changes it. */
export const BREAKDOWN_FORM = 1

/** What a good answer says: a breakdown, or that there is nothing to break down. */
export type BreakdownResult =
  | { isGood: false }
  | {
      isGood: true
      breakdown: Breakdown
      /** For a later phase: the meaning is enough to know which Korean is asked. No screen shows it. */
      isForExercise: boolean
    }

/** What the page shows for a line. "nothing": Claude says that there is nothing to break down. */
export type ShownBreakdown = Breakdown | 'nothing'

/** The answer to a tap. The Korean and the meaning are the ones that it was made from. */
export type BreakdownAnswer =
  | { kind: 'breakdown'; korean: string; meaning: string; breakdown: Breakdown }
  | { kind: 'nothing'; korean: string; meaning: string }
  /** Claude is not asked. */
  | { kind: 'too-long' }
  /** The line was edited or deleted. */
  | { kind: 'changed' }

/** A line with its saved meaning. */
export interface LineToBreakDown {
  korean: string
  meaning: string
  /** Only to read, so that Claude knows who is meant. */
  before: string[]
  after: string[]
}

/** The words between the spaces, without the signs around them. */
export const wordsOfLine = (line: string): string[] =>
  line
    .normalize('NFC')
    .split(/\s+/)
    .map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ''))
    .filter(Boolean)

const MOST_KOREAN_WORDS = 30

export const countKoreanWords = (line: string): number => wordsOfLine(line).filter(hasKorean).length

/** Such a line costs too much, takes too long and fills many screens. Claude is not asked. */
export const isTooLongToBreakDown = (line: string): boolean => countKoreanWords(line) > MOST_KOREAN_WORDS

/** The longest answer, by the length of the line. With one size for all, a short line could cost as much as a long one. */
export const mostBreakdownTokens = (line: string): number => Math.min(7_500, 1_500 + 250 * countKoreanWords(line))

/** The part of a step that was there before, and the new part. A syllable that changed is new. */
export function splitStep(before: string | null, form: string): [same: string, added: string] {
  if (before === null) {
    return [form, '']
  }
  const letters = [...form]
  const first = letters.findIndex((letter, index) => letter !== [...before][index])
  const end = first === -1 ? letters.length : first
  return [letters.slice(0, end).join(''), letters.slice(end).join('')]
}

/**
 * In dollars, from the paid test of 2026-12-27: the first line after a pause. Another line within 5 minutes costs about
 * $0.017 less, because Claude still has the task text, but nobody can promise that.
 */
const PRICE = { ofLine: 0.0225, ofWord: 0.0017 }

/** What "Make it again" costs, to the nearest cent. */
export function describeBreakdownPrice(line: string): string {
  const cents = Math.round((PRICE.ofLine + PRICE.ofWord * countKoreanWords(line)) * 100)
  return `about $${(cents / 100).toFixed(2)}`
}
