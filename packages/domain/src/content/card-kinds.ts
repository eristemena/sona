import type { CardWork } from './card-work.js'
import { LANGUAGE_NAMES, type MeaningLanguage } from './meaning-language.js'
import { buildBasicMeaningRule, buildWordFormRules, checkWordType, WORD_TYPE_ANSWER, type CardWordType } from './word-type.js'

/** A card whose word has no kind yet. */
export interface CardToName {
  word: string
  sentence: string | null
  /** Only to choose the right sense of the word. */
  meanings: Record<MeaningLanguage, string | null>
}

/** As Claude wrote it. Nothing in it is sure. */
export type WrittenKind = Record<string, unknown>

/** "unclear" is an answer too: the card shows no kind, and nobody asks again. */
export type NamedCard = CardWordType | 'unclear'

const LANGUAGES: MeaningLanguage[] = ['en', 'id']
const MEANING_FIELDS = { en: 'basicMeaningEnglish', id: 'basicMeaningIndonesian' } as const

/** The form of the answer for one card, as JSON Schema. Both languages at once, so another choice in Settings costs nothing. */
export const CARD_KIND_ANSWER = {
  number: { type: 'integer' },
  word: WORD_TYPE_ANSWER.basicForm,
  wordKind: WORD_TYPE_ANSWER.wordKind,
  basicForm: WORD_TYPE_ANSWER.basicForm,
  [MEANING_FIELDS.en]: WORD_TYPE_ANSWER.basicMeaning,
  [MEANING_FIELDS.id]: WORD_TYPE_ANSWER.basicMeaning,
}

export function buildKindsSystemPrompt(): string {
  return [
    'You tell a beginner what kind of word each Korean word on a flashcard is, and its basic form.',
    'Each card has a Korean word, which is the tapped token, and mostly the sentence where the learner met it.',
    'The meanings are there only to choose the right sense, when the word has more than one. The learner can have typed them.',
    'For each card, give its number and word. word is the Korean word of that card, copied exactly.',
    buildWordFormRules(),
    'All of this is about the word of the card alone, also when it is a helping word after another word: 있다 for 있어요 in 자고 있어요. Such a word is not unclear.',
    ...LANGUAGES.map((language) => buildBasicMeaningRule(MEANING_FIELDS[language], language)),
  ].join('\n')
}

export function buildKindsUserPrompt(cards: CardToName[]): string {
  return [
    `Give the kind and the basic form for these ${cards.length} cards.`,
    ...cards.map(({ meanings, sentence, word }, index) =>
      [
        `${index + 1}. ${toOneLine(word)}`,
        sentence && `sentence: ${toOneLine(sentence)}`,
        ...LANGUAGES.map(
          (language) => meanings[language] && `meaning in ${LANGUAGE_NAMES[language]}: ${toOneLine(meanings[language])}`,
        ),
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n')
}

/** The kind for each card, or null where the answer is missing, double, or for another word. */
export function checkWrittenKinds(cards: CardToName[], written: WrittenKind[]): Array<NamedCard | null> {
  return cards.map(({ word }, index) => {
    const found = written.filter(({ number }) => number === index + 1)
    const [answer] = found
    if (
      !answer ||
      found.length > 1 ||
      typeof answer.word !== 'string' ||
      toOneLine(answer.word).normalize('NFC') !== toOneLine(word).normalize('NFC') ||
      typeof answer.wordKind !== 'string' ||
      typeof answer.basicForm !== 'string'
    ) {
      return null
    }
    const { basicForm, wordKind } = answer
    const read = (language: MeaningLanguage) =>
      checkWordType(word, { wordKind, basicForm, basicMeaning: answer[MEANING_FIELDS[language]] }, language)
    const type = read('en')
    return type ? { kind: type.kind, basicForm: type.basicForm, meanings: { en: type.meaning, id: read('id')?.meaning ?? null } } : 'unclear'
  })
}

const toOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

export interface CardKindsSnapshot {
  all: number
  /** Nobody ever asked for their kind. Counted from the cards, never from the work. */
  missing: number
  work: CardWork
}

/** In dollars, and a bit high: the paid tests on 2026-12-28 were 20 cards for $0.022 and $0.024. */
export const PRICE_OF_KIND = 0.0015
