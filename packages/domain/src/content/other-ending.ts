import { takeApart } from './korean-text.js'
import type { WordPlace } from './word-place.js'
import { canHaveWordType, type WordKind } from './word-type.js'

/** A verb can change its first syllables, and two verbs can have the same form: 들어요 is of 듣다 and of 들다. */
const KINDS: readonly WordKind[] = ['noun', 'name', 'pronoun', 'number']

const list = (endings: string) => endings.split(' ')

/** Not 하고, 나 and 들: 공부하고 is a verb, 언제나 a word of its own, and 들 makes more of them. */
const AFTER_ANY = list(
  '의 에 에는 에도 에서 에서는 에서도 에게 에게는 에게도 에게서 한테 한테는 한테도 한테서 께 께서 도 만 부터 까지 보다 처럼 마다 밖에 요 이요 입니다 입니까 이다 이고 인데 인데요',
)
const AFTER_CONSONANT = list('은 이 을 과 이랑 이에요 이었어요 이야')
const AFTER_VOWEL = list('는 가 를 와 랑 예요 였어요 야')
/** ㄹ is as a vowel here: 연필로. */
const WITH_RO = { afterConsonant: list('으로 으로는 으로도'), afterVowel: list('로 로는 로도') }

/** They look like a noun with an ending, but mean something else: 만화가 draws 만화. */
const OWN_WORDS = list('만화가 정치가 제주도 경기도 지하도 만족도 신뢰도 수학과 과학과 고양이')

function fitsAfter(basicForm: string, ending: string): boolean {
  const { final } = takeApart(basicForm.at(-1)!)!
  return [
    ...AFTER_ANY,
    ...(final === '' ? AFTER_VOWEL : AFTER_CONSONANT),
    ...(final === '' || final === 'ㄹ' ? WITH_RO.afterVowel : WITH_RO.afterConsonant),
  ].includes(ending)
}

const isSameWord = (word: string, basicForm: string) =>
  word === basicForm ||
  (word.startsWith(basicForm) && !OWN_WORDS.includes(word) && fitsAfter(basicForm, word.slice(basicForm.length)))

/**
 * Where the noun of a card stands with another ending: 우산 in 우산이, for the card 우산을. Null when it is not sure that it is
 * the same word. So not for one syllable: 종이 is paper, and not only 종 with an ending.
 */
export function findOtherEnding(
  sentence: string,
  wordType: { kind: WordKind; basicForm: string } | null | undefined,
): WordPlace | null {
  if (!wordType || !KINDS.includes(wordType.kind) || !canHaveWordType(wordType.basicForm) || wordType.basicForm.length < 2) {
    return null
  }
  const { basicForm } = wordType
  for (const { 0: written, index } of sentence.matchAll(/[\p{L}\p{M}]+/gu)) {
    if (isSameWord(written.normalize('NFC'), basicForm)) {
      // The letters can be saved in parts.
      const length = written.startsWith(basicForm) ? basicForm.length : basicForm.normalize('NFD').length
      return { start: index, end: index + length }
    }
  }
  return null
}
