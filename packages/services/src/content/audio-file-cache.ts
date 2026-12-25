import { createHash } from 'node:crypto'
import { existsSync, statSync } from 'node:fs'

import { normalizeSpeechText } from '@sona/domain/content/speech-words'

/** The two ways of speaking that the voice from before had. Only to find its clips. */
const OLD_MODES = ['learner-slow', 'standard']

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex')

export function hashOldText(text: string): string[] {
  return OLD_MODES.map((mode) => sha256(`v1:${mode}:${normalizeSpeechText(text)}`))
}

export function buildOldAudioFileName(text: string, modelId: string, voice: string): string[] {
  return OLD_MODES.map((mode) => `${sha256(`v1:${modelId}:${mode}:${voice}:${normalizeSpeechText(text)}`)}.mp3`)
}

export function hasCachedAudioFile(filePath: string): boolean {
  if (!existsSync(filePath)) {
    return false
  }

  try {
    return statSync(filePath).size > 0
  } catch {
    return false
  }
}
