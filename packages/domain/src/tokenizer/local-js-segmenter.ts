import { findSmallLetterWords } from '../content/english-parts.js'

export interface TokenizerAdapter {
  id: string
  tokenize(text: string): string[]
}

const KOREAN_ENDING = /^\p{Script=Hangul}+/u

export const localJsSegmenter: TokenizerAdapter = {
  id: 'local-js-segmenter',
  tokenize(text: string) {
    const segmenter = new Intl.Segmenter('ko', { granularity: 'word' })
    // "K-pop" and "coffee를" are one word each, as "빵을" is.
    const whole = findSmallLetterWords(text).map(({ index, word }) => {
      const end = index + word.length
      return { start: index, end: end + (KOREAN_ENDING.exec(text.slice(end))?.[0].length ?? 0) }
    })

    const words: Array<{ start: number; end: number }> = []
    for (const { index, isWordLike, segment } of segmenter.segment(text)) {
      if (!isWordLike) {
        continue
      }
      const last = words.at(-1)
      if (last && whole.some(({ end, start }) => last.start >= start && index < end)) {
        last.end = index + segment.length
      } else {
        words.push({ start: index, end: index + segment.length })
      }
    }
    return words.map(({ end, start }) => text.slice(start, end))
  },
}
