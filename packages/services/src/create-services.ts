import type Database from "better-sqlite3";

import { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";

import { createContentActions } from "./content/content-actions.js";
import { AnnotationCacheService } from "./content/annotation-cache-service.js";
import { ArticleContentService } from "./content/article-content-service.js";
import { AudioCacheService } from "./content/audio-cache-service.js";
import { DailyReviewService } from "./content/daily-review-service.js";
import { GeneratedContentService } from "./content/generated-content-service.js";
import { KnownWordOnboardingService } from "./content/known-word-onboarding-service.js";
import { KnownWordService } from "./content/known-word-service.js";
import { ReadingProgressService } from "./content/reading-progress-service.js";
import { ReadingSessionService } from "./content/reading-session-service.js";
import { ReviewAudioService } from "./content/review-audio-service.js";
import { ReviewCardService } from "./content/review-card-service.js";
import { SrtImportService } from "./content/srt-import-service.js";
import { OpenAiSettingsService } from "./providers/openai-settings-service.js";
import { createOpenAiTtsProvider } from "./providers/openai-tts-provider.js";
import { OpenRouterContentGenerator } from "./providers/openrouter-content-generator.js";
import { OpenRouterReadingAnnotationProvider } from "./providers/openrouter-reading-annotation-provider.js";
import { OpenRouterSettingsService } from "./providers/openrouter-settings-service.js";

const OPENROUTER_CHAT_ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

export interface CreateServicesOptions {
  database: Database.Database;
  audioDirectory: string;
  appTitle: string;
}

/** Builds every service from one database and one audio folder. */
export function createServices({
  database,
  audioDirectory,
  appTitle,
}: CreateServicesOptions) {
  const settingsRepository = new SqliteSettingsRepository(database);
  const contentRepository = new SqliteContentLibraryRepository(database);
  const openRouterOptions = {
    fetch,
    getApiKey: () => settingsRepository.getOpenRouterApiKey(),
    endpoint: OPENROUTER_CHAT_ENDPOINT,
    appTitle,
  };
  const openAiTtsProvider = createOpenAiTtsProvider(() =>
    settingsRepository.getOpenAiApiKey(),
  );
  const audioCacheService = new AudioCacheService({
    repository: contentRepository,
    cacheDirectory: audioDirectory,
    provider: openAiTtsProvider,
    getReadingAudioMode: () => settingsRepository.getReadingAudioMode(),
    getReadingAudioVoice: () => settingsRepository.getReadingAudioVoice(),
  });
  const readingProgressService = new ReadingProgressService(contentRepository);
  const knownWordService = new KnownWordService({
    repository: contentRepository,
  });

  const articleContentService = new ArticleContentService();
  const srtImportService = new SrtImportService();
  const generatedContentService = new GeneratedContentService(
    new OpenRouterContentGenerator(openRouterOptions),
  );

  return {
    contentActions: createContentActions({
      contentRepository,
      articleContentService,
      generatedContentService,
      srtImportService,
    }),
    openAiSettingsService: new OpenAiSettingsService({
      fetch,
      getApiKey: () => settingsRepository.getOpenAiApiKey(),
      modelsEndpoint: "https://api.openai.com/v1/models",
      speechEndpoint: "https://api.openai.com/v1/audio/speech",
    }),
    settingsRepository,
    contentRepository,
    readingProgressService,
    audioCacheService,
    knownWordService,
    articleContentService,
    srtImportService,
    generatedContentService,
    openRouterSettingsService: new OpenRouterSettingsService({
      getApiKey: () => settingsRepository.getOpenRouterApiKey(),
    }),
    reviewAudioService: new ReviewAudioService({
      repository: contentRepository,
      settingsRepository,
      cacheDirectory: audioDirectory,
      provider: openAiTtsProvider,
    }),
    dailyReviewService: new DailyReviewService({
      repository: contentRepository,
      settingsRepository,
    }),
    knownWordOnboardingService: new KnownWordOnboardingService({
      repository: contentRepository,
      settingsRepository,
    }),
    readingSessionService: new ReadingSessionService({
      repository: contentRepository,
      readingProgressService,
      audioCacheService,
      annotationCacheService: new AnnotationCacheService({
        repository: contentRepository,
        provider: new OpenRouterReadingAnnotationProvider(openRouterOptions),
      }),
      reviewCardService: new ReviewCardService({
        repository: contentRepository,
      }),
      knownWordService,
    }),
  };
}

export type SonaServices = ReturnType<typeof createServices>;
