/** Without any Korean letter, a line has no squares and no English of its own. */
export const hasKorean = (text: string) => /[가-힣ㄱ-ㆎ]/.test(text)

/** A round one can have another round one in it, such as "(사진을(를) 찍다)". */
const BRACKETS = /\s*(?:\((?:[^()]|\([^()]*\))*\)|\[[^[\]]*\])/g

/** A meaning without each bracket that has Korean in it. The same text when there is none, or when nothing in Latin letters is left. */
export function withoutKoreanBrackets(text: string): string {
  const left = text.replace(BRACKETS, (bracket) => (hasKorean(bracket) ? '' : bracket))
  return left !== text && /\p{Script=Latin}/u.test(left) ? left.trim() : text
}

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

/** The same syllable with another final consonant, or without one. */
export function withFinal(syllable: string, final: string): string {
  const code = syllable.charCodeAt(0) - 0xac00
  return String.fromCharCode(0xac00 + code - (code % 28) + FINALS.indexOf(final))
}

/** One syllable of these letters. */
export const joinLetters = (start: string, vowel: string, final = ''): string =>
  String.fromCharCode(0xac00 + (STARTS.indexOf(start) * 21 + VOWELS.indexOf(vowel)) * 28 + FINALS.indexOf(final))
