import { wordsOfLine } from './breakdown.js'
import { takeApart, withFinal } from './korean-text.js'
import type { MeaningLanguage } from './meaning-language.js'

/** What a form of the last verb says. */
export const OTHER_KINDS = ['now', 'past', 'future', 'want', 'not', 'can', 'must'] as const
export type OtherKind = (typeof OTHER_KINDS)[number]
/** The form in the line can be one without a name here, such as 사세요 or 사고 있어요. */
export const FORM_KINDS = [...OTHER_KINDS, 'other'] as const
export type FormKind = (typeof FORM_KINDS)[number]

const withoutSpaces = (text: string) => text.replace(/\s+/g, '')

export type Politeness = 'polite' | 'formal' | 'formal question' | 'plain' | 'casual'

export function politenessOf(form: string): Politeness {
  if (/[요죠]$/.test(form)) {
    return 'polite'
  }
  if (/니[다까]$/.test(form)) {
    return form.endsWith('까') ? 'formal question' : 'formal'
  }
  return form.endsWith('다') ? 'plain' : 'casual'
}

/** The vowels at the end of 사, 먹어, 마셔, 봐, 해, 돼, 그래. A stem such as 마시 has another one. */
const JOINING_VOWELS = 'ㅏㅓㅐㅔㅕㅝㅘㅙㅖㅞㅒ'

/** If `form` starts as the verb does. The first consonant of a syllable never changes in Korean. */
function startsAs(stem: string, form: string): boolean {
  const last = stem.length - 1
  if (form.length < stem.length || takeApart(form[last]!)?.start !== takeApart(stem[last]!)?.start) {
    return false
  }
  const [before, same] = [form.slice(0, last), stem.slice(0, last)]
  // 모르다 is 몰라요: the ㄹ comes into the syllable before.
  return before === same || (stem.endsWith('르') && before === same.slice(0, -1) + withFinal(same.at(-1)!, 'ㄹ'))
}

/** If `joined` is the verb as it stands before 요 and 야: 사, 먹어, 마셔, 추워, 들어, 불러. */
function isJoined(stem: string, joined: string): boolean {
  const end = takeApart(joined.at(-1) ?? '')
  if (!end || end.final !== '' || !JOINING_VOWELS.includes(end.vowel) || !startsAs(stem, joined)) {
    return false
  }
  if (joined.length === stem.length) {
    return true
  }
  if (joined.length !== stem.length + 1 || end.start !== 'ㅇ') {
    return false
  }
  const before = takeApart(stem.at(-1)!)!.final
  const after = takeApart(joined.at(-2)!)!.final
  return after === before || ('ㅂㅅㅎ'.includes(before) && after === '') || (before === 'ㄷ' && after === 'ㄹ')
}

/** 살 of 사다, 먹을 of 먹다. For ㅂ, ㄷ, ㅅ and ㅎ both ways are fine, because some of these verbs change: 잡을 and 추울. */
function withL(stem: string): string[] {
  const [start, last] = [stem.slice(0, -1), stem.at(-1)!]
  const { final } = takeApart(last)!
  if (final === '' || final === 'ㄹ') {
    return [start + withFinal(last, 'ㄹ')]
  }
  const changed: Record<string, string> = {
    ㅂ: `${withFinal(last, '')}울`,
    ㄷ: `${withFinal(last, 'ㄹ')}을`,
    ㅅ: `${withFinal(last, '')}을`,
    ㅎ: withFinal(last, 'ㄹ'),
  }
  return [`${stem}을`, ...(changed[final] ? [start + changed[final]] : [])]
}

const isFormalNow = (stem: string, form: string) => {
  const last = stem.at(-1)!
  const { final } = takeApart(last)!
  const joined = final === '' || final === 'ㄹ' ? `${stem.slice(0, -1)}${withFinal(last, 'ㅂ')}니` : `${stem}습니`
  return form === `${joined}다` || form === `${joined}까`
}

const POLITE_ENDS = ['어요', '습니다', '습니까', '어']
/** `start` with one of the ends, and nothing else. */
const isWith = (form: string, starts: string[], ends: string[]) =>
  starts.some((start) => ends.some((end) => form === start + end))
/** What stands before the end, or null. */
const before = (form: string, ends: string[]) => {
  const end = ends.find((one) => form.endsWith(one))
  return end === undefined ? null : form.slice(0, -end.length)
}

const BUILT: Record<OtherKind, (stem: string, form: string) => boolean> = {
  now: (stem, form) => isFormalNow(stem, form) || isJoined(stem, form.replace(/요$/, '')),
  past: (stem, form) => {
    const head = before(form, POLITE_ENDS) ?? ''
    return (
      takeApart(head.at(-1) ?? '')?.final === 'ㅆ' && isJoined(stem, head.slice(0, -1) + withFinal(head.at(-1)!, ''))
    )
  },
  future: (stem, form) => isWith(form, withL(stem), ['거예요', '겁니다', '겁니까', '것입니다', '것입니까', '거야']),
  want: (stem, form) => isWith(form, [`${stem}고싶`], POLITE_ENDS),
  not: (stem, form) => isWith(form, [`${stem}지않`], ['아요', '습니다', '습니까', '아']),
  can: (stem, form) => isWith(form, withL(stem).map((one) => `${one}수있`), POLITE_ENDS),
  must: (stem, form) => {
    const head = before(form, ['야해요', '야돼요', '야합니다', '야됩니다', '야합니까', '야됩니까', '야해', '야돼'])
    return head !== null && isJoined(stem, head)
  },
}

/**
 * If the form is built from the basic form as its kind says. It does not know which verbs change, so it can take a form
 * that does not exist, but never the one of another kind. "other" only says that it can be a form of this verb.
 */
export function isBuiltAs(kind: FormKind, basicForm: string, form: string): boolean {
  if (!/^[가-힣]+다$/.test(basicForm)) {
    return false
  }
  const stem = basicForm.slice(0, -1)
  const written = withoutSpaces(form)
  if (!/^[가-힣]+$/.test(written)) {
    return false
  }
  return kind === 'other' ? startsAs(stem, written) : BUILT[kind](stem, written)
}

/**
 * The words of a meaning that say a kind. Short on purpose: a word that is missing for the time costs one line, and a
 * wrong one would let a line in that has two right answers. So "lalu" (also "then") and "dulu" (also "first") are not
 * alone in it, and "setiap hari" is not in it, because it fits yesterday too.
 */
const SIGNS: Record<MeaningLanguage, Record<OtherKind, readonly string[]>> = {
  id: {
    past: [
      ...['kemarin', 'tadi', 'sudah', 'telah', 'pernah', 'semalam', 'barusan', 'baru saja', 'yang lalu'],
      ...['minggu lalu', 'bulan lalu', 'tahun lalu', 'hari lalu', 'malam lalu'],
    ],
    now: ['sekarang', 'sedang', 'saat ini'],
    future: [
      ...['akan', 'besok', 'nanti', 'lusa', 'mau', 'hendak'],
      ...['minggu depan', 'bulan depan', 'tahun depan'],
    ],
    want: ['ingin', 'mau', 'pengin', 'pengen', 'hendak'],
    not: ['tidak', 'nggak', 'enggak', 'gak', 'bukan', 'belum', 'jangan', 'tak', 'tanpa'],
    can: ['bisa', 'bisakah', 'dapat', 'mampu', 'boleh', 'bolehkah'],
    must: ['harus', 'perlu', 'wajib', 'mesti'],
  },
  en: {
    past: [],
    now: [],
    future: ['will', "won't", "'ll", 'going to'],
    want: ['want', 'wants', 'wanted', 'would like', "'d like"],
    not: ['not', "n't", 'cannot', 'never', 'no'],
    can: ['can', "can't", 'cannot', 'could', "couldn't", 'able'],
    must: ['must', 'have to', 'has to', 'had to', 'need', 'needs', 'needed', 'should'],
  },
}

export const signsOf = (language: MeaningLanguage, kind: OtherKind) => SIGNS[language][kind]

function says(meaning: string, language: MeaningLanguage, kinds: OtherKind[]): boolean {
  const text = meaning.toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')
  return kinds
    .flatMap((kind) => signsOf(language, kind))
    // n't and 'll stand at the end of a word.
    .some((sign) => new RegExp(`${/^(n't|')/.test(sign) ? '' : '(?<![\\p{L}\'])'}${sign}(?![\\p{L}'])`, 'u').test(text))
}

const TIMES: readonly FormKind[] = ['now', 'past', 'future']
/** 사고 싶었어요 already says "want", also when it has no kind of its own. */
const PARTS: Partial<Record<OtherKind, RegExp>> = {
  want: /고싶/,
  not: /지(않|못)/,
  can: /수(있|없)|지못/,
  must: /야(해|했|하|할|합|돼|됐|되|될|됩)/,
}

/** 있지 않아요 and 알지 않아요 are built right, but Korean says 없어요 and 몰라요. */
const HAS_ITS_OPPOSITE = ['있다', '없다', '알다', '모르다']

export interface TwoForms {
  meaning: string
  language: MeaningLanguage
  korean: string
  right: { kind: FormKind; form: string }
  other: OtherKind
  basicForm: string
  isAdjective: boolean
}

/** False when the other form can be right too, as far as the meaning says, or when nobody says it with this verb. This is the biggest risk of the exercise. */
export function canTellApart({ basicForm, isAdjective, korean, language, meaning, other, right }: TwoForms): boolean {
  if (says(meaning, language, [other]) || PARTS[other]?.test(withoutSpaces(right.form))) {
    return false
  }
  if (TIMES.includes(other)) {
    if (right.kind === 'other' || [other, right.kind].sort().join() === 'future,now') {
      return false
    }
    // 내일 만나요 is a plan too, so a word for tomorrow also says when the form for now is.
    const signs: OtherKind[] = right.kind === 'now' ? ['now', 'future'] : [right.kind as OtherKind]
    // An English verb says the time by itself: "bought". There Sona trusts Claude.
    return language === 'en' || !TIMES.includes(right.kind) || says(meaning, language, signs)
  }
  if (other === 'not' && HAS_ITS_OPPOSITE.includes(basicForm)) {
    return false
  }
  if ((other === 'not' || other === 'can') && wordsOfLine(korean).some((word) => word === '안' || word === '못')) {
    return false
  }
  return !(isAdjective && (other === 'want' || other === 'can'))
}
