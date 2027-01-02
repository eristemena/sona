import type Database from "better-sqlite3";

import { TEXT_MODEL } from "@sona/domain/content";
import { SqliteBuildLineRepository } from "@sona/data/sqlite/build-line-repository";
import { SqliteCardLessonRepository } from "@sona/data/sqlite/card-lesson-repository";
import { SqliteContentLibraryRepository } from "@sona/data/sqlite/content-library-repository";
import { SqliteExerciseRoundRepository } from "@sona/data/sqlite/exercise-round-repository";
import { SqliteListenRoundRepository } from "@sona/data/sqlite/listen-round-repository";
import { SqliteLessonLinesRepository } from "@sona/data/sqlite/lesson-lines-repository";
import { SqliteLineBreakdownRepository } from "@sona/data/sqlite/line-breakdown-repository";
import { SqliteLineExerciseRepository } from "@sona/data/sqlite/line-exercise-repository";
import { SqliteLineTextRepository } from "@sona/data/sqlite/line-text-repository";
import { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import { SqliteSpeechClipRepository } from "@sona/data/sqlite/speech-clip-repository";

import { createContentActions } from "./content/content-actions.js";
import { AnnotationCacheService } from "./content/annotation-cache-service.js";
import { ArticleContentService } from "./content/article-content-service.js";
import { AudioCacheService } from "./content/audio-cache-service.js";
import { BuildLineService } from "./content/build-line-service.js";
import { CardLessonService } from "./content/card-lesson-service.js";
import { CardKindService } from "./content/card-kind-service.js";
import { CardTextService } from "./content/card-text-service.js";
import { DailyReviewService } from "./content/daily-review-service.js";
import { ExerciseService } from "./content/exercise-service.js";
import { GeneratedContentService } from "./content/generated-content-service.js";
import { KnownWordOnboardingService } from "./content/known-word-onboarding-service.js";
import { KnownWordService } from "./content/known-word-service.js";
import { LineBreakdownService } from "./content/line-breakdown-service.js";
import { LineTextService } from "./content/line-text-service.js";
import { ReadingProgressService } from "./content/reading-progress-service.js";
import { ReadingSessionService } from "./content/reading-session-service.js";
import { ReviewAudioService } from "./content/review-audio-service.js";
import { ReviewCardService } from "./content/review-card-service.js";
import { SpeechClipService } from "./content/speech-clip-service.js";
import { SrtImportService } from "./content/srt-import-service.js";
import type { CountPaidCall } from "./limits/paid-limit.js";
import { SpeechPace } from "./limits/speech-pace.js";
import { AzureSpeechProvider, type AzureSpeechOptions } from "./providers/azure-speech.js";
import { Claude, type ClaudeOptions } from "./providers/claude.js";
import { ClaudeText } from "./providers/claude-text.js";
import { TextSettingsService } from "./providers/text-settings-service.js";
import { VoiceSettingsService } from "./providers/voice-settings-service.js";

export interface CreateServicesOptions {
  database: Database.Database;
  audioDirectory: string;
  /** Without a text key only the saved explanations show. */
  getTextKey?: () => string | null;
  /** Without a voice key only the saved clips play. */
  getVoiceKey?: () => string | null;
  voiceRegion?: string | undefined;
  /** Only for tests: pretends to be the voice service. */
  speech?: Pick<AzureSpeechOptions, "fetch" | "speak">;
  /** Only for tests: pretends to be Claude. */
  claude?: Pick<ClaudeOptions, "fetch" | "limitMs">;
  /** Called just before each request that costs money. */
  countPaidCall?: CountPaidCall;
}

/** Builds every service from one database and one audio folder. */
export function createServices({
  database,
  audioDirectory,
  countPaidCall,
  getTextKey = () => null,
  getVoiceKey = () => null,
  voiceRegion,
  speech,
  claude: claudeOptions,
}: CreateServicesOptions) {
  const settingsRepository = new SqliteSettingsRepository(database);
  const contentRepository = new SqliteContentLibraryRepository(database);
  const claude = new Claude({ getKey: getTextKey, countPaidCall, ...claudeOptions });
  const text = new ClaudeText(claude, TEXT_MODEL);
  const speechRepository = new SqliteSpeechClipRepository(database);
  const speechProvider = new AzureSpeechProvider({
    getKey: getVoiceKey,
    region: voiceRegion,
    pace: new SpeechPace({
      takeRequest: (...input) => speechRepository.takeRequest(...input),
    }),
    ...speech,
  });
  const clips = new SpeechClipService({
    repository: speechRepository,
    audioDirectory,
    provider: speechProvider,
    countPaidCall,
  });
  const getSpeed = () => settingsRepository.getSpeechSpeed();
  const audioCacheService = new AudioCacheService({
    repository: contentRepository,
    clips,
  });
  const buildLineService = new BuildLineService({
    repository: new SqliteBuildLineRepository(database),
    rounds: new SqliteListenRoundRepository(database),
    contentRepository,
    clips,
    getSpeed,
    findLanguage: (asked) => settingsRepository.findLanguage(asked),
  });
  const readingProgressService = new ReadingProgressService(contentRepository);
  const knownWordService = new KnownWordService({
    repository: contentRepository,
  });

  const articleContentService = new ArticleContentService();
  const srtImportService = new SrtImportService();
  const lineTextService = new LineTextService({
    repository: new SqliteLineTextRepository(database),
    text,
  });
  const breakdownRepository = new SqliteLineBreakdownRepository(database);
  const exerciseService = new ExerciseService({
    repository: new SqliteLineExerciseRepository(database),
    rounds: new SqliteExerciseRoundRepository(database),
    breakdowns: breakdownRepository,
    text,
    findClip: (line, speed) => buildLineService.findClip(line, speed),
    getSpeed,
    findLanguage: (asked) => settingsRepository.findLanguage(asked),
  });
  const generatedContentService = new GeneratedContentService(text);

  return {
    contentActions: createContentActions({
      contentRepository,
      articleContentService,
      generatedContentService,
      srtImportService,
    }),
    voiceSettingsService: new VoiceSettingsService({ provider: speechProvider, clips, getSpeed }),
    settingsRepository,
    contentRepository,
    lessonLinesRepository: new SqliteLessonLinesRepository(database),
    readingProgressService,
    audioCacheService,
    buildLineService,
    knownWordService,
    articleContentService,
    srtImportService,
    generatedContentService,
    cardLessonService: new CardLessonService({
      repository: new SqliteCardLessonRepository(database, contentRepository),
      contentRepository,
      settingsRepository,
      drafts: generatedContentService,
      text,
    }),
    cardTextService: new CardTextService({
      cardTexts: contentRepository.cardTexts,
      settingsRepository,
      text,
    }),
    cardKindService: new CardKindService({
      cardWordTypes: contentRepository.cardWordTypes,
      settingsRepository,
      text,
    }),
    exerciseService,
    lineTextService,
    lineBreakdownService: new LineBreakdownService({
      repository: breakdownRepository,
      lineTexts: lineTextService,
      text,
    }),
    textSettingsService: new TextSettingsService(claude, TEXT_MODEL),
    reviewAudioService: new ReviewAudioService({
      repository: contentRepository,
      clips,
      getSpeed,
    }),
    dailyReviewService: new DailyReviewService({
      repository: contentRepository,
      settingsRepository,
      hasLinesToBuild: () => buildLineService.hasLines(),
      hasMeaningsToBuild: (asked) => exerciseService.hasLines(asked),
      findWaitingRound: (asked) => exerciseService.findWaitingRound(asked),
      findWaitingListenRound: () => buildLineService.findWaitingRound(),
    }),
    knownWordOnboardingService: new KnownWordOnboardingService({
      repository: contentRepository,
      settingsRepository,
    }),
    readingSessionService: new ReadingSessionService({
      repository: contentRepository,
      settingsRepository,
      readingProgressService,
      audioCacheService,
      annotationCacheService: new AnnotationCacheService({
        repository: contentRepository,
        provider: text,
      }),
      reviewCardService: new ReviewCardService({
        repository: contentRepository,
      }),
      knownWordService,
    }),
  };
}

export type SonaServices = ReturnType<typeof createServices>;
