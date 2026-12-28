import { takeApart } from './korean-text.js'
import { isWrongLanguage, LANGUAGE_NAMES, type MeaningLanguage } from './meaning-language.js'

export const WORD_KINDS = [
  'noun',
  'name',
  'pronoun',
  'number',
  'verb',
  'adjective',
  'determiner',
  'adverb',
  'particle',
  'exclamation',
] as const
export type WordKind = (typeof WORD_KINDS)[number]

export const KIND_NAMES: Record<MeaningLanguage, Record<WordKind, string>> = {
  en: {
    noun: 'noun',
    name: 'name',
    pronoun: 'pronoun',
    number: 'number',
    verb: 'verb',
    adjective: 'adjective',
    determiner: 'determiner',
    adverb: 'adverb',
    particle: 'particle',
    exclamation: 'exclamation',
  },
  id: {
    noun: 'kata benda',
    name: 'nama',
    pronoun: 'kata ganti',
    number: 'kata bilangan',
    verb: 'kata kerja',
    adjective: 'kata sifat',
    determiner: 'kata penentu',
    adverb: 'kata keterangan',
    particle: 'partikel',
    exclamation: 'kata seru',
  },
}

/** What kind of word it is, and its basic form. */
export interface WordType {
  kind: WordKind
  basicForm: string
  /** Of the basic form. Null when there is no good one in this language. */
  meaning: string | null
}

/** As a card has it. The kind and the basic form are the same in both languages. */
export type CardWordType = Omit<WordType, 'meaning'> & { meanings: Record<MeaningLanguage, string | null> }

/** As Claude said it, not checked. It is saved like this, so a better check later needs no new request. */
export interface WrittenWordType {
  wordKind: unknown
  basicForm: unknown
  basicMeaning: unknown
}

/** The form of the answer, as JSON Schema. */
export const WORD_TYPE_ANSWER = {
  wordKind: { type: 'string', enum: [...WORD_KINDS, 'unclear'] },
  basicForm: { type: 'string' },
  basicMeaning: { type: 'string' },
}

const MOST_WORDS_IN_BRACKETS = 4

const isWholeKorean = (text: string) => /^[가-힣]+$/.test(text)
export const isWordKind = (value: unknown): value is WordKind => WORD_KINDS.includes(value as WordKind)

/** Only a word of whole Korean syllables. "coffee를" and "ㅋㅋ" have no line, so nobody has to ask. */
export const canHaveWordType = isWholeKorean

/** The dictionary gives 있다 three kinds. The learner sees one, always the same. */
const FIXED_KINDS: Record<string, WordKind> = { 있다: 'verb', 없다: 'adjective' }

/** Forms where a vowel or the noun itself changes. */
const FORMS: Record<string, string[]> = {
  나: ['내', '내가'],
  너: ['네', '네가', '니가'],
  저: ['제', '제가'],
  누구: ['누가'],
  거: ['게'],
  이거: ['이게'],
  그거: ['그게'],
  저거: ['저게'],
}
const STARTS: Record<string, string[]> = {
  이것: ['이거', '이건', '이걸', '이게'],
  그것: ['그거', '그건', '그걸', '그게'],
  저것: ['저거', '저건', '저걸', '저게'],
  것: ['거', '건', '걸', '게'],
  무엇: ['뭐', '뭘', '뭔'],
}

/** 영활 is 영화 with ㄹ, and 난 is 나 with ㄴ. Nothing may come after it, or 물을 could be 무. */
function hasOnlyFinalAdded(token: string, basicForm: string): boolean {
  const [last, first] = [takeApart(token.at(-1)!)!, takeApart(basicForm.at(-1)!)!]
  return (
    token.slice(0, -1) === basicForm.slice(0, -1) &&
    first.final === '' &&
    ['ㄴ', 'ㄹ'].includes(last.final) &&
    last.start === first.start &&
    last.vowel === first.vowel
  )
}

function fits(token: string, kind: WordKind, basicForm: string): boolean {
  if (kind === 'verb' || kind === 'adjective') {
    // The first consonant never changes in Korean.
    return basicForm.length > 1 && basicForm.endsWith('다') && takeApart(token)!.start === takeApart(basicForm)!.start
  }
  return (
    token.startsWith(basicForm) ||
    hasOnlyFinalAdded(token, basicForm) ||
    Boolean(FORMS[basicForm]?.includes(token)) ||
    Boolean(STARTS[basicForm]?.some((start) => token.startsWith(start)))
  )
}

/** Null when the kind is not clear, or when this cannot be the basic form of the word. Sona never guesses. */
export function checkWordType(token: string, written: WrittenWordType, language: MeaningLanguage): WordType | null {
  const { basicForm, basicMeaning } = written
  if (typeof basicForm !== 'string' || !isWholeKorean(token) || !isWholeKorean(basicForm)) {
    return null
  }
  const kind = FIXED_KINDS[basicForm] ?? written.wordKind
  return isWordKind(kind) && fits(token, kind, basicForm)
    ? { kind, basicForm, meaning: checkMeaning(basicMeaning, language) }
    : null
}

function checkMeaning(value: unknown, language: MeaningLanguage): string | null {
  const meaning = typeof value === 'string' ? value.trim() : ''
  return isWrongLanguage(meaning, language) || meaning.split(/\s+/).length > MOST_WORDS_IN_BRACKETS || /[()]/.test(meaning)
    ? null
    : meaning
}

const FIELDS = Object.keys(WORD_TYPE_ANSWER) as Array<keyof WrittenWordType>

/** The three fields of a saved answer. Null when nobody ever asked for them. */
export function readWrittenWordType(responseJson: string): WrittenWordType | null {
  const saved = parse(responseJson)
  return 'wordKind' in saved ? pick(saved) : null
}

/** The same saved answer with these three fields. Everything else in it stays. */
export const addWrittenWordType = (responseJson: string, written: WrittenWordType): string =>
  JSON.stringify({ ...parse(responseJson), ...pick(written) })

const pick = (from: object) =>
  Object.fromEntries(FIELDS.map((field) => [field, (from as Record<string, unknown>)[field]])) as unknown as WrittenWordType

function parse(json: string): object {
  try {
    const value: unknown = JSON.parse(json)
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

/** The parts of the line: "kata sifat, dari 바쁘다 (sibuk)". */
export interface WordTypeLine {
  kindName: string
  /** Null when the word is already its basic form. */
  from: { word: string; basicForm: string } | null
  meaning: string | null
}

export function toWordTypeLine(
  { basicForm, kind, meaning }: WordType,
  shown: { token: string; meaning: string | null; language: MeaningLanguage },
): WordTypeLine {
  const kindName = KIND_NAMES[shown.language][kind]
  if (basicForm === shown.token) {
    return { kindName, from: null, meaning: null }
  }
  const isSaidAbove = meaning?.toLowerCase() === shown.meaning?.trim().toLowerCase()
  return {
    kindName,
    from: { word: shown.language === 'en' ? 'from' : 'dari', basicForm },
    meaning: isSaidAbove ? null : meaning,
  }
}

const EXAMPLES: Record<MeaningLanguage, string> = { en: '"to eat" or "to be busy"', id: '"makan" or "sibuk"' }

/** The rules for the kind and the basic form, the same in every question to Claude. */
export function buildWordFormRules(): string {
  return [
    'wordKind, basicForm and basicMeaning are about the main word of the tapped token, without its particles and endings, as the dictionary of the National Institute of Korean Language has it.',
    'wordKind is its kind in this sentence: noun, name (only of a person or a group, a place is a noun), pronoun, number (also with its counter, such as 두시), verb, adjective, determiner, adverb, particle, exclamation, or unclear when you are not sure. An ending does not change the kind: 크게 is an adjective. A noun with 이다 or 요 is a noun. A helping word has the kind that the dictionary gives it: 싶다 is an adjective.',
    'basicForm is its dictionary form in Korean letters, with nothing else: a verb or an adjective ends in 다, and every other word stands without particles, 이다 or 요. Keep the word that the token has: 저 for 제가, 나 for 날, 이거 for 이건, 거 for 거예요, 두시 for 두시에. When the token has two words, take the first one: 하다 for 할거예요.',
  ].join('\n')
}

/** The rules for the three fields. */
export function buildWordTypeRules(language: MeaningLanguage): string {
  return [
    buildWordFormRules(),
    buildBasicMeaningRule('basicMeaning', language),
  ].join('\n')
}

export const buildBasicMeaningRule = (field: string, language: MeaningLanguage) =>
  `${field} is the ${LANGUAGE_NAMES[language]} of basicForm itself, as in this sentence, at most 4 words and without brackets, such as ${EXAMPLES[language]}.`

/** Only for a word that was explained before Sona asked for its kind. */
export function buildWordTypeSystemPrompt(language: MeaningLanguage): string {
  const task = 'You tell a beginner what kind of word a word in a Korean sentence is, and its basic form. Return compact JSON only.'
  return language === 'en' ? task : `${task} The learner is Indonesian.`
}

export function buildWordTypeUserPrompt(question: {
  token: string
  sentenceContext: string
  /** The one that the learner sees. */
  meaning: string
  language: MeaningLanguage
}): string {
  return [
    `Sentence context: ${question.sentenceContext}`,
    `Tapped token: ${question.token}`,
    `Its meaning in this sentence: ${question.meaning}`,
    'Return JSON with: wordKind, basicForm, basicMeaning.',
    buildWordTypeRules(question.language),
  ].join('\n')
}
