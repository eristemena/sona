import type { ValidationOutcome } from './content-library-item.js'
import type { RequiredDifficultyLevel } from './difficulty.js'
import { normalizeSearchText } from './content-id.js'

/** The one model for all text: lessons, their level, words and grammar. */
export const TEXT_MODEL = 'claude-sonnet-5-6'

export interface GeneratedPracticeContent {
  sentences: string[];
}

export function normalizeGenerationTopic(topic: string): string {
  return topic.trim().replace(/\s+/g, ' ')
}

export function assertGenerationTopic(topic: string): string {
  const normalizedTopic = normalizeGenerationTopic(topic)

  if (!normalizedTopic) {
    throw new Error('Write a topic first.')
  }

  return normalizedTopic
}

export function normalizeGeneratedSentences(sentences: string[]): string[] {
  return sentences.map((sentence) => sentence.trim().replace(/\s+/g, ' ')).filter((sentence) => sentence.length > 0)
}

export function deriveGeneratedTitle(topic: string): string {
  const normalizedTopic = assertGenerationTopic(topic);
  const [firstCharacter = "", ...remainingCharacters] =
    Array.from(normalizedTopic);

  return `${firstCharacter.toLocaleUpperCase()}${remainingCharacters.join("")}`;
}

export function createGeneratedSearchText(title: string, topic: string, sentences: string[]): string {
  return normalizeSearchText([title, topic, ...normalizeGeneratedSentences(sentences)].join(' '))
}

export function createGeneratedDuplicateCheckText(sentences: string[]): string {
  return normalizeSearchText(normalizeGeneratedSentences(sentences).join(' '))
}

export function formatGenerationProvenanceDetail(input: {
  topic: string
  /** Stands in the place of the topic. */
  source?: string | undefined
  requestedDifficulty: RequiredDifficultyLevel
  validatedDifficulty: RequiredDifficultyLevel
  validationOutcome: Exclude<ValidationOutcome, 'rejected'>
  requestedDifficultyBadge: string
  validatedDifficultyBadge: string
}): string {
  const parts = [
    input.source ?? `Topic: ${assertGenerationTopic(input.topic)}`,
    `requested difficulty: ${input.requestedDifficultyBadge}`,
    `validated difficulty: ${input.validatedDifficultyBadge}`,
  ]

  if (input.validationOutcome === 'relabeled' && input.requestedDifficulty !== input.validatedDifficulty) {
    parts.push('validation outcome: relabeled')
  }

  return parts.join(' · ')
}