import type { ReadingPreferences } from '../settings/study-preferences.js'
import type { ShownBreakdown } from './breakdown.js'
import type { LessonCards } from './card-lesson.js'
import type { ContentBlock } from './content-block.js'
import type { MeaningLanguage } from './meaning-language.js'

export type ReadingPlaybackState = 'idle' | 'buffering' | 'playing' | 'paused' | 'ended'

export interface ReadingToken {
  index: number
  surface: string
  normalized?: string
  start?: number
  end?: number
}

export interface ReadingBlock
  extends Pick<ContentBlock, 'id' | 'contentItemId' | 'korean' | 'romanization' | 'audioOffset' | 'sentenceOrdinal' | 'startsParagraph'> {
  tokens: ReadingToken[]
  /** The words of this sentence that belong to a card of the lesson, with their endings. */
  cardWords?: string[]
  /** The saved translation of this line, in the language of the lesson. It stays hidden until the learner wants to see it. */
  translation?: string
  /** How this line is built, when the learner asked for it before. It belongs to the Korean and the translation above. */
  breakdown?: ShownBreakdown
}

export interface ReadingSessionProgress {
  activeBlockId: string | null
  playbackState: ReadingPlaybackState
  /** The speed of a lesson from before the one speed for all. Not used, and saved as it was. */
  playbackRate: number
  currentTimeMs: number
  highlightedTokenIndex: number | null
}

export interface SaveReadingProgressInput {
  contentItemId: string
  activeBlockId: string | null
  playbackState: ReadingPlaybackState
  playbackRate: number
  currentTimeMs: number
  highlightedTokenIndex: number | null
}

export interface ReadingLesson {
  /** Of the translations. The lesson keeps it while it is open. */
  language: MeaningLanguage
  contentItemId: string
  itemTitle: string
  provenanceLabel: string
  provenanceDetail: string
  blocks: ReadingBlock[]
  /** A finished lesson opens at its first sentence. */
  progress: ReadingSessionProgress
  /** Only a lesson that was made from cards, while one of their words is still in it. */
  cards?: LessonCards
}

export interface ReadingSessionSnapshot extends ReadingLesson, ReadingPreferences {}

export function createDefaultReadingProgress(): ReadingSessionProgress {
  return {
    activeBlockId: null,
    playbackState: 'idle',
    playbackRate: 1,
    currentTimeMs: 0,
    highlightedTokenIndex: null,
  }
}