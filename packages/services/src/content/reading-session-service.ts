import {
  createLookupUnavailableResult,
  type AddToDeckInput,
  type AddToDeckResult,
  type ExposureLogInput,
  type ExposureLogResult,
  type GrammarExplanationInput,
  type ReadingSessionSnapshot,
  type SaveReadingProgressInput,
  type WordLookupInput,
  type WordLookupResult,
  type WordStudyStatusInput,
} from '@sona/domain/content'

import type { AskedLanguage } from '@sona/domain/content/meaning-language'
import type { WordAudioInput } from '@sona/domain/content/reading-audio'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import type { SqliteContentLibraryRepository } from '@sona/data/sqlite/content-library-repository'
import type { SqliteSettingsRepository } from '@sona/data/sqlite/settings-repository'
import { runReadingExposureFlush } from '@sona/data/sqlite/workloads/reading-exposure-flush'

import { AnnotationCacheService } from './annotation-cache-service.js'
import { AudioCacheService } from './audio-cache-service.js'
import { KnownWordService } from "./known-word-service.js";
import { ReadingProgressService } from './reading-progress-service.js'
import { ReviewCardService } from './review-card-service.js'

interface ReadingSessionServiceOptions {
  repository: SqliteContentLibraryRepository;
  settingsRepository: SqliteSettingsRepository;
  readingProgressService: ReadingProgressService;
  audioCacheService: AudioCacheService;
  annotationCacheService: AnnotationCacheService;
  reviewCardService: ReviewCardService;
  knownWordService: KnownWordService;
}

export class ReadingSessionService {
  constructor(private readonly options: ReadingSessionServiceOptions) {}

  getReadingSession(contentItemId: string, language?: AskedLanguage): ReadingSessionSnapshot {
    const session = this.options.repository.getReadingSession(
      contentItemId,
      this.options.settingsRepository.findLanguage(language),
    );
    if (!session) {
      throw new Error(
        `Reading session content was not found for ${contentItemId}.`,
      );
    }

    return { ...session, ...this.options.settingsRepository.getReadingPreferences() };
  }

  async lookupWord(input: WordLookupInput): Promise<WordLookupResult> {
    return this.options.annotationCacheService.lookupWord(input, {
      canonicalCandidate: this.resolveCanonicalCandidate(input),
    });
  }

  async explainGrammar(
    input: GrammarExplanationInput,
  ): Promise<WordLookupResult> {
    return this.options.annotationCacheService.explainGrammar(input, {
      canonicalCandidate:
        input.canonicalForm ?? this.resolveCanonicalCandidate(input),
    });
  }

  addToDeck(input: AddToDeckInput): AddToDeckResult {
    return this.options.reviewCardService.addToDeck(input);
  }

  getWordStudyStatus(input: WordStudyStatusInput) {
    return this.options.knownWordService.getWordStudyStatus(input);
  }

  saveReadingProgress(input: SaveReadingProgressInput): void {
    this.options.readingProgressService.saveProgress(input);
  }

  flushExposureLog(input: ExposureLogInput): ExposureLogResult {
    return {
      written: runReadingExposureFlush(this.options.repository, input.entries),
    };
  }

  ensureBlockAudio(blockId: string, speed: SpeechSpeed) {
    return this.options.audioCacheService.ensureBlockAudio(blockId, speed);
  }

  ensureWordAudio(input: WordAudioInput) {
    return this.options.audioCacheService.ensureWordAudio(input);
  }

  private resolveCanonicalCandidate(
    input: Pick<WordLookupInput, "blockId" | "tokenIndex">,
  ): string | null {
    const block = this.options.repository.getReadingBlock(input.blockId);
    const token = block?.tokens[input.tokenIndex];
    return token?.normalized?.trim() || null;
  }
}