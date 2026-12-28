import type { ReadingAudioAsset, ReadingBlock } from '@sona/domain/content'
import type { WordAudioInput } from '@sona/domain/content/reading-audio'
import { timeWords } from '@sona/domain/content/speech-words'

import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import { SpeechError } from '../providers/speech-error.js'
import type { SpeechClip, SpeechClipService } from './speech-clip-service.js'

export const SENTENCE_GONE = 'This sentence is not in the lesson any more.'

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
      return createUnavailableAsset(blockId, SENTENCE_GONE)
    }

    return orReason(blockId, async () => {
      const clip = await this.options.clips.ensureSentence(block.korean, speed, block.id)
      return 'words' in clip
        ? toAudioAsset(block, clip)
        : {
            blockId,
            state: 'ready',
            audioFilePath: clip.audioFile,
            durationMs: clip.durationMs,
            modelId: clip.modelId,
            voice: clip.voice,
            timings: clip.timings,
            fromCache: true,
          }
    })
  }

  /** One word of a sentence, spoken alone. It is always slow, and in the voice that speaks one word best. */
  async ensureWordAudio({ blockId, tokenIndex }: WordAudioInput): Promise<ReadingAudioAsset> {
    const word = this.options.repository.getReadingBlock(blockId)?.tokens.find(({ index }) => index === tokenIndex)
    if (!word) {
      return createUnavailableAsset(blockId, 'This word is not in the lesson any more.')
    }

    return orReason(blockId, async () => {
      const clip = await this.options.clips.ensureWord(word.surface)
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
}

/** The clip with the times of the words of this line. */
export function toAudioAsset(
  { id, korean, tokens }: Pick<ReadingBlock, 'id' | 'korean' | 'tokens'>,
  clip: SpeechClip,
): ReadingAudioAsset {
  return {
    blockId: id,
    state: 'ready',
    audioFilePath: clip.audioFile,
    durationMs: clip.durationMs,
    modelId: clip.modelId,
    voice: clip.voice,
    timings: timeWords(korean, tokens, clip.words).timings,
    ...(clip.playbackRate ? { playbackRate: clip.playbackRate } : {}),
    fromCache: clip.fromCache,
  }
}

/** Without a clip, the page gets the reason. */
export async function orReason(blockId: string, make: () => Promise<ReadingAudioAsset>): Promise<ReadingAudioAsset> {
  try {
    return await make()
  } catch (error) {
    if (error instanceof SpeechError) {
      return createUnavailableAsset(blockId, error.message)
    }
    throw error
  }
}

export function createUnavailableAsset(blockId: string, failureMessage: string): ReadingAudioAsset {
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
