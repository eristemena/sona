import type { EnsureReviewSentenceAudioInput, ReviewSentenceAudioAsset } from '@sona/domain/content/review-card'

import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import { SpeechError } from '../providers/speech-error.js'
import type { SpeechClipService } from './speech-clip-service.js'

interface ReviewAudioServiceOptions {
  repository: SqliteContentLibraryRepository
  clips: SpeechClipService
  getSpeed: () => SpeechSpeed
}

export class ReviewAudioService {
  constructor(private readonly options: ReviewAudioServiceOptions) {}

  getCacheDirectory(): string {
    return this.options.clips.audioDirectory
  }

  async ensureSentenceAudio({ reviewCardId }: EnsureReviewSentenceAudioInput): Promise<ReviewSentenceAudioAsset> {
    const { repository, clips, getSpeed } = this.options
    const card = repository.getReviewCard(reviewCardId)
    if (!card) {
      return createUnavailableAsset(reviewCardId, 'This card is not there any more.')
    }

    const sentence = card.sentenceContext?.trim()
    if (!sentence) {
      return createUnavailableAsset(card.id, 'There is no audio for this sentence.')
    }

    try {
      const clip = await clips.ensureSentence(sentence, getSpeed())
      return {
        reviewCardId: card.id,
        state: 'ready',
        audioFilePath: clip.audioFile,
        modelId: clip.modelId,
        voice: clip.voice,
        ...('playbackRate' in clip && clip.playbackRate ? { playbackRate: clip.playbackRate } : {}),
        fromCache: 'fromCache' in clip ? clip.fromCache : true,
      }
    } catch (error) {
      if (error instanceof SpeechError) {
        return createUnavailableAsset(card.id, error.message)
      }
      throw error
    }
  }
}

function createUnavailableAsset(reviewCardId: string, failureMessage: string): ReviewSentenceAudioAsset {
  return {
    reviewCardId,
    state: 'unavailable',
    audioFilePath: null,
    modelId: '',
    voice: '',
    failureMessage,
    fromCache: false,
  }
}
