import type { StudyKoreanLevel } from '../settings/study-preferences.js'
import { CARD_LESSON_SENTENCES } from './card-lesson.js'
import { toDifficultyBadge } from './difficulty.js'
import type { MeaningLanguage } from './meaning-language.js'

/** Both levels of Settings are 초급. */
export const CARD_LESSON_DIFFICULTY = 1 as const

const LEVEL_NAMES: Record<StudyKoreanLevel, string> = {
  'topik-i-core': 'TOPIK 1',
  'topik-ii-core': 'TOPIK 2',
}

export interface CardLessonRequest {
  words: Array<{ word: string; meaning: string | null; language: MeaningLanguage }>
  level: StudyKoreanLevel
  /** Words that the learner knows or saw often. */
  easyWords: string[]
}

/** Sentences that were not good enough, for the second try. */
export interface RefusedSentences {
  sentences: string[]
  problems: string[]
}

/** A word in a new sentence that belongs to a card word. */
export interface CardWordLink {
  /** Of the sentence, from 0. */
  sentenceIndex: number
  /** Of the card word, from 0. */
  wordIndex: number
  /** One whole word of the sentence, with its ending. */
  inSentence: string
}

export interface CardSentences {
  sentences: string[]
  links: CardWordLink[]
}

const difficulty = `${toDifficultyBadge(CARD_LESSON_DIFFICULTY)} (${CARD_LESSON_DIFFICULTY})`

const listSentences = (sentences: string[]) => sentences.map((sentence, index) => `${index + 1}. ${sentence}`)

const listWords = (words: CardLessonRequest['words']) =>
  words.map(({ meaning, word }) => `- ${word}${meaning ? ` (${meaning})` : ''}`)

/** Only when Claude must know it, so the text stays as it was for a deck in English. */
const languageOfMeanings = (words: CardLessonRequest['words']) =>
  words.some(({ language, meaning }) => meaning && language === 'id')
    ? ['The meanings of the card words can be in Indonesian or in English.']
    : []

export function buildCardSentencesSystemPrompt(words: CardLessonRequest['words']): string {
  return [
    'You write short Korean reading lessons for a beginner who just reviewed a few words on flashcards.',
    `Write exactly ${CARD_LESSON_SENTENCES} natural Korean sentences at ${difficulty} difficulty level. Together they tell one small everyday story.`,
    'Every sentence has at least one card word, also a sentence that only moves the story on.',
    'Use each card word in at least two sentences, with the meaning that is given.',
    'The card shows only one form of the word. Use the word in different forms in the lesson, where they sound natural: with another particle, without a particle, or with another simple ending. For example, 물을 on the card can be 물이, 물도 or 물 in a sentence, and 가요 can be 갔어요 or 가고. A fixed expression keeps its form.',
    'Use at most two card words in one sentence, and only where they sound natural.',
    'Every sentence must be one that a Korean would really say. When a second sentence with a card word would sound strange, use that word only once.',
    'Keep each sentence short, at most 8 words. All other words must be very common. At most one word in a sentence can be new for the learner.',
    'The Korean is only the sentence, with no translation, romanization, numbering, or markdown.',
    'For each sentence, list all its card words: the card word copied exactly from the list, without its meaning, and the word copied exactly from the sentence, with its ending, without spaces or punctuation.',
    ...languageOfMeanings(words),
  ].join(' ')
}

export function buildCardSentencesUserPrompt(
  { easyWords, level, words }: CardLessonRequest,
  refused?: RefusedSentences | null,
): string {
  return [
    `The learner studies for ${LEVEL_NAMES[level]}.`,
    'Card words:',
    ...listWords(words),
    ...(easyWords.length > 0 ? [`Words that the learner knows or saw often: ${easyWords.join(', ')}`] : []),
    ...(refused
      ? [
          'You wrote these sentences before, and they were not good enough:',
          ...listSentences(refused.sentences),
          'What was wrong:',
          ...refused.problems.map((problem) => `- ${problem}`),
          'Write the lesson again without these problems. You can keep the good sentences.',
        ]
      : []),
  ].join('\n')
}

export function buildCardCheckSystemPrompt(words: CardLessonRequest['words']): string {
  return [
    'You check Korean sentences that were written for a beginner.',
    'First judge the difficulty of all sentences together.',
    'Respond with accepted when they match the requested level, with relabeled when they are useful but fit a neighboring level better, and with rejected when they are unnatural, wrong, or too far from the requested level.',
    'Then judge each numbered pair. isSameWord is true only when the word in the sentence is the card word, with the same or another particle or ending, and has the meaning of the card in that sentence. 저는 and 제가 are the same word. A different word that looks or sounds alike is false.',
    ...languageOfMeanings(words),
  ].join(' ')
}

export function buildCardCheckUserPrompt(
  { level, words }: Pick<CardLessonRequest, 'level' | 'words'>,
  { links, sentences }: CardSentences,
): string {
  return [
    `Requested difficulty: ${difficulty}, for a learner who studies for ${LEVEL_NAMES[level]}.`,
    'Sentences:',
    ...listSentences(sentences),
    'Pairs:',
    ...links.map(({ inSentence, sentenceIndex, wordIndex }, index) => {
      const { meaning, word } = words[wordIndex]!
      return `${index + 1}. ${inSentence} in sentence ${sentenceIndex + 1}, card word ${word}${meaning ? ` (${meaning})` : ''}`
    }),
  ].join('\n')
}
