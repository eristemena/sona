import type { NavigationDestinationId, ShellBootstrapState } from './shell-bootstrap.js'
import type { BuildClipInput, BuildRound, BuildRoundInput } from '../content/build-line.js'
import type { HomeDashboardSnapshot } from '../content/home-dashboard.js'
import type { ReadingPreferences, SpeechSpeed } from '../settings/study-preferences.js'
import type { ResolvedTheme, ThemePreferenceMode } from '../settings/theme-preference.js'
import type {
  CardLessonState,
  CardWordChoice,
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  DeleteContentResult,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  LibraryLesson,
  SaveContentSuccess,
  SaveContentResult,
  StartCardLessonInput,
  UpdateContentInput,
  UpdateContentResult,
} from "./content-library.js";
import type {
  AddToDeckInput,
  AddToDeckResult,
  ExposureLogInput,
  ExposureLogResult,
  GrammarExplanationInput,
  ReadingAudioAsset,
  ReadingSessionSnapshot,
  SaveReadingProgressInput,
  LineEnglish,
  WordAudioInput,
  WordLookupInput,
  WordLookupResult,
} from "./content-reading.js";
import type {
  ClearKnownWordInput,
  ClearKnownWordResult,
  CompleteKnownWordOnboardingInput,
  CompleteKnownWordOnboardingResult,
  EnsureReviewSentenceAudioInput,
  KnownWordOnboardingStatus,
  MarkKnownWordInput,
  MarkKnownWordResult,
  ReviewQueueSnapshot,
  SubmitReviewRatingInput,
  SubmitReviewRatingResult,
  ReviewSentenceAudioAsset,
  UpdateReviewCardDetailsInput,
  UpdateReviewCardDetailsResult,
  WordStudyStatus,
  WordStudyStatusInput,
} from "./content-review.js";

export type { NavigationDestinationId, ReadingPreferences, ResolvedTheme, SpeechSpeed, ThemePreferenceMode }

export interface ThemeUpdateResult {
  themePreference: ThemePreferenceMode
  resolvedTheme: ResolvedTheme
}

export interface ProviderKeyStatus {
  configured: boolean
  lastValidatedAt: number | null
  lastValidationState: 'idle' | 'success' | 'failed'
}

export interface ValidateTextKeyResult {
  ok: boolean
  checkedAt: number
  message: string
}

export interface ValidateVoiceKeyResult {
  ok: boolean;
  checkedAt: number;
  message: string;
}

export interface StudyPreferencesSnapshot extends ReadingPreferences {
  voiceKeyStatus: ProviderKeyStatus;
  textKeyStatus: ProviderKeyStatus;
  /** The one voice of all audio. */
  voiceName: string;
  /** The cards of one round. */
  roundSize: number;
  koreanLevel: string;
  annotationCacheDays: number;
}

export interface SaveStudyPreferencesInput {
  /** The cards of one round. */
  roundSize: number;
  koreanLevel: string;
  annotationCacheDays: number;
}

export interface SaveStudyPreferencesResult {
  voiceKeyStatus: ProviderKeyStatus;
  textKeyStatus: ProviderKeyStatus;
  /** The cards of one round. */
  roundSize: number;
  koreanLevel: string;
  annotationCacheDays: number;
}

export interface PreviewVoiceResult {
  ok: boolean;
  message: string;
  audioDataUrl: string | null;
}

export interface ClearAnnotationCacheResult {
  removedEntries: number;
}

export interface WindowSona {
  shell: {
    getBootstrapState(): Promise<ShellBootstrapState>;
    getHomeDashboard(): Promise<HomeDashboardSnapshot>;
  };
  settings: {
    getThemePreference(): Promise<ThemePreferenceMode>;
    setThemePreference(mode: ThemePreferenceMode): Promise<ThemeUpdateResult>;
    validateVoiceKey(): Promise<ValidateVoiceKeyResult>;
    getStudyPreferences(): Promise<StudyPreferencesSnapshot>;
    saveStudyPreferences(
      input: SaveStudyPreferencesInput,
    ): Promise<SaveStudyPreferencesResult>;
    /** Saves only what is given. */
    saveReadingPreferences(input: Partial<ReadingPreferences>): Promise<ReadingPreferences>;
    validateTextKey(): Promise<ValidateTextKeyResult>;
    /** At the saved speed. */
    previewVoice(): Promise<PreviewVoiceResult>;
    /** The saved word answers, and the English of the lines. */
    clearAnnotationCache(): Promise<ClearAnnotationCacheResult>;
    subscribeThemeChanges(
      listener: (update: ThemeUpdateResult) => void,
    ): () => void;
  };
  content: {
    listLibraryItems(): Promise<LibraryLesson[]>;
    getContentBlocks(
      contentItemId: string,
    ): Promise<SaveContentSuccess["blocks"]>;
    importSrt(input: ImportSrtInput): Promise<SaveContentResult>;
    createArticleFromPaste(
      input: CreateArticleFromPasteInput,
    ): Promise<SaveContentResult>;
    createArticleFromUrl(
      input: CreateArticleFromUrlInput,
    ): Promise<SaveContentResult>;
    generatePracticeSentences(
      input: GeneratePracticeSentencesInput,
    ): Promise<SaveContentResult>;
    /** The words that a lesson from cards would have now. */
    getCardWords(): Promise<CardWordChoice>;
    /** Answers at once. The lesson is made after that. */
    startCardLesson(input: StartCardLessonInput): Promise<CardLessonState>;
    getCardLesson(): Promise<CardLessonState>;
    /** The learner read why it failed. */
    closeCardLesson(): Promise<CardLessonState>;
    deleteContent(contentItemId: string): Promise<DeleteContentResult>;
    updateContent(input: UpdateContentInput): Promise<UpdateContentResult>;
  };
  reading: {
    getReadingSession(contentItemId: string): Promise<ReadingSessionSnapshot>;
    ensureBlockAudio(blockId: string, speed: SpeechSpeed): Promise<ReadingAudioAsset>;
    /** Only this word, always slow. */
    ensureWordAudio(input: WordAudioInput): Promise<ReadingAudioAsset>;
    /** The English of the lesson of this line. The first time, Claude writes it. */
    ensureLineEnglish(blockId: string): Promise<LineEnglish[]>;
    lookupWord(input: WordLookupInput): Promise<WordLookupResult>;
    explainGrammar(input: GrammarExplanationInput): Promise<WordLookupResult>;
    addToDeck(input: AddToDeckInput): Promise<AddToDeckResult>;
    getWordStudyStatus(input: WordStudyStatusInput): Promise<WordStudyStatus>;
    saveReadingProgress(input: SaveReadingProgressInput): Promise<void>;
    flushExposureLog(input: ExposureLogInput): Promise<ExposureLogResult>;
  };
  review: {
    getQueue(limit?: number): Promise<ReviewQueueSnapshot>;
    ensureSentenceAudio(
      input: EnsureReviewSentenceAudioInput,
    ): Promise<ReviewSentenceAudioAsset>;
    submitRating(
      input: SubmitReviewRatingInput,
    ): Promise<SubmitReviewRatingResult>;
    updateCardDetails(
      input: UpdateReviewCardDetailsInput,
    ): Promise<UpdateReviewCardDetailsResult>;
    getKnownWordOnboardingStatus(): Promise<KnownWordOnboardingStatus>;
    completeKnownWordOnboarding(
      input: CompleteKnownWordOnboardingInput,
    ): Promise<CompleteKnownWordOnboardingResult>;
    markKnownWord(input: MarkKnownWordInput): Promise<MarkKnownWordResult>;
    clearKnownWord(input: ClearKnownWordInput): Promise<ClearKnownWordResult>;
  };
  listen: {
    /** Up to five lines that the voice already said. It saves nothing. */
    getRound(input: BuildRoundInput): Promise<BuildRound>;
    /** The clip of the text on the page, never of a text that was edited in the meantime. */
    ensureClip(input: BuildClipInput): Promise<ReadingAudioAsset>;
  };
  account: {
    logOut(): Promise<void>;
  };
}

declare global {
  interface Window {
    sona: WindowSona
  }
}