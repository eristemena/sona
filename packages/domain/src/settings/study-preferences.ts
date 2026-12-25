export const STUDY_KOREAN_LEVEL_SETTING_KEY = 'study.koreanLevel'
export const STUDY_MAX_LLM_CALLS_SETTING_KEY = 'study.maxLlmCallsPerSession'
export const STUDY_ANNOTATION_CACHE_DAYS_SETTING_KEY = 'study.annotationCacheDays'
export const DEFAULT_DAILY_STUDY_GOAL = 20
export const DEFAULT_STUDY_KOREAN_LEVEL = 'topik-i-core' as const
export const DEFAULT_MAX_LLM_CALLS_PER_SESSION = 12
export const DEFAULT_ANNOTATION_CACHE_DAYS = 14
export const STUDY_PREFERENCES_SAMPLE_TEXT = '안녕하세요, 소나입니다.' as const

export type StudyKoreanLevel = 'topik-i-core' | 'topik-ii-core'

export const STUDY_KOREAN_LEVEL_OPTIONS: Array<{
  id: StudyKoreanLevel
  label: string
}> = [
  {
    id: 'topik-i-core',
    label: 'TOPIK I',
  },
  {
    id: 'topik-ii-core',
    label: 'TOPIK II',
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
