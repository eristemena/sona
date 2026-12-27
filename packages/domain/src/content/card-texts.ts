import {
  INDONESIAN_STYLE,
  keepRightLanguage,
  LANGUAGE_NAMES,
  otherLanguage,
  type MeaningLanguage,
} from './meaning-language.js'

/** The texts of a card in one language. */
export interface CardTexts {
  meaning: string
  grammarPattern: string | null
  /** First the politeness, then the grammar. */
  grammarDetails: string | null
  sentenceTranslation: string | null
}

/** As they are saved. A card can have no text, or only some. */
export type SavedCardTexts = { [Name in keyof CardTexts]: string | null }

export type CardSides = Record<MeaningLanguage, SavedCardTexts>

export const hasMeaning = <Texts extends { meaning: string | null }>(texts: Texts): texts is Texts & { meaning: string } =>
  Boolean(texts.meaning?.trim())

/**
 * The texts that a card shows. A card has a language when its meaning is there, and then all texts are in it, never a
 * mix. Without the wanted one it shows the other, and `language` says so. Null is a page from before Indonesian: it
 * knows only English, and would save the Indonesian as English.
 */
export function pickCardTexts(
  sides: CardSides,
  wanted: MeaningLanguage | null,
): SavedCardTexts & { language: MeaningLanguage } {
  const first = wanted ?? 'en'
  const other = otherLanguage(first)
  const language = wanted && !hasMeaning(sides[first]) && hasMeaning(sides[other]) ? other : first
  return { ...sides[language], language }
}

/** What a card gets besides its meaning and its sentence. */
export interface CardParts {
  pattern: boolean
  register: boolean
  explanation: boolean
}

export interface CardToWrite {
  word: string
  sentence: string | null
  /** In the other language. Only to choose the same sense of the word. */
  otherMeaning: string | null
  parts: CardParts
}

/** A card as Claude wrote it. Nothing in it is sure. */
export type WrittenCard = Record<string, unknown>

/** The same parts as the card has in the other language. Without any text there: what a tapped word gets. */
export function partsOf(other: Omit<SavedCardTexts, 'sentenceTranslation'> | null, language: MeaningLanguage): CardParts {
  if (!other) {
    return { pattern: true, register: true, explanation: false }
  }
  const details = other.grammarDetails?.trim() ?? ''
  return {
    pattern: Boolean(other.grammarPattern?.trim()),
    register: details !== '',
    explanation: details !== '' && !ONLY_REGISTER[language].test(details),
  }
}

/** As `buildGrammarDetails` writes it without an explanation. */
const ONLY_REGISTER: Record<MeaningLanguage, RegExp> = {
  en: /^[^.]{1,60} register\.$/,
  id: /^[^\s.]+(?: [^\s.]+){0,2}\.$/,
}

/** The explanation of a card. Indonesian has no fixed word in it. */
export function buildGrammarDetails(
  { grammarExplanation, register }: { register: string; grammarExplanation: string | null },
  language: MeaningLanguage,
): string | null {
  const politeness = register.trim().replace(/\.$/, '')
  return (
    [
      politeness && (language === 'en' ? `${register} register.` : `${politeness[0]!.toUpperCase()}${politeness.slice(1)}.`),
      grammarExplanation?.trim(),
    ]
      .filter(Boolean)
      .join(' ') || null
  )
}

export function buildCardTextsSystemPrompt(language: MeaningLanguage): string {
  const name = LANGUAGE_NAMES[language]
  const other = LANGUAGE_NAMES[otherLanguage(language)]
  return [
    `You write the ${name} side of Korean flashcards for a beginner.`,
    `Each card has a Korean word and mostly the sentence where the learner met it. Say what the word means in that sentence, not everything that it can mean.`,
    `The meaning in ${other} is there only to choose the same sense, when the word has more than one. The learner can have typed it. Never translate its words: work from the Korean.`,
    `meaning is the ${name} of the word in this sentence, at most 6 words, as on a flashcard, with no explanation in it.`,
    `sentence is the ${name} of the whole sentence.`,
    'pattern is only the name of the grammar pattern in the word itself, not in another part of the sentence, with its Korean form in Korean letters, at most 6 words.',
    'register is how polite the word is here, at most 3 words.',
    'explanation is about the form of the word in this sentence: concise, at most 3 short sentences.',
    'Write only the parts that the card asks for. Give an empty text for each other part.',
    `All parts are in ${name}, with no romanization, numbering, or markdown.`,
    'For each card, give its number and word. word is the Korean word of that card, copied exactly.',
    language === 'id' ? INDONESIAN_STYLE : 'Keep the English natural and simple.',
  ].join(' ')
}

export function buildCardTextsUserPrompt(cards: CardToWrite[], language: MeaningLanguage): string {
  const other = LANGUAGE_NAMES[otherLanguage(language)]
  return [
    `Write the ${LANGUAGE_NAMES[language]} for these ${cards.length} cards.`,
    ...cards.map(({ otherMeaning, parts, sentence, word }, index) =>
      [
        `${index + 1}. ${toOneLine(word)}`,
        sentence && `sentence: ${toOneLine(sentence)}`,
        otherMeaning && `meaning in ${other}: ${toOneLine(otherMeaning)}`,
        `write: ${[
          'meaning',
          sentence && 'sentence',
          parts.pattern && 'pattern',
          parts.register && 'register',
          parts.explanation && 'explanation',
        ]
          .filter(Boolean)
          .join(', ')}`,
      ]
        .filter(Boolean)
        .join('\n'),
    ),
  ].join('\n')
}

/** The texts for each card, or null where the answer is missing, double, wrong or in the other language. */
export function checkWrittenCards(
  cards: CardToWrite[],
  written: WrittenCard[],
  language: MeaningLanguage,
): Array<CardTexts | null> {
  const answers = cards.map(({ parts, sentence, word }, index) => {
    const found = written.filter(({ number }) => number === index + 1)
    const read = (name: string) => toOneLine(typeof found[0]?.[name] === 'string' ? (found[0][name] as string) : '')
    const answer = {
      meaning: read('meaning'),
      sentence: sentence ? read('sentence') : null,
      pattern: (parts.pattern && read('pattern')) || null,
      register: parts.register ? read('register') : '',
      explanation: parts.explanation ? read('explanation') : null,
    }
    const isThisCard = found.length === 1 && read('word').normalize('NFC') === toOneLine(word).normalize('NFC')
    return isThisCard && answer.meaning && answer.sentence !== '' && answer.explanation !== '' ? answer : null
  })

  return keepRightLanguage(answers, language, ({ explanation, meaning, sentence }) =>
    [meaning, sentence, explanation].filter((text) => text !== null),
  ).map(
    (answer) =>
      answer && {
        meaning: answer.meaning,
        grammarPattern: answer.pattern,
        grammarDetails: buildGrammarDetails({ register: answer.register, grammarExplanation: answer.explanation }, language),
        sentenceTranslation: answer.sentence,
      },
  )
}

const toOneLine = (text: string) => text.replace(/\s+/g, ' ').trim()

/** So many cards are in one request. */
export const CARDS_IN_REQUEST = 10

/** Why the work stopped, when some answers could not be used. The page then says what became of the others. */
export const NOT_GOOD_ANSWER = 'Claude could not give a good answer.'

/** What Claude does with the missing cards. The numbers are the cards of this tap. */
export type CardTextsWork =
  | { status: 'none' }
  | { status: 'writing'; language: MeaningLanguage; total: number; done: number }
  | {
      status: 'stopped'
      language: MeaningLanguage
      total: number
      done: number
      /** Null when Sona does not know it, or when it is too old to be true. */
      reason: string | null
    }

export interface CardTextsSnapshot {
  /** Always counted from the cards, never from the work. */
  all: number
  missing: Record<MeaningLanguage, number>
  /** Without a meaning in any language. */
  empty: number
  work: CardTextsWork
}

/** In dollars, from the paid test on 2026-12-27: 10 cards for $0.020 and $0.029. */
export const PRICE_OF_CARD = 0.003

/** Rounded up to a cent, so the real price is not higher. */
export function describePrice(cards: number): string {
  const cents = Math.ceil(cards * PRICE_OF_CARD * 100 - 1e-9)
  return cards * PRICE_OF_CARD < 0.01 ? 'less than $0.01' : `about $${(cents / 100).toFixed(2)}`
}
