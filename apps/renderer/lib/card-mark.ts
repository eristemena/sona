import type { ReviewQueueCard } from '@sona/domain/content'
import { findOtherEnding } from '@sona/domain/content/other-ending'
import { findWordPlace, type WordPlace } from '@sona/domain/content/word-place'

/** The place of the red pen in the sentence of a card. The same on Today and on both sides in the round. */
export const findCardMark = ({ back, front }: ReviewQueueCard): WordPlace | null => {
  const sentence = back.sentenceContext ?? ''
  return findWordPlace(sentence, [front.surface, front.canonicalForm]) ?? findOtherEnding(sentence, back.wordType)
}
