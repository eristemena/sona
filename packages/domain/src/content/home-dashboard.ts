import type { MeaningLanguage } from './meaning-language.js'
import type { ReviewQueueCard } from './review-card.js'

/** The lesson to go on with, at the sentence where the learner stopped. */
export interface LessonToContinue {
  contentItemId: string
  title: string
  isSong: boolean
  /** Its last sentence was played or chosen. It then starts at the first one again. */
  isFinished: boolean
  sentence: string
  /** From 1. */
  sentenceNumber: number
  sentenceCount: number
}

/** All days are `YYYY-MM-DD` in the time zone of the server. */
export interface StudyDays {
  today: string
  thisMonth: string[]
  /** The last one before today. */
  last: string | null
  total: number
}

/** A round of an exercise that is not finished. */
export interface WaitingRound {
  /** The line of now, from 1. */
  line: number
  lineCount: number
}

export interface HomeDashboardSnapshot {
  generatedAt: number
  dueCount: number
  roundSize: number
  /** The card that Review shows first. */
  firstCard: ReviewQueueCard | null
  /** Always empty. A page from before Phase 21 reads it, and breaks without it. */
  recentVocabulary: []
  lesson: LessonToContinue | null
  studyDays: StudyDays
  /** At least one line for "Listen and build". */
  hasLinesToBuild: boolean
  /** At least one line for "Build from meaning". */
  hasMeaningsToBuild: boolean
  /** Of "Build from meaning". A server from before Phase 21 does not send it. */
  waitingRound?: WaitingRound | null
  /** Of "Listen and build". A server from before Phase 22 does not send it. */
  waitingListenRound?: WaitingRound | null
  /** Of the meanings. A server from before Phase 21 does not send it. */
  language?: MeaningLanguage
}
