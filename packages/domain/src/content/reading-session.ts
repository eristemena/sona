import type { ReadingPreferences } from '../settings/study-preferences.js'
import type { LessonCards } from './card-lesson.js'
import type { ContentBlock } from './content-block.js'

export type ReadingPlaybackState = 'idle' | 'buffering' | 'playing' | 'paused' | 'ended'

export interface ReadingToken {
  index: number
  surface: string
  normalized?: string
  start?: number
  end?: number
}

export interface ReadingBlock
  extends Pick<ContentBlock, 'id' | 'contentItemId' | 'korean' | 'romanization' | 'audioOffset' | 'sentenceOrdinal'> {
  tokens: ReadingToken[]
  /** The words of this sentence that belong to a card of the lesson, with their endings. */
  cardWords?: string[]
  /** The saved English of this line. It stays hidden until the learner wants to see it. */
  english?: string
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