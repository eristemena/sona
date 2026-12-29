import type { Piece } from './breakdown.js'
import { takeApart } from './korean-text.js'

/** Only letters and numbers count. */
export const bare = (text: string) => text.normalize('NFC').replace(/[^\p{L}\p{N}]/gu, '')

const AFTER_CONSONANT = ['은', '이', '을', '과', '이랑', '으로']
const AFTER_VOWEL = ['는', '가', '를', '와', '랑']

/** If a particle, or 이에요 after a noun, fits the sound before it. */
export function fitsSound(before: string, { kind, text }: Piece): boolean {
  const last = takeApart(before.at(-1)!)
  // Of a number or a Latin letter, nobody can see the sound.
  if (!last) {
    return true
  }
  const form = bare(text)
  if (form === '이에요') {
    return last.final !== ''
  }
  if (form === '예요') {
    return last.final === ''
  }
  // The 는 of 먹는 is an ending, and has other rules.
  if (kind !== 'particle') {
    return true
  }
  if (form === '로') {
    return last.final === '' || last.final === 'ㄹ'
  }
  return AFTER_CONSONANT.includes(form) ? last.final !== '' : AFTER_VOWEL.includes(form) ? last.final === '' : true
}
