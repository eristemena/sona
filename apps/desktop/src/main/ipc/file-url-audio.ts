import { pathToFileURL } from 'node:url'

import { resolveAudioFile, toPlayableAudio } from '@sona/services/content/audio-file'

export function toFileUrlAudio<T extends { audioFilePath: string | null }>(
  asset: T,
  audioDirectory: string,
) {
  return toPlayableAudio(asset, (stored) =>
    pathToFileURL(resolveAudioFile(audioDirectory, stored)).href,
  )
}
