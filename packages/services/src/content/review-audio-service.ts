import type { EnsureReviewSentenceAudioInput, ReviewSentenceAudioAsset } from '@sona/domain/content/review-card'

import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import { SpeechError } from '../providers/speech-error.js'
import type { SpeechClipService } from './speech-clip-service.js'

interface ReviewAudioServiceOptions {
  repository: SqliteContentLibraryRepository
  clips: SpeechClipService
}

export class ReviewAudioService {
  constructor(private readonly options: ReviewAudioServiceOptions) {}

  getCacheDirectory(): string {
    return this.options.clips.audioDirectory
  }

  async ensureSentenceAudio({ reviewCardId }: EnsureReviewSentenceAudioInput): Promise<ReviewSentenceAudioAsset> {
    const { repository, clips } = this.options
    const card = repository.getReviewCard(reviewCardId)
    if (!card) {
      return createUnavailableAsset(reviewCardId, 'This review card is no longer available.')
    }

    const sentence = card.sentenceContext?.trim()
    if (!sentence) {
      return createUnavailableAsset(card.id, 'Source sentence audio is unavailable for this review card.')
    }

    try {
      const old = clips.find(sentence) ? null : clips.findOld(sentence)
      const clip = old ? { ...old, fromCache: true } : await clips.ensure(sentence)
      return {
        reviewCardId: card.id,
        state: 'ready',
        audioFilePath: clip.audioFile,
        modelId: clip.modelId,
        voice: clip.voice,
        fromCache: clip.fromCache,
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
