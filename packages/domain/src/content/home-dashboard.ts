import type { MeaningLanguage } from './meaning-language.js'
import type { ReviewQueueCard } from './review-card.js'

export interface RecentVocabularyItem {
  reviewCardId: string
  surface: string
  meaning: string | null
  /** Of the meaning. */
  language: MeaningLanguage
  createdAt: number
  sourceContentItemId: string
}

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

export interface HomeDashboardSnapshot {
  generatedAt: number
  dueCount: number
  roundSize: number
  /** The card that Review shows first. */
  firstCard: ReviewQueueCard | null
  recentVocabulary: RecentVocabularyItem[]
  lesson: LessonToContinue | null
  studyDays: StudyDays
  /** At least one line for "Listen and build". */
  hasLinesToBuild: boolean
  /** At least one line for "Build from meaning". */
  hasMeaningsToBuild: boolean
}
