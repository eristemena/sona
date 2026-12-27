export const STUDY_KOREAN_LEVEL_SETTING_KEY = 'study.koreanLevel'
export const STUDY_ANNOTATION_CACHE_DAYS_SETTING_KEY = 'study.annotationCacheDays'
export const ROUND_SIZE_SETTING_KEY = 'study.roundSize'
export const SQUARES_SETTING_KEY = 'study.squares'
export const KEEP_PLAYING_SETTING_KEY = 'study.keepPlaying'
export const SPEED_SETTING_KEY = 'study.speed'
export const MEANING_LANGUAGE_SETTING_KEY = 'study.meaningLanguage'
export const DEFAULT_ROUND_SIZE = 5
export const MAX_ROUND_SIZE = 50
export const DEFAULT_STUDY_KOREAN_LEVEL = 'topik-i-core' as const
export const DEFAULT_ANNOTATION_CACHE_DAYS = 14
export const STUDY_PREFERENCES_SAMPLE_TEXT = '안녕하세요, 소나입니다.' as const

export type SpeechSpeed = 'slow' | 'normal'

export const DEFAULT_SPEECH_SPEED: SpeechSpeed = 'slow'
/** Slow speech has this part of the normal speed. */
export const SLOW_RATE = 0.75

export function isSpeechSpeed(value: unknown): value is SpeechSpeed {
  return value === 'slow' || value === 'normal'
}

/** After a sentence: true goes on to the next one, false stops, and "repeat" plays the same one again. */
export type KeepPlaying = boolean | 'repeat'

export interface ReadingPreferences {
  /** The sentences of a lesson stand in squares. Without them: normal lines. On at first. */
  squares: boolean
  keepPlaying: KeepPlaying
  /** Of all lessons, and of review. */
  speed: SpeechSpeed
}

export type StudyKoreanLevel = 'topik-i-core' | 'topik-ii-core'

export const STUDY_KOREAN_LEVEL_OPTIONS: Array<{
  id: StudyKoreanLevel
  label: string
}> = [
  {
    id: 'topik-i-core',
    label: 'TOPIK 1',
  },
  {
    id: 'topik-ii-core',
    label: 'TOPIK 2',
  },
]

export function isStudyKoreanLevel(value: unknown): value is StudyKoreanLevel {
  return value === 'topik-i-core' || value === 'topik-ii-core'
}

export function normalizeStudyKoreanLevelRecord(
  value: unknown,
): { level: StudyKoreanLevel; updatedAt: number } | null {
  if (!value || typeof value !== 'object') {
    return null
  }

  const record = value as { level?: unknown; updatedAt?: unknown }
  if (!isStudyKoreanLevel(record.level)) {
    return null
  }

  const updatedAt =
    typeof record.updatedAt === 'number' && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : Date.now()

  return {
    level: record.level,
    updatedAt,
  }
}
