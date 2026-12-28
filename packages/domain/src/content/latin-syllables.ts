import { takeApart, type SyllableParts } from './korean-text.js'

const LATIN_VOWELS: Record<string, string> = {
  ...{ ㅏ: 'a', ㅐ: 'ae', ㅑ: 'ya', ㅒ: 'yae', ㅓ: 'eo', ㅔ: 'e', ㅕ: 'yeo', ㅖ: 'ye', ㅗ: 'o', ㅘ: 'wa', ㅙ: 'wae' },
  ...{ ㅚ: 'oe', ㅛ: 'yo', ㅜ: 'u', ㅝ: 'wo', ㅞ: 'we', ㅟ: 'wi', ㅠ: 'yu', ㅡ: 'eu', ㅢ: 'ui', ㅣ: 'i' },
}
/** How a syllable can start in Latin letters. The long ones come first. */
const LATIN_STARTS = ['kk', 'tt', 'pp', 'ss', 'jj', 'ch', ...'gndrlmbsjktph', '']
/** How a syllable can end when another one follows. */
const LATIN_ENDS = ['', 'k', 'n', 't', 'l', 'm', 'p', 'ng']

const HYPHENS_AND_SPACES = /[\p{Pd}\s]/gu
const CONSONANTS = /^[^aeiouwy]*/

/**
 * Puts a hyphen between the syllables, as the word is spoken: 읽어요 is "il-geo-yo". The Latin letters alone do not show
 * where a syllable ends, so the Korean word decides. The letters never change. When they do not fit the word, the text
 * stays as it is.
 */
export function showSyllables(word: string, latin: string): string {
  const letters = latin.replace(HYPHENS_AND_SPACES, '')
  const syllables = [...word].map(takeApart)
  const cuts = syllables.every((syllable) => syllable !== null) ? findCuts(syllables, letters.toLowerCase()) : null
  return cuts ? [0, ...cuts].map((cut, index) => letters.slice(cut, cuts[index])).join('-') : latin
}

/** The places where a new syllable starts, without the first one. Null when the letters do not fit the syllables. */
function findCuts(syllables: SyllableParts[], letters: string): number[] | null {
  const cuts: number[] = []
  let place = 0
  for (const [index, syllable] of syllables.entries()) {
    const consonants = CONSONANTS.exec(letters.slice(place))![0]
    const before = syllables[index - 1]
    if (before) {
      const endLength = findEnd(consonants, before, syllable)
      if (endLength === null) {
        return null
      }
      cuts.push(place + endLength)
    }
    place += consonants.length

    const vowel = LATIN_VOWELS[syllable.vowel]!
    if (!letters.startsWith(vowel, place)) {
      return null
    }
    place += vowel.length
  }
  const hasMoreVowels = CONSONANTS.exec(letters.slice(place))![0].length < letters.length - place
  return syllables.length === 0 || hasMoreVowels ? null : cuts
}

/** How many of the consonants between two vowels belong to the first syllable. Null when no syllable has them. */
function findEnd(consonants: string, before: SyllableParts, after: SyllableParts): number | null {
  // "ng" is one sound in 강아지 and 먹는, and two in 한국 and 친구.
  if (consonants.startsWith('ng') && (before.final === 'ㅇ' || (consonants.length > 2 && before.final !== 'ㄴ'))) {
    return LATIN_STARTS.includes(consonants.slice(2)) ? 2 : null
  }

  let start = LATIN_STARTS.find((letters) => consonants.endsWith(letters))!
  // "kk" is one sound in 아까 and 밖에, and two in 박카스.
  const isTwoSounds = consonants === start && before.final !== '' && before.final !== 'ㅎ' && !'ㄲㄸㅃㅇ'.includes(after.start)
  if (isTwoSounds && ['kk', 'tt', 'pp'].includes(start)) {
    start = start.slice(1)
  }
  const end = consonants.slice(0, consonants.length - start.length)
  return LATIN_ENDS.includes(end) ? end.length : null
}
