import { hasKorean } from './korean-text.js'
import { INDONESIAN_STYLE, keepRightLanguage, LANGUAGE_NAMES, type MeaningLanguage } from './meaning-language.js'

/** The translation of one line in a lesson. */
export interface LineText {
  blockId: string
  /** The Korean that the text was made from. */
  korean: string
  text: string
}

/** One request to Claude. */
export interface LineTextRequest {
  /** The lines around it have no number. They only help to understand. A line that is asked again names the words that were wrong. */
  lines: Array<{ korean: string; isAsked: boolean; refusedWords?: string[] }>
}

/** A line as Claude wrote it. Nothing in it is sure. */
export interface WrittenLine {
  number: unknown
  firstWord: unknown
  text: unknown
}

/** The name of the translation in the answer of Claude. */
export const LINE_FIELDS: Record<MeaningLanguage, string> = { en: 'english', id: 'indonesian' }

/** The English text is letter for letter the one from before Indonesian. */
export function buildLineTextSystemPrompt(language: MeaningLanguage): string {
  const name = LANGUAGE_NAMES[language]
  return [
    'You translate a Korean lesson for a beginner who reads it line by line.',
    `Write the ${name} of each numbered line: natural, simple ${name} that says what the line says, so the learner can compare both. Keep who speaks, the time and the tone.`,
    'Use the other lines to understand who speaks and what is meant, but never put their meaning into this line. Do not join or split lines.',
    'Lines after "only to read" are there to help you. Do not translate them.',
    `The ${name} is only the translation, with no Korean, romanization, notes, numbering, or markdown.`,
    `For each numbered line, give its number, firstWord and ${LINE_FIELDS[language]}. firstWord is the first word of that Korean line, copied exactly, without quotes or other signs.`,
    ...(language === 'id' ? [INDONESIAN_STYLE] : []),
  ].join(' ')
}

export function buildLineTextUserPrompt({ lines }: LineTextRequest): string {
  let number = 0
  const asked = lines.filter(({ isAsked }) => isAsked)
  const refused = asked.flatMap(({ refusedWords }, index) => (refusedWords ? [`line ${index + 1}: ${refusedWords.join(', ')}`] : []))
  return [
    `Lines of the lesson, in their order. Translate the ${asked.length} lines with a number.`,
    ...lines.map(({ isAsked, korean }) => `${isAsked ? `${(number += 1)}.` : 'only to read:'} ${toOneLine(korean)}`),
    ...(refused.length > 0
      ? [`The answer before this one had words that do not fit the Korean. Do not use them: ${refused.join('; ')}.`]
      : []),
  ].join('\n')
}

/**
 * The text for each asked line, or null where the answer is missing, double or wrong. The first word finds an
 * answer that moved to the line before or after.
 */
export function checkWrittenLines(
  { lines }: LineTextRequest,
  written: WrittenLine[],
  language: MeaningLanguage,
): Array<string | null> {
  const texts = lines
    .filter(({ isAsked }) => isAsked)
    .map(({ korean }, index) => {
      const answers = written.filter(({ number }) => number === index + 1)
      const text = toOneLine(String(answers[0]?.text ?? ''))
      const words = wordsOf(korean)
      const firstWord = wordsOf(String(answers[0]?.firstWord ?? ''))[0]
      const isThisLine = firstWord !== undefined && (firstWord === words[0] || firstWord === words.find(hasKorean))
      return answers.length === 1 && isThisLine && /[A-Za-z]/.test(text) ? text : null
    })
  // English is not checked, as before Indonesian.
  return language === 'en' ? texts : keepRightLanguage(texts, language, (text) => [text])
}

const toOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()
/** Without the signs around them. */
const wordsOf = (text: string) => text.normalize('NFC').match(/[\p{L}\p{N}]+/gu) ?? []
