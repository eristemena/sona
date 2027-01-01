import type { ReviewQueueCard } from '@sona/domain/content'
import { findWordPlace, type WordPlace } from '@sona/domain/content/word-place'

/** The place of the red pen in the sentence of a card. The same on Today and on both sides in the round. */
export const findCardMark = ({ back, front }: ReviewQueueCard): WordPlace | null =>
  findWordPlace(back.sentenceContext ?? '', [front.surface, front.canonicalForm])
