import { describe, expect, it } from 'vitest'

import { showSyllables } from '../../packages/domain/src/content/latin-syllables.js'

const bare = (latin: string) => latin.replaceAll('-', '')

describe('the syllables in the Latin letters of a word', () => {
  it.each([
    ['떠올릴', 'tteo-ol-lil'],
    ['정류장에', 'jeong-nyu-jang-e'],
    ['강아지', 'gang-a-ji'],
    ['한국', 'han-guk'],
    ['친구', 'chin-gu'],
    ['영어', 'yeong-eo'],
    ['정거장', 'jeong-geo-jang'],
    ['먹는', 'meong-neun'],
    ['서울', 'seo-ul'],
    ['회의', 'hoe-ui'],
    ['의자', 'ui-ja'],
    ['우유', 'u-yu'],
    ['좋아요', 'jo-a-yo'],
    ['값이', 'gap-si'],
    ['없어', 'eop-seo'],
    ['읽어요', 'il-geo-yo'],
    ['있어요', 'i-sseo-yo'],
    ['봤어요', 'bwa-sseo-yo'],
    ['같이', 'ga-chi'],
    ['못해요', 'mo-tae-yo'],
    ['축하', 'chu-ka'],
    ['천천히', 'cheon-cheon-hi'],
    ['어떻게', 'eo-tteo-ke'],
    ['학교', 'hak-gyo'],
    ['꽃잎', 'kkon-nip'],
    ['신라', 'sil-la'],
    ['저를', 'jeo-reul'],
    ['안녕하세요', 'an-nyeong-ha-se-yo'],
    ['습니다', 'seum-ni-da'],
    ['아까', 'a-kka'],
    ['밖에', 'ba-kke'],
    ['박카스', 'bak-ka-seu'],
  ])('%s is %s', (word, expected) => {
    expect(showSyllables(word, bare(expected))).toBe(expected)
  })

  it('cuts again where Claude cut in other places', () => {
    expect(showSyllables('읽어요', 'ilg-eoyo')).toBe('il-geo-yo')
    expect(showSyllables('안녕하세요', 'annyeong haseyo')).toBe('an-nyeong-ha-se-yo')
    expect(showSyllables('떠올릴', 'tteo-ol-lil')).toBe('tteo-ol-lil')
  })

  it('keeps a capital letter', () => {
    expect(showSyllables('서울', 'Seoul')).toBe('Seo-ul')
    expect(showSyllables('아까', 'AKKA')).toBe('A-KKA')
  })

  it.each([
    ['the vowels are of another word', '떠올릴', 'tteo-ollil su'],
    ['a vowel is missing', '떠올릴', 'tteollil'],
    ['there is one vowel more', '떠올릴', 'tteo-ollilda'],
    ['the consonants fit no syllable', '다시', 'da-shi'],
    ['the word has English in it', 'K-pop을', 'K-pabeul'],
    ['the word has single Korean letters', 'ㅋㅋ', 'k k'],
    ['there are no Latin letters', '떠올릴', ''],
    ['there is no word', '', 'tteo-ollil'],
  ])('changes nothing when %s', (_, word, latin) => {
    expect(showSyllables(word, latin)).toBe(latin)
  })

  it('has no hyphen in one syllable', () => {
    expect(showSyllables('물', 'mul')).toBe('mul')
    expect(showSyllables('꽃', 'kkot')).toBe('kkot')
  })
})

/**
 * Builds the Latin letters of two syllables with the official rules, with the cut between them. The function must find
 * the same cut without it.
 */
describe('all pairs of syllables', () => {
  const STARTS = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
  const START_LETTERS = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h']
  const VOWELS = [
    ...['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae'],
    ...['oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'],
  ]
  const FINALS = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ']
  const I = VOWELS.indexOf('i')

  const TWO_LETTERS: Record<string, string> = {
    ...{ ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ' },
    ...{ ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' },
  }
  const ENDS: Record<string, string> = {
    ...{ '': '', ㄱ: 'k', ㄲ: 'k', ㅋ: 'k', ㄳ: 'k', ㄺ: 'k', ㄴ: 'n', ㄵ: 'n', ㄶ: 'n', ㅁ: 'm', ㄻ: 'm', ㅇ: 'ng' },
    ...{ ㄹ: 'l', ㄼ: 'l', ㄽ: 'l', ㄾ: 'l', ㅀ: 'l', ㅂ: 'p', ㅍ: 'p', ㅄ: 'p', ㄿ: 'p' },
  }
  const endOf = (final: string) => ENDS[final] ?? 't'
  const startOf = (letter: string) => START_LETTERS[STARTS.indexOf(letter)]!
  const IN_THE_NOSE: Record<string, string> = { k: 'ng', t: 'n', p: 'm' }
  const WITH_H: Record<string, string> = {
    ...{ ㄱ: 'k', ㄲ: 'k', ㄷ: 't', ㅅ: 't', ㅆ: 't', ㅌ: 't', ㅈ: 'ch', ㅊ: 'ch', ㅂ: 'p', ㅍ: 'p' },
  }

  /** What stands before and after the cut. */
  function sayTogether(final: string, start: string, vowel: number): [string, string] {
    const [stays, moves] = TWO_LETTERS[final] ?? ['', final]
    const end = endOf(final)

    if (start === 'ㅇ') {
      if (final === '' || final === 'ㅇ') return [end, '']
      if (final === 'ㅎ') return ['', '']
      if (moves === 'ㅎ') return ['', startOf(stays!)]
      const before = endOf(stays!)
      if (vowel === I && moves === 'ㄷ') return [before, 'j']
      if (vowel === I && moves === 'ㅌ') return [before, 'ch']
      return [before, startOf(moves!)]
    }
    if (moves === 'ㅎ') {
      const before = endOf(stays!)
      const together = { ㄱ: 'k', ㄷ: 't', ㅈ: 'ch', ㅅ: 'ss' }[start]
      if (together) return [before, together]
      if (start === 'ㄴ') return stays === 'ㄹ' ? ['l', 'l'] : ['n', 'n']
      return [before, startOf(start)]
    }
    if (start === 'ㅎ') {
      const together = WITH_H[moves!]
      return together ? [endOf(stays!), together] : [end, 'h']
    }
    if (start === 'ㄴ' && end === 'l') return ['l', 'l']
    if (start === 'ㄴ' || start === 'ㅁ') return [IN_THE_NOSE[end] ?? end, startOf(start)]
    if (start === 'ㄹ') {
      if (end === 'n' || end === 'l') return ['l', 'l']
      return end ? [IN_THE_NOSE[end] ?? end, 'n'] : ['', 'r']
    }
    return [end, startOf(start)]
  }

  const syllable = (start: string, vowel: number, final: string) =>
    String.fromCharCode(0xac00 + (STARTS.indexOf(start) * 21 + vowel) * 28 + FINALS.indexOf(final))

  it('cuts each end before each start, with each vowel', () => {
    const wrong: string[] = []
    let pairs = 0
    for (const first of ['ㅇ', 'ㅎ']) {
      for (const [vowel, vowelLetters] of VOWELS.entries()) {
        for (const final of FINALS) {
          for (const start of STARTS) {
            for (const [next, nextLetters] of VOWELS.entries()) {
              const [end, begin] = sayTogether(final, start, next)
              const expected = `${startOf(first)}${vowelLetters}${end}-${begin}${nextLetters}`
              const word = syllable(first, vowel, final) + syllable(start, next, '')
              const shown = showSyllables(word, bare(expected))
              pairs += 1
              if (shown !== expected) {
                wrong.push(`${word}: ${shown}, not ${expected}`)
              }
            }
          }
        }
      }
    }
    expect(pairs).toBe(469_224)
    expect(wrong.length, wrong.slice(0, 20).join('\n')).toBe(0)
  })
})
