import type { KeepPlaying } from '@sona/domain/settings/study-preferences'

/** What the voice does at the end of a line, in the order of the button in the audio bar. */
export const AFTER_LINE_OPTIONS: Array<{ value: KeepPlaying; label: string; text: string }> = [
  { value: true, label: 'Go on', text: 'Go on to the next line' },
  { value: false, label: 'Stop', text: 'Stop after this line' },
  { value: 'repeat', label: 'Repeat', text: 'Repeat this line' },
]
