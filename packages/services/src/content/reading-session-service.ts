import {
  normalizeReviewToken,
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
import type { WordType } from '@sona/domain/content/word-type'
import type { WordAudioInput } from '@sona/domain/content/reading-audio'
import type { SpeechSpeed } from '@sona/domain/settings/study-preferences'
import { hashSentenceContext } from '@sona/data/sentence-hash'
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
    const result = await this.options.annotationCacheService.lookupWord(input, {
      canonicalCandidate: this.resolveCanonicalCandidate(input),
    });
    this.putOnCard(input, result.wordType);
    return result;
  }

  async ensureWordType(input: WordLookupInput): Promise<WordType | null> {
    const wordType = await this.options.annotationCacheService.ensureWordType(input, {
      canonicalCandidate: this.resolveCanonicalCandidate(input),
    });
    this.putOnCard(input, wordType);
    return wordType ?? null;
  }

  async explainGrammar(
    input: GrammarExplanationInput,
  ): Promise<WordLookupResult> {
    const result = await this.options.annotationCacheService.explainGrammar(input, {
      canonicalCandidate:
        input.canonicalForm ?? this.resolveCanonicalCandidate(input),
    });
    this.putOnCard(input, result.wordType);
    return result;
  }

  addToDeck(input: AddToDeckInput): AddToDeckResult {
    const result = this.options.reviewCardService.addToDeck(input);
    if (result.reviewCardId) {
      // The learner can have tapped the word in both languages.
      for (const language of ["en", "id"] as const) {
        const word = { ...input, language };
        this.putOnCard(word, this.options.annotationCacheService.findWordType(word, input.canonicalForm));
      }
    }
    return result;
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

  /** The kind and the basic form go on the card by themselves, so a page from before does not have to know them. */
  private putOnCard(
    { language = "en", sentenceContext, token }: Pick<WordLookupInput, "language" | "sentenceContext" | "token">,
    wordType: WordType | null | undefined,
  ): void {
    if (wordType === undefined) {
      return;
    }
    const { cardWordTypes } = this.options.repository;
    const word = { surface: normalizeReviewToken(token), sentenceContextHash: hashSentenceContext(sentenceContext) };
    if (wordType) {
      cardWordTypes.fill(word, wordType, language, Date.now());
    } else {
      cardWordTypes.markUnclear(word, Date.now());
    }
  }

  private resolveCanonicalCandidate(
    input: Pick<WordLookupInput, "blockId" | "tokenIndex">,
  ): string | null {
    const block = this.options.repository.getReadingBlock(input.blockId);
    const token = block?.tokens[input.tokenIndex];
    return token?.normalized?.trim() || null;
  }
}