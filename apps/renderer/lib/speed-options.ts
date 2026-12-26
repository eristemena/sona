import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'

export const SPEED_OPTIONS: Array<{ value: SpeechSpeed; label: string }> = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
]
