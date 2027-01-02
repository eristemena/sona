import { joinLetters, takeApart, withFinal } from './korean-text.js'

/**
 * The forms of Korean verbs and adjectives, for the search. It may give a word too many: 갈아요 is not of 가다, but 사는 can
 * be of 사다 and of 살다. So nothing that can be lost may depend on it.
 */

const list = (words: string) => words.split(/\s+/)
const set = (words: string) => new Set(list(words))
/** Also nothing at all can come there. */
const setOrEnd = (words: string) => new Set(['', ...list(words)])

// What can come after each part of a verb. "Stem" is 먹 of 먹다.

/** After the stem: 먹고. */
const AFTER_STEM = set(
  `다 고 고요 고서 고는 고도 고야 지 지요 지만 지마 지마요 지마세요 지말고 지도 지는 지를 질 죠 기 기가 기는 기도 기를 기에 기만
  기로 기전에 기까지 기보다 게 게요 게도 게끔 거나 거든 거든요 던 던데 던가 도록 자 자고 자마자 잖아 잖아요 겠다 곤 구나 군 군요
  다가 다면 다고 다는 듯 듯이 길 더라 더라고 더라고요 더니 든 든지 다니 답니다 대 대요`,
)
/** After the stem, and a ㄹ goes away before them: 먹는, 사는. */
const AFTER_STEM_WITHOUT_L = set(
  `는 는데 는데요 는데도 는지 는지도 는지요 는가 는가요 는구나 는군요 는거야 는걸 는걸요 는다 는다고 는다면 는다는 는대 는대요
  네 네요 나 나요 니 냐 느라 느라고`,
)
const AFTER_CONSONANT = set('습니다 습니까')
/** After the stem with 으: 먹으면, 가면. */
const AFTER_EU = set(
  `면 면서 면서도 면서요 면은 면요 니 니까 니까요 러 려 려고 려고요 려면 려면요 려는 려던 려다 려다가 려니 려나 려나요 며 라 라고
  라는 라도 나 나마 므로`,
)
const AFTER_N = setOrEnd('데 데요 데도 데다 지 지도 지는 지요 가 가요 가봐 가봐요 다 다고 다는 다면 대 대요 걸 거 거야 것 들 적 후 채 듯 듯이')
const AFTER_L = setOrEnd(
  `게 게요 까 까요 까봐 까봐요 까봐서 지 지도 지라도 지요 지는 수 수록 래 래요 때 때는 때도 때마다 때면 땐 걸 거 것 거야 거예요
  거에요 거니까 거라고 거면 겁니다 텐데 테니 테니까 께 께요 만큼 뿐 줄 뻔 법`,
)
const AFTER_M = setOrEnd('이 을 은 도 에 과 의 으로')
/** After the joined form: 먹어, 가. */
const AFTER_JOINED = setOrEnd('요 서 서요 서는 서도 선 도 도요 야 야지 야지요 야죠 야만 야겠다 야겠어 야겠어요 라')
/** After the joined form with ㅆ, and after 겠: 먹었어요, 먹겠어요. */
const AFTER_SS = set(
  `다 다고 다는 다면 다가 어 어요 어도 어야 었어 었어요 었던 던 던데 던가 고 고요 지 지만 지요 죠 는데 는데요 는지 는지도 네 네요
  나 나요 니 냐 거든 거든요 잖아 잖아요 기 기에 으면 으면서 으니 으니까 으나 으며 으려나 을 을까 을까요 을게 을게요 을지 을지도
  을거야 을텐데 을때 음 음을 구나 군요 습니다 습니까 겠다 겠지 겠어요`,
)
const AFTER_SHORT_N = set('다 다고 다면 다는')
const AFTER_B = set('니다 니까 시다 시오')
const SHORT_HONORIFIC = set('세요 세 셔 셔요 십시오 소서')
const SHORT_NI = set('니 니까 니까요')

/** Verbs that often stand in one word with the one before: 먹어봤어요, 먹고있어요. */
const HELPERS_AFTER_JOINED = list('보 주 버리 있 놓 두 지 가 오 내 드리 다니')
const HELPERS_AFTER_JOINED_YA = list('하 되')
const HELPERS_AFTER_GO = list('있 싶 계시')
const HELPERS_AFTER_GE = list('되 하')
const HELPERS_AFTER_JI = list('않 말 못하')

const isBright = (vowel: string) => 'ㅏㅗㅑ'.includes(vowel)
const endsWithOneOf = (stem: string, ends: string[]) => ends.some((end) => stem.endsWith(end))

// The verbs that keep their last consonant. All others with it change: 춥다 is 추워요, and 입다 is 입어요.
const KEEP_B = list('입 잡 씹 뽑 접 좁 집 업 꼽 꼬집 붙잡 수줍 뒤집')
const KEEP_D = list('믿 받 닫 얻 쏟 뜯 굳 뻗 돋')
const KEEP_S = list('웃 씻 벗 빗 솟 빼앗 뺏')
const KEEP_H = list('좋 넣 놓 쌓 낳 닿 찧 땋 빻')
/** 르 with ㄹㄹ is the rule: 몰라요. These do not have it: 따라요. */
const PLAIN_REU = list('따르 치르 들르 다다르')

interface Starts {
  /** 먹어, 가 */
  joined: Set<string>
  /** What stands before 면, and what takes ㄴ, ㄹ, ㅁ and ㅂ: 먹으, 가 */
  withEu: Set<string>
}

function makeStarts(stem: string): Starts {
  const joined = new Set<string>()
  const withEu = new Set<string>()
  const last = stem.at(-1)!
  const head = stem.slice(0, -1)
  const { final, start, vowel } = takeApart(last)!
  const open = isBright(vowel) ? '아' : '어'
  const syllable = (nextVowel: string) => head + joinLetters(start, nextVowel)
  const regular = () => {
    joined.add(stem + open)
    withEu.add(`${stem}으`)
  }

  if (last === '하') {
    return { joined: new Set([`${head}해`, `${head}하여`]), withEu: new Set([stem]) }
  }

  if (final === '') {
    withEu.add(stem)
    switch (vowel) {
      case 'ㅏ':
      case 'ㅓ':
      case 'ㅕ':
        joined.add(stem)
        break
      case 'ㅐ':
      case 'ㅔ':
        joined.add(stem).add(`${stem}어`)
        break
      case 'ㅗ':
        joined.add(`${stem}아`).add(syllable('ㅘ'))
        break
      case 'ㅜ':
        joined.add(`${stem}어`).add(stem === '푸' ? '퍼' : syllable('ㅝ'))
        break
      case 'ㅣ':
        joined.add(syllable('ㅕ'))
        if (last !== '지') {
          joined.add(`${stem}어`)
        }
        break
      case 'ㅚ':
        joined.add(`${stem}어`).add(syllable('ㅙ'))
        break
      case 'ㅡ': {
        const before = head ? takeApart(head.at(-1)!) : null
        const next = before && isBright(before.vowel) ? 'ㅏ' : 'ㅓ'
        if (last === '르' && before?.final === '' && !endsWithOneOf(stem, PLAIN_REU)) {
          joined.add(head.slice(0, -1) + withFinal(head.at(-1)!, 'ㄹ') + joinLetters('ㄹ', next))
        } else {
          joined.add(syllable(next))
        }
        if (stem === '푸르' || stem === '이르') {
          joined.add(`${stem}러`)
        }
        break
      }
      default:
        joined.add(`${stem}어`)
    }
    return { joined, withEu }
  }

  const withoutFinal = head + withFinal(last, '')
  if (final === 'ㄹ') {
    joined.add(stem + open)
    withEu.add(stem)
  } else if (final === 'ㅂ' && !KEEP_B.includes(stem)) {
    joined.add(withoutFinal + (['돕', '곱'].includes(stem) ? '와' : '워'))
    withEu.add(`${withoutFinal}우`)
  } else if (final === 'ㄷ' && !KEEP_D.includes(stem)) {
    const withL = head + withFinal(last, 'ㄹ')
    joined.add(withL + open)
    withEu.add(`${withL}으`)
    if (stem === '묻') {
      // To ask, and to bury.
      regular()
    }
  } else if (final === 'ㅅ' && !KEEP_S.includes(stem)) {
    joined.add(withoutFinal + open)
    withEu.add(`${withoutFinal}으`)
  } else if (final === 'ㅎ' && !endsWithOneOf(stem, KEEP_H)) {
    joined.add(syllable(vowel === 'ㅑ' ? 'ㅒ' : 'ㅐ'))
    withEu.add(withoutFinal)
  } else {
    regular()
  }
  return { joined, withEu }
}

const knownStarts = new Map<string, Starts>()
function startsOf(stem: string): Starts {
  let starts = knownStarts.get(stem)
  if (!starts) {
    starts = makeStarts(stem)
    knownStarts.set(stem, starts)
  }
  return starts
}

const follows = (word: string, start: string, ends: Set<string>) => word.startsWith(start) && ends.has(word.slice(start.length))
/** The same, when the last syllable of the start gets this consonant: 가 is 갈, and then 까요. */
const followsWith = (final: string, word: string, start: string, ends: Set<string>) =>
  takeApart(start.at(-1)!)!.final === '' && follows(word, start.slice(0, -1) + withFinal(start.at(-1)!, final), ends)

const followsHelper = (word: string, start: string, helpers: string[]) =>
  word.length > start.length &&
  word.startsWith(start) &&
  helpers.some((helper) => helper !== start && isFormOfStem(helper, word.slice(start.length), { helpers: false }))

/** 시 is a part of these, and not polite. */
const SI_STEMS = list('마시 모시 계시 주무시 드시 잡수시 부시 쑤시 적시 다시')
const hasOwnSi = (stem: string) => endsWithOneOf(stem, SI_STEMS)
const POLITE = list('시 셨 셔 신 실 십')

function isFormOfStem(stem: string, word: string, allow: { helpers?: boolean; polite?: boolean } = {}): boolean {
  const { helpers = true, polite = true } = allow
  const last = stem.at(-1)!
  const { final } = takeApart(last)!
  const { joined, withEu } = startsOf(stem)
  const withoutL = final === 'ㄹ' ? stem.slice(0, -1) + withFinal(last, '') : null
  const short = withoutL ?? stem

  if (
    follows(word, stem, AFTER_STEM) ||
    (final !== '' && final !== 'ㄹ' && follows(word, stem, AFTER_CONSONANT)) ||
    follows(word, short, AFTER_STEM_WITHOUT_L) ||
    followsWith('ㄴ', word, short, AFTER_SHORT_N) ||
    follows(word, `${stem}겠`, AFTER_SS) ||
    (withoutL !== null && follows(word, withoutL, SHORT_NI))
  ) {
    return true
  }

  for (const start of withEu) {
    const base = withoutL ?? start
    if (
      // 열니 is no form of 열다.
      (follows(word, start, AFTER_EU) && !(withoutL && /^[니나]/.test(word.slice(start.length)))) ||
      followsWith('ㄴ', word, base, AFTER_N) ||
      followsWith('ㄹ', word, base, AFTER_L) ||
      followsWith('ㅂ', word, base, AFTER_B) ||
      (withoutL
        ? follows(word, stem.slice(0, -1) + withFinal(last, 'ㄻ'), AFTER_M)
        : followsWith('ㅁ', word, base, AFTER_M))
    ) {
      return true
    }
    if (polite && !hasOwnSi(stem)) {
      if (
        follows(word, base, SHORT_HONORIFIC) ||
        (POLITE.some((si) => word.startsWith(base + si)) && isFormOfStem(`${base}시`, word, { helpers, polite: false }))
      ) {
        return true
      }
    }
  }

  for (const start of joined) {
    if (
      follows(word, start, AFTER_JOINED) ||
      followsWith('ㅆ', word, start, AFTER_SS) ||
      (helpers &&
        (followsHelper(word, start, HELPERS_AFTER_JOINED) || followsHelper(word, `${start}야`, HELPERS_AFTER_JOINED_YA)))
    ) {
      return true
    }
  }

  return (
    helpers &&
    (followsHelper(word, `${stem}고`, HELPERS_AFTER_GO) ||
      followsHelper(word, `${stem}게`, HELPERS_AFTER_GE) ||
      followsHelper(word, `${stem}지`, HELPERS_AFTER_JI))
  )
}

const isSyllables = (text: string) => /^[가-힣]+$/.test(text)

/** If the word is a form of this verb or adjective: 먹었어요 of 먹다. */
export const isFormOf = (basicForm: string, word: string): boolean =>
  basicForm.length > 1 && basicForm.endsWith('다') && isSyllables(basicForm) && isSyllables(word) && isFormOfStem(basicForm.slice(0, -1), word)

// What the end of a stem can be. So 먹어다, 들으다, 마셔다 and 먹었다 are no verbs.
const ENDS_IN_H = [...list('빨갛 파랗 노랗 까맣 하얗 뽀얗 커다랗 동그랗 기다랗 이렇 그렇 저렇 어떻 아무렇'), ...KEEP_H]
const STEMS_IN_D = [...list('듣 걷 묻 싣 깨닫 긷 일컫 곧 알아듣 엿듣 내딛'), ...KEEP_D]
const ENDS_IN_S = [...list('낫 짓 붓 잇 긋 젓'), ...KEEP_S]
const STEMS_IN_L = list(
  '갈 날 놀 달 들 말 물 밀 벌 불 빌 살 알 얼 열 울 일 절 줄 질 털 팔 풀 헐 걸 길 널 늘 덜 돌 둘 멀 쓸 썰 틀 끌 깔 빨 뚫',
)
const ENDS_IN_L = list('들 끌 달 풀 굴 불 틀 말 알 팔 걸 열 돌 날 살 놀 벌 털 갈 밀 물')
const ENDS_IN_TH = list('같 맡 붙 뱉 흩 얕 짙')
const ENDS_IN_U = list('배우 외우 키우 태우 채우 피우 깨우 세우 비우 치우 지우 싸우 데우 재우 메우 띄우 씌우 새우 끼우 틔우')
const ENDS_IN_EU = list('쓰 뜨 쁘 프 모으 담그 잠그')
const ENDS_IN_RA = list('자라 놀라 바라 모자라')
const ENDS_IN_SEO = list('나서 들어서 일어서 돌아서 앞서 넘어서 다가서')
/** More often an ending, or a joined form, than the end of a stem. */
const NOT_AT_THE_END = list('아 어 해 여 애 뻐 빠 퍼 써 커 래 도 세 까 다 잠가 담가 니 더 네 데 게 에 고 노 느')
const SHORT_STEMS = list('내 세 베 메')
/** 만나서 is of 만나다, 켜 of 켜다 and 도와 of 돕다. */
const NO_STEMS = list('만나서 키 도오')

export function canBeStem(stem: string): boolean {
  const last = stem.at(-1)!
  const isOne = stem.length === 1
  const { final, vowel } = takeApart(last)!
  if (NO_STEMS.includes(stem)) {
    return false
  }

  switch (final) {
    case '':
      break
    case 'ㅆ':
      return last === '있'
    case 'ㅎ':
      return endsWithOneOf(stem, ENDS_IN_H)
    case 'ㄷ':
      return STEMS_IN_D.includes(stem)
    case 'ㅅ':
      return endsWithOneOf(stem, ENDS_IN_S)
    case 'ㄹ':
      return isOne ? STEMS_IN_L.includes(last) : ENDS_IN_L.includes(last)
    case 'ㄴ':
      return ['신', '안', '껴안'].includes(stem)
    case 'ㅌ':
      return ENDS_IN_TH.includes(last)
    case 'ㅂ':
      return !['습', '웁'].includes(last) && !stem.endsWith('입니')
    case 'ㄳ':
    case 'ㄽ':
    case 'ㅇ':
    case 'ㅋ':
    case 'ㄿ':
      return false
    default:
      return true
  }

  switch (vowel) {
    case 'ㅘ':
    case 'ㅝ':
    case 'ㅙ':
    case 'ㅑ':
    case 'ㅒ':
    case 'ㅛ':
    case 'ㅠ':
    case 'ㅖ':
    case 'ㅞ':
      return false
    case 'ㅡ':
      return isOne
        ? '쓰크끄뜨트'.includes(last)
        : endsWithOneOf(stem, ENDS_IN_EU) || (last === '르' && takeApart(stem.at(-2)!)!.final === '')
    case 'ㅕ':
      return last === '켜' || last === '펴'
    case 'ㅗ':
      return ['오', '보', '쏘', '꼬'].includes(last)
    case 'ㅜ':
      return last === '우' ? endsWithOneOf(stem, ENDS_IN_U) : '주누꾸두추푸부수루구'.includes(last)
  }
  if (last === '러') {
    return ['그러', '이러', '저러', '어러'].includes(stem)
  }
  if (last === '라') {
    return endsWithOneOf(stem, ENDS_IN_RA)
  }
  if (last === '서') {
    return isOne || endsWithOneOf(stem, ENDS_IN_SEO)
  }
  if (last === '시') {
    return hasOwnSi(stem)
  }
  if (last === '파') {
    return isOne
  }
  return SHORT_STEMS.includes(stem) || !endsWithOneOf(stem, NOT_AT_THE_END)
}

const VOWELS = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ']
const FINALS = ['', ...'ㄱㄲㄴㄵㄶㄷㄹㄺㄻㄼㄾㅀㅁㅂㅄㅅㅆㅈㅊㅌㅍㅎ']

/** The basic forms that a word can come from, without a dictionary: 듣다 and 들다 for 들어요. Mostly one. */
export function guessVerbs(word: string): string[] {
  if (!isSyllables(word)) {
    return []
  }
  const found = new Set<string>()
  const tryStem = (stem: string) => canBeStem(stem) && isFormOfStem(stem, word) && found.add(stem)

  for (const [index, syllable] of [...word].entries()) {
    const head = word.slice(0, index)
    const { final, start } = takeApart(syllable)!
    // The first consonant of a syllable never changes.
    for (const vowel of VOWELS) {
      for (const stemFinal of FINALS) {
        tryStem(head + joinLetters(start, vowel, stemFinal))
      }
    }
    if (final === 'ㄹ') {
      // 모르다 is 몰라요.
      tryStem(`${head}${withFinal(syllable, '')}르`)
    }
  }

  const all = [...found]
  const withSi = all.filter((stem) => hasOwnSi(stem) && stem !== '드시')
  /** 먹어보다 is 먹다 with a helper. */
  const isWithHelper = (stem: string) =>
    all.some(
      (other) =>
        other.length < stem.length &&
        [...startsOf(other).joined].some((start) => ['주', '보', '버리', '있'].some((helper) => stem === start + helper)),
    )
  /** 배우 and not 뱁: 배워요 is of 배우다. */
  const isOfU = (stem: string) =>
    takeApart(stem.at(-1)!)!.final === 'ㅂ' && all.includes(`${stem.slice(0, -1)}${withFinal(stem.at(-1)!, '')}우`)

  return (withSi.length > 0 ? withSi : all).filter((stem) => !isWithHelper(stem) && !isOfU(stem)).map((stem) => `${stem}다`)
}
