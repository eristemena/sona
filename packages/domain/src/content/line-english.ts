import { hasKorean } from './korean-text.js'

/** The English of one line in a lesson. */
export interface LineEnglish {
  blockId: string
  /** The text that the English was made from. */
  korean: string
  english: string
}

/** One request to Claude. */
export interface LineEnglishRequest {
  /** The lines around it have no number. They only help to understand. */
  lines: Array<{ korean: string; isAsked: boolean }>
}

/** A line as Claude wrote it. Nothing in it is sure. */
export interface WrittenLine {
  number: unknown
  firstWord: unknown
  english: unknown
}

export function buildLineEnglishSystemPrompt(): string {
  return [
    'You translate a Korean lesson for a beginner who reads it line by line.',
    'Write the English of each numbered line: natural, simple English that says what the line says, so the learner can compare both. Keep who speaks, the time and the tone.',
    'Use the other lines to understand who speaks and what is meant, but never put their meaning into this line. Do not join or split lines.',
    'Lines after "only to read" are there to help you. Do not translate them.',
    'The English is only the translation, with no Korean, romanization, notes, numbering, or markdown.',
    'For each numbered line, give its number, firstWord and english. firstWord is the first word of that Korean line, copied exactly, without quotes or other signs.',
  ].join(' ')
}

export function buildLineEnglishUserPrompt({ lines }: LineEnglishRequest): string {
  let number = 0
  return [
    `Lines of the lesson, in their order. Translate the ${lines.filter(({ isAsked }) => isAsked).length} lines with a number.`,
    ...lines.map(({ isAsked, korean }) => `${isAsked ? `${(number += 1)}.` : 'only to read:'} ${toOneLine(korean)}`),
  ].join('\n')
}

/**
 * The English for each asked line, or null where the answer is missing, double or wrong. The first word finds an
 * answer that moved to the line before or after.
 */
export function checkWrittenLines({ lines }: LineEnglishRequest, written: WrittenLine[]): Array<string | null> {
  return lines
    .filter(({ isAsked }) => isAsked)
    .map(({ korean }, index) => {
      const answers = written.filter(({ number }) => number === index + 1)
      const english = toOneLine(String(answers[0]?.english ?? ''))
      const words = wordsOf(korean)
      const firstWord = wordsOf(String(answers[0]?.firstWord ?? ''))[0]
      const isThisLine = firstWord !== undefined && (firstWord === words[0] || firstWord === words.find(hasKorean))
      return answers.length === 1 && isThisLine && /[A-Za-z]/.test(english) ? english : null
    })
}

const toOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
/** Without the signs around them. */
const wordsOf = (text: string) => text.normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? []
