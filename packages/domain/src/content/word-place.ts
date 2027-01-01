export interface WordPlace {
  start: number
  end: number
}

const LATIN = '\\p{Script=Latin}'
/** A syllable can be saved as more than one letter: ㅇㅜㅅㅏ is no start of ㅇㅜㅅㅏㄴ. */
const SYLLABLE_END = '(?![\\p{M}\\u1160-\\u11ff])'

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** 월 is a word of its own in 3월, and 3 too. */
const sameKind = (letter: string) => (/\p{N}/u.test(letter) ? '\\p{N}' : '\\p{L}\\p{M}')

/**
 * Where the first of these words that has a place stands in the sentence: as a whole word, or else as the start of one, as
 * 우산 in 우산을. One syllable must be the whole word, because one such as 이 starts many words. A place inside a word never
 * counts: 물 is not in 선물.
 */
export function findWordPlace(sentence: string, words: string[]): WordPlace | null {
  for (const word of words) {
    for (const text of new Set([word, word.normalize('NFC'), word.normalize('NFD')])) {
      const index = text ? findStart(sentence, text) : -1
      if (index !== -1) {
        return { start: index, end: index + text.length }
      }
    }
  }
  return null
}

/** With the letters beside it, not with `Intl.Segmenter`: each browser has its own one, and the mark must be the same. */
function findStart(sentence: string, word: string): number {
  const letters = Array.from(word)
  // "pop" is not a word of its own in "K-pop".
  const start = `(?<![${sameKind(letters[0]!)}]|${LATIN}[-'’](?=${LATIN}))${escape(word)}`
  const end = `(?![${sameKind(letters.at(-1)!)}]|(?<=${LATIN})[-'’]${LATIN})`

  const whole = sentence.search(new RegExp(start + end, 'u'))
  return whole === -1 && Array.from(word.normalize('NFC')).length > 1
    ? sentence.search(new RegExp(start + SYLLABLE_END, 'u'))
    : whole
}
