import type { ReadingAudioAsset, ReadingBlock } from '@sona/domain/content'
import type { WordAudioInput } from '@sona/domain/content/reading-audio'
import { timeWords } from '@sona/domain/content/speech-words'

import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import { SpeechError } from '../providers/speech-error.js'
import type { SpeechClipService } from './speech-clip-service.js'

interface AudioCacheServiceOptions {
  repository: SqliteContentLibraryRepository
  clips: SpeechClipService
}

export class AudioCacheService {
  constructor(private readonly options: AudioCacheServiceOptions) {}

  getCacheDirectory(): string {
    return this.options.clips.audioDirectory
  }

  async ensureBlockAudio(blockId: string, speed: SpeechSpeed): Promise<ReadingAudioAsset> {
    const block = this.options.repository.getReadingBlock(blockId)
    if (!block) {
      return createUnavailableAsset(blockId, 'This sentence is not in the lesson any more.')
    }

    const saved = this.findSaved(block, speed)
    if (saved) {
      return saved
    }

    return this.orReason(blockId, async () => this.toAsset(block, await this.options.clips.ensure(block.korean, speed)))
  }

  /** One word of a sentence, spoken alone. It is always slow: the learner wants to hear each sound. */
  async ensureWordAudio({ blockId, tokenIndex }: WordAudioInput): Promise<ReadingAudioAsset> {
    const word = this.options.repository.getReadingBlock(blockId)?.tokens.find(({ index }) => index === tokenIndex)
    if (!word) {
      return createUnavailableAsset(blockId, 'This word is not in the lesson any more.')
    }

    return this.orReason(blockId, async () => {
      const clip = await this.options.clips.ensure(word.surface, 'slow')
      return {
        blockId,
        state: 'ready',
        audioFilePath: clip.audioFile,
        durationMs: clip.durationMs,
        modelId: clip.modelId,
        voice: clip.voice,
        timings: [],
        fromCache: clip.fromCache,
      }
    })
  }

  private async orReason(blockId: string, make: () => Promise<ReadingAudioAsset>): Promise<ReadingAudioAsset> {
    try {
      return await make()
    } catch (error) {
      if (error instanceof SpeechError) {
        return createUnavailableAsset(blockId, error.message)
      }
      throw error
    }
  }

  private findSaved(block: ReadingBlock, speed: SpeechSpeed): ReadingAudioAsset | null {
    const { clips } = this.options
    const clip = clips.findSaved(block.korean, speed)
    if (clip) {
      return this.toAsset(block, clip)
    }

    const old = clips.findOld(block.korean, block.id)
    return old
      ? {
          blockId: block.id,
          state: 'ready',
          audioFilePath: old.audioFile,
          durationMs: old.durationMs,
          modelId: old.modelId,
          voice: old.voice,
          timings: old.timings,
          fromCache: true,
        }
      : null
  }

  private toAsset(block: ReadingBlock, clip: Awaited<ReturnType<SpeechClipService['ensure']>>): ReadingAudioAsset {
    return {
      blockId: block.id,
      state: 'ready',
      audioFilePath: clip.audioFile,
      durationMs: clip.durationMs,
      modelId: clip.modelId,
      voice: clip.voice,
      timings: timeWords(block.korean, block.tokens, clip.words).timings,
      ...(clip.playbackRate ? { playbackRate: clip.playbackRate } : {}),
      fromCache: clip.fromCache,
    }
  }
}

function createUnavailableAsset(blockId: string, failureMessage: string): ReadingAudioAsset {
  return {
    blockId,
    state: 'unavailable',
    audioFilePath: null,
    durationMs: null,
    modelId: '',
    voice: '',
    timings: [],
    failureMessage,
    fromCache: false,
  }
}
