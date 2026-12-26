import { ipcMain } from 'electron'

import { toFileUrlAudio } from './file-url-audio.js'

import { READING_CHANNELS, type WordAudioInput } from '@sona/domain/contracts/content-reading'

import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import { AudioCacheService } from '@sona/services/content/audio-cache-service'
import { LineEnglishService } from '@sona/services/content/line-english-service'
import { ReadingProgressService } from '@sona/services/content/reading-progress-service'
import { ReadingSessionService } from '@sona/services/content/reading-session-service'

interface ReadingElectronRuntime {
  ipcMain: {
    handle: (channel: string, listener: (...args: any[]) => unknown) => void
  }
}

interface RegisterReadingHandlersOptions {
  readingSessionService: ReadingSessionService
  readingProgressService: ReadingProgressService
  audioCacheService: AudioCacheService
  lineEnglishService: Pick<LineEnglishService, 'ensure'>
}

export function registerReadingHandlers(
  options: RegisterReadingHandlersOptions,
  runtime: ReadingElectronRuntime = { ipcMain },
) {
  runtime.ipcMain.handle(READING_CHANNELS.getReadingSession, (_event, contentItemId: string) => {
    return options.readingSessionService.getReadingSession(contentItemId)
  })

  runtime.ipcMain.handle(READING_CHANNELS.ensureBlockAudio, (_event, blockId: string, speed: SpeechSpeed) => {
    return options.readingSessionService
      .ensureBlockAudio(blockId, speed)
      .then((asset) => toFileUrlAudio(asset, options.audioCacheService.getCacheDirectory()))
  })

  runtime.ipcMain.handle(READING_CHANNELS.ensureWordAudio, (_event, input: WordAudioInput) => {
    return options.readingSessionService
      .ensureWordAudio(input)
      .then((asset) => toFileUrlAudio(asset, options.audioCacheService.getCacheDirectory()))
  })

  runtime.ipcMain.handle(READING_CHANNELS.ensureLineEnglish, (_event, blockId: string) => {
    return options.lineEnglishService.ensure(blockId)
  })

  runtime.ipcMain.handle(READING_CHANNELS.lookupWord, (_event, input) => {
    return options.readingSessionService.lookupWord(input as never)
  })

  runtime.ipcMain.handle(READING_CHANNELS.explainGrammar, (_event, input) => {
    return options.readingSessionService.explainGrammar(input as never)
  })

  runtime.ipcMain.handle(READING_CHANNELS.addToDeck, (_event, input) => {
    return options.readingSessionService.addToDeck(input as never)
  })

  runtime.ipcMain.handle(READING_CHANNELS.saveReadingProgress, (_event, input) => {
    options.readingSessionService.saveReadingProgress(input as never)
  })

  runtime.ipcMain.handle(READING_CHANNELS.flushExposureLog, (_event, input) => {
    return options.readingSessionService.flushExposureLog(input as never)
  })
}