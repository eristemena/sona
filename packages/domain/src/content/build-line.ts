import type { SpeechSpeed } from '../settings/study-preferences.js'
import { hasKorean } from './korean-text.js'
import type { AskedLanguage, MeaningLanguage } from './meaning-language.js'
import type { PlayableReadingAudioAsset } from './reading-audio.js'

/** "Listen and build": the learner hears a line and puts its words in the order of the voice. */

/** How many lines a round has at most. */
export const LINES_IN_ROUND = 5
const FEWEST_WORDS = 3
const MOST_WORDS = 10

/** What stands between two spaces, without signs. */
export interface LineWord {
  text: string
  /** Its first and its last letter in the line. */
  start: number
  end: number
}

export interface BuildLine<Clip = PlayableReadingAudioAsset> {
  blockId: string
  contentItemId: string
  lessonTitle: string
  korean: string
  /** The saved one in the language of the round, or null. */
  translation: string | null
  /**
   * In the speed of the round. The `tokenIndex` of a time is the number of the word in `splitWords`. Null when a line of a
   * round that waited has none now. A tap on Play makes it.
   */
  clip: Clip | null
}

export interface BuildRound<Clip = PlayableReadingAudioAsset> {
  speed: SpeechSpeed
  /** Of the translations. */
  language: MeaningLanguage
  lines: BuildLine<Clip>[]
  /** How many lines another round would have. */
  more: number
  /** Null when there is no line. A server from before Phase 22 does not send this and the next two, and saves no round. */
  id?: string | null
  /** The number of the line where the learner is. */
  place?: number
  /** The learner saw this line before. */
  isShown?: boolean
}

/** Where the learner is now. */
export interface BuildStep {
  round: string
  /** Null: the round is over. */
  line: string | null
  /** The learner sees the line itself. */
  isShown: boolean
}

export interface BuildRoundInput {
  /** The lines of the round before. */
  without: string[]
  /** Without it: a page from before Indonesian, so English. */
  language?: AskedLanguage
}

export interface BuildClipInput {
  blockId: string
  /** The text on the page. The line can be edited in the meantime. */
  korean: string
  speed: SpeechSpeed
}

const LETTER = /[\p{L}\p{N}]/u
const QUOTES_AND_BRACKETS = /[\p{Ps}\p{Pe}\p{Pi}\p{Pf}"'`<>＂＇＜＞]/gu
const SIGNS_AROUND = /^[^\p{L}\p{M}\p{N}]+|[^\p{L}\p{M}\p{N}]+$/gu

/** A sign inside a word stays, as in "3.5". A part with only signs is no word. */
export function splitWords(korean: string): LineWord[] {
  return [...korean.matchAll(/\S+/g)].flatMap(({ 0: part, index }) => {
    const text = part.replace(QUOTES_AND_BRACKETS, '').replace(SIGNS_AROUND, '')
    if (!text) {
      return []
    }
    const letters = [...part.matchAll(new RegExp(LETTER, 'gu'))]
    const last = letters.at(-1)!
    return [{ text, start: index + letters[0]!.index, end: index + last.index + last[0].length }]
  })
}

/** With only equal words, each order would be the right one. */
export function canBuild(korean: string): boolean {
  const words = splitWords(korean)
  return (
    words.length >= FEWEST_WORDS &&
    words.length <= MOST_WORDS &&
    new Set(words.map(({ text }) => text)).size > 1 &&
    hasKorean(korean)
  )
}
