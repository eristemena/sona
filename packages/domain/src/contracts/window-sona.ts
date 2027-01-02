import type { NavigationDestinationId, ShellBootstrapState } from './shell-bootstrap.js'
import type {
  BuiltLine,
  CheckAnswer,
  ExerciseRound,
  ExerciseRoundInput,
  ExerciseStep,
  ExerciseStepResult,
  LineToCheck,
  NextPiece,
} from "../content/exercise.js";
import type { BuildClipInput, BuildRound, BuildRoundInput, BuildStep } from '../content/build-line.js'
import type { BreakdownAnswer } from '../content/breakdown.js'
import type { CardKindsSnapshot } from '../content/card-kinds.js'
import type { CardTextsSnapshot } from '../content/card-texts.js'
import type { AskedLanguage, MeaningLanguage } from '../content/meaning-language.js'
import type { WordType } from '../content/word-type.js'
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
  LessonLines,
  LibraryLesson,
  SaveContentSuccess,
  SetSongInput,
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
  LineText,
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
  UndoReviewRatingInput,
  UndoReviewRatingResult,
  ReviewSentenceAudioAsset,
  RoundEnd,
  RoundEndResult,
  UpdateReviewCardDetailsInput,
  UpdateReviewCardDetailsResult,
  WordStudyStatus,
  WordStudyStatusInput,
} from "./content-review.js";

/** The page always says it. Only a page from before Indonesian does not. */
type InLanguage<Input> = Input & { language: MeaningLanguage };

export type { AskedLanguage, CardKindsSnapshot, CardTextsSnapshot, MeaningLanguage, NavigationDestinationId, ReadingPreferences, ResolvedTheme, SpeechSpeed, ThemePreferenceMode }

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
  meaningLanguage: MeaningLanguage;
}

export interface SaveStudyPreferencesInput {
  /** The cards of one round. */
  roundSize: number;
  koreanLevel: string;
}

export interface SaveStudyPreferencesResult {
  voiceKeyStatus: ProviderKeyStatus;
  textKeyStatus: ProviderKeyStatus;
  /** The cards of one round. */
  roundSize: number;
  koreanLevel: string;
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
    getHomeDashboard(language: AskedLanguage): Promise<HomeDashboardSnapshot>;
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
    /** Only the switch. It asks for no text and changes none. */
    setMeaningLanguage(language: MeaningLanguage): Promise<MeaningLanguage>;
    validateTextKey(): Promise<ValidateTextKeyResult>;
    /** At the saved speed. */
    previewVoice(): Promise<PreviewVoiceResult>;
    /** The saved word answers, the translations of the lines and their breakdowns, in both languages. */
    clearAnnotationCache(): Promise<ClearAnnotationCacheResult>;
    subscribeThemeChanges(
      listener: (update: ThemeUpdateResult) => void,
    ): () => void;
  };
  content: {
    listLibraryItems(): Promise<LibraryLesson[]>;
    listLines(language: AskedLanguage): Promise<LessonLines>;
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
    getCardWords(language: AskedLanguage): Promise<CardWordChoice>;
    /** Answers at once. The lesson is made after that. */
    startCardLesson(input: InLanguage<StartCardLessonInput>): Promise<CardLessonState>;
    getCardLesson(): Promise<CardLessonState>;
    /** The learner read why it failed. */
    closeCardLesson(): Promise<CardLessonState>;
    deleteContent(contentItemId: string): Promise<DeleteContentResult>;
    /** Into Songs, or out of it. Only this mark changes. */
    setSong(input: SetSongInput): Promise<void>;
    updateContent(input: UpdateContentInput): Promise<UpdateContentResult>;
  };
  reading: {
    getReadingSession(contentItemId: string, language: AskedLanguage): Promise<ReadingSessionSnapshot>;
    ensureBlockAudio(blockId: string, speed: SpeechSpeed): Promise<ReadingAudioAsset>;
    /** Only this word, always slow. */
    ensureWordAudio(input: WordAudioInput): Promise<ReadingAudioAsset>;
    /** The translations of the lesson of this line. The first time, Claude writes them. */
    ensureLineText(blockId: string, language: MeaningLanguage): Promise<LineText[]>;
    /** How one line is built. The first time, or with `again`, Claude writes it. */
    ensureBreakdown(blockId: string, language: MeaningLanguage, again: boolean): Promise<BreakdownAnswer>;
    lookupWord(input: InLanguage<WordLookupInput>): Promise<WordLookupResult>;
    /** Only the kind and the basic form, for an answer that has none yet. Null when it is not clear. */
    ensureWordType(input: InLanguage<WordLookupInput>): Promise<WordType | null>;
    explainGrammar(input: InLanguage<GrammarExplanationInput>): Promise<WordLookupResult>;
    addToDeck(input: InLanguage<AddToDeckInput>): Promise<AddToDeckResult>;
    getWordStudyStatus(input: WordStudyStatusInput): Promise<WordStudyStatus>;
    saveReadingProgress(input: SaveReadingProgressInput): Promise<void>;
    flushExposureLog(input: ExposureLogInput): Promise<ExposureLogResult>;
  };
  review: {
    getQueue(language: AskedLanguage, limit?: number): Promise<ReviewQueueSnapshot>;
    ensureSentenceAudio(
      input: EnsureReviewSentenceAudioInput,
    ): Promise<ReviewSentenceAudioAsset>;
    submitRating(
      input: SubmitReviewRatingInput,
    ): Promise<SubmitReviewRatingResult>;
    /** Only the last rating of a card. The same request again changes nothing. */
    undoRating(input: UndoReviewRatingInput): Promise<UndoReviewRatingResult>;
    /** For a round whose last card is gone, so no action can save its end. */
    endRound(input: RoundEnd): Promise<RoundEndResult>;
    updateCardDetails(
      input: InLanguage<UpdateReviewCardDetailsInput>,
    ): Promise<UpdateReviewCardDetailsResult>;
    /** How many cards miss a language, and what Claude writes now. */
    getCardTexts(): Promise<CardTextsSnapshot>;
    /** Answers at once. Claude writes the missing cards after that. */
    startCardTexts(language: MeaningLanguage): Promise<CardTextsSnapshot>;
    /** The learner read why it stopped. */
    closeCardTexts(): Promise<CardTextsSnapshot>;
    /** The same three for the kinds of the words. They have no language. */
    getCardKinds(): Promise<CardKindsSnapshot>;
    startCardKinds(): Promise<CardKindsSnapshot>;
    closeCardKinds(): Promise<CardKindsSnapshot>;
    getKnownWordOnboardingStatus(): Promise<KnownWordOnboardingStatus>;
    completeKnownWordOnboarding(
      input: CompleteKnownWordOnboardingInput,
    ): Promise<CompleteKnownWordOnboardingResult>;
    markKnownWord(input: MarkKnownWordInput): Promise<MarkKnownWordResult>;
    clearKnownWord(input: ClearKnownWordInput): Promise<ClearKnownWordResult>;
  };
  listen: {
    /** The open round, or a new one with up to five lines that the voice already said. */
    getRound(input: BuildRoundInput & { language: AskedLanguage }): Promise<BuildRound>;
    /** The clip of the text on the page, never of a text that was edited in the meantime. */
    ensureClip(input: BuildClipInput): Promise<ReadingAudioAsset>;
    /** Saves where the learner is. The page does not wait for it. */
    goTo(input: BuildStep): Promise<void>;
  };
  build: {
    /** The open round, or a new one. When not enough lines are ready, Claude prepares some, so this can take a while. */
    getRound(input: ExerciseRoundInput): Promise<ExerciseRound>;
    nextPiece(input: BuiltLine): Promise<NextPiece>;
    /** The line of the lesson. Before this, the page does not know it. */
    check(input: LineToCheck): Promise<CheckAnswer>;
    /** Saves where the learner is. The page does not wait for it. */
    goTo(input: ExerciseStep): Promise<ExerciseStepResult>;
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