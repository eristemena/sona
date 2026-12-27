/** A part of a line for one voice. */
export interface LanguagePart {
  text: string
  isEnglish: boolean
}

/** Letters without Korean, Japanese or Chinese: between two of these, a line can be English. */
const NO_OTHER_LETTERS = /(?:[\p{Script=Latin}\p{M}]|\P{L})+/gu
/** Also "don't", "K-pop", "R&B" and "3.5". */
const WORD = /[\p{Script=Latin}\p{N}](?:['’&.-]?[\p{Script=Latin}\p{M}\p{N}])*/gu
const SMALL_LETTER = /(?=\p{Script=Latin})\p{Ll}/u
const LETTER = /\p{L}/u
const CONTENT = /[\p{L}\p{N}]/u
/** Koreans say these in their own way: "TV", "OK", "R&B". */
const SHORT_CAPITALS = /^\p{Lu}(?:[&.-]?\p{Lu}){0,2}$/u
/** And these: "5km", "3D", "MP3", and each number. */
const WITH_DIGITS = /^\p{N}|^[\p{Lu}\p{N}&.-]*\p{N}[\p{Lu}\p{N}&.-]*$/u
/** The opening quotes and brackets at the end of a text. A quote directly behind a word closes. */
const OPENING = /(?:[\p{Ps}\p{Pi}]|(?<=^|[\s\p{Ps}\p{Pi}])["'`])+$/u

/**
 * The parts of a line for the Korean and the English voice. Together they are the line, letter for letter.
 * Signs and spaces stay with the word before them, and an opening quote or bracket goes with the word after it.
 */
export function splitLanguages(text: string): LanguagePart[] {
  const parts: LanguagePart[] = []
  let cursor = 0
  const addUntil = (end: number, isEnglish: boolean) => {
    if (end > cursor) {
      parts.push({ text: text.slice(cursor, end), isEnglish })
      cursor = end
    }
  }
  const startOf = (word: number) => word - (OPENING.exec(text.slice(0, word))?.[0].length ?? 0)

  for (const { 0: stretch, index } of text.matchAll(NO_OTHER_LETTERS)) {
    const english = findEnglish(stretch, LETTER.test(text[index - 1] ?? ''), index + stretch.length < text.length)
    if (!english) {
      continue
    }

    // Signs alone at the start of a line are no part of their own.
    if (CONTENT.test(text.slice(cursor, index + english.from))) {
      addUntil(startOf(index + english.from), false)
    }
    const end = index + english.to
    const next = text.slice(end).search(CONTENT)
    addUntil(next === -1 ? text.length : startOf(end + next), true)
  }

  addUntil(text.length, false)
  return parts
}

export const hasEnglish = (text: string): boolean => splitLanguages(text).some(({ isEnglish }) => isEnglish)

/** Words that a reader sees as one picture: "coffee", "K-pop", "5km". Not "TV", "3D" or "2026". */
export const findSmallLetterWords = (text: string): Array<{ word: string; index: number }> =>
  [...text.matchAll(WORD)].filter(([word]) => SMALL_LETTER.test(word)).map(({ 0: word, index }) => ({ word, index }))

/** From the first to the last English word of a stretch without Korean letters, or null. */
function findEnglish(stretch: string, isAfterLetter: boolean, isBeforeLetter: boolean): { from: number; to: number } | null {
  const words = [...stretch.matchAll(WORD)].map(({ 0: word, index }) => ({ word, from: index, to: index + word.length }))
  // A number that touches a Korean letter is Korean: "7시", "제7".
  if (isAfterLetter && words[0]?.from === 0 && !LETTER.test(words[0].word)) {
    words.shift()
  }
  if (isBeforeLetter && words.at(-1)?.to === stretch.length && !LETTER.test(words.at(-1)!.word)) {
    words.pop()
  }

  const isShort = ({ word }: { word: string }) => SHORT_CAPITALS.test(word)
  const isEnglish = words.some((one) => !isShort(one) && !WITH_DIGITS.test(one.word)) || words.filter(isShort).length > 1
  return isEnglish ? { from: words[0]!.from, to: words.at(-1)!.to } : null
}
