/** Without any Korean letter, a line has no squares and no English of its own. */
export const hasKorean = (text: string) => /[가-힣ㄱ-ㆎ]/.test(text)

const STARTS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const VOWELS = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']

export interface SyllableParts {
  start: string
  vowel: string
  /** The final consonant, or an empty text. */
  final: string
}

/** The letters of a syllable. Null when it is none. */
export function takeApart(syllable: string): SyllableParts | null {
  const place = syllable.charCodeAt(0) - 0xac00
  return place < 0 || place > 11_171
    ? null
    : {
        start: STARTS[Math.floor(place / 588)]!,
        vowel: VOWELS[Math.floor(place / 28) % 21]!,
        final: FINALS[place % 28]!,
      }
}
