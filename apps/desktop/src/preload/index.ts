import { contextBridge, ipcRenderer } from "electron";

import type {
  ClearAnnotationCacheResult,
  PreviewVoiceResult,
  ReadingPreferences,
  SaveStudyPreferencesInput,
  SaveStudyPreferencesResult,
  SpeechSpeed,
  StudyPreferencesSnapshot,
  ThemePreferenceMode,
  ThemeUpdateResult,
  ValidateTextKeyResult,
  ValidateVoiceKeyResult,
  WindowSona,
} from "@sona/domain/contracts/window-sona";
import type {
  CreateArticleFromPasteInput,
  CreateArticleFromUrlInput,
  GeneratePracticeSentencesInput,
  ImportSrtInput,
  StartCardLessonInput,
  UpdateContentInput,
} from "@sona/domain/contracts/content-library";
import { CONTENT_CHANNELS } from "@sona/domain/contracts/content-library";
import type {
  AddToDeckInput,
  ExposureLogInput,
  GrammarExplanationInput,
  SaveReadingProgressInput,
  WordAudioInput,
  WordLookupInput,
} from "@sona/domain/contracts/content-reading";
import { READING_CHANNELS } from "@sona/domain/contracts/content-reading";
import type {
  ClearKnownWordInput,
  CompleteKnownWordOnboardingInput,
  EnsureReviewSentenceAudioInput,
  MarkKnownWordInput,
  SubmitReviewRatingInput,
  UpdateReviewCardDetailsInput,
  WordStudyStatusInput,
} from "@sona/domain/contracts/content-review";
import { REVIEW_CHANNELS } from "@sona/domain/contracts/content-review";

const CHANNELS = {
  getBootstrapState: "sona:shell:get-bootstrap-state",
  getHomeDashboard: "sona:shell:get-home-dashboard",
  getThemePreference: "sona:settings:get-theme-preference",
  setThemePreference: "sona:settings:set-theme-preference",
  getStudyPreferences: "sona:settings:get-study-preferences",
  saveStudyPreferences: "sona:settings:save-study-preferences",
  saveReadingPreferences: "sona:settings:save-reading-preferences",
  validateTextKey: "sona:settings:validate-text-key",
  validateVoiceKey: "sona:settings:validate-voice-key",
  previewVoice: "sona:settings:preview-voice",
  clearAnnotationCache: "sona:settings:clear-annotation-cache",
  themeChanged: "sona:settings:theme-changed",
  ...CONTENT_CHANNELS,
  ...READING_CHANNELS,
  ...REVIEW_CHANNELS,
} as const;

interface PreloadBridge {
  exposeInMainWorld: (name: string, api: WindowSona) => void;
}

interface PreloadIpc {
  invoke: (channel: string, ...args: unknown[]) => Promise<unknown>;
  on: (
    channel: string,
    listener: (
      event: Electron.IpcRendererEvent,
      update: ThemeUpdateResult,
    ) => void,
  ) => void;
  removeListener: (
    channel: string,
    listener: (
      event: Electron.IpcRendererEvent,
      update: ThemeUpdateResult,
    ) => void,
  ) => void;
}

function isThemePreferenceMode(value: unknown): value is ThemePreferenceMode {
  return value === "system" || value === "dark" || value === "light";
}

function isStudyPreferencesInput(value: unknown): value is SaveStudyPreferencesInput {
  if (!value || typeof value !== 'object') {
    return false
  }

  const candidate = value as Partial<SaveStudyPreferencesInput>

  return (
    typeof candidate.roundSize === "number" &&
    Number.isInteger(candidate.roundSize) &&
    candidate.roundSize > 0 &&
    typeof candidate.koreanLevel === "string" &&
    candidate.koreanLevel.trim().length > 0 &&
    typeof candidate.annotationCacheDays === "number" &&
    Number.isInteger(candidate.annotationCacheDays) &&
    candidate.annotationCacheDays > 0
  );
}

function isEnsureReviewSentenceAudioInput(
  value: unknown,
): value is EnsureReviewSentenceAudioInput {
  if (!value || typeof value !== "object") {
    return false;
  }

  const candidate = value as Partial<EnsureReviewSentenceAudioInput>;
  return (
    typeof candidate.reviewCardId === "string" &&
    candidate.reviewCardId.trim().length > 0
  );
}

export function createWindowSonaApi(
  preloadIpc: PreloadIpc = ipcRenderer,
): WindowSona {
  return {
    shell: {
      getBootstrapState() {
        return preloadIpc.invoke(CHANNELS.getBootstrapState) as Promise<
          ReturnType<WindowSona["shell"]["getBootstrapState"]> extends Promise<
            infer T
          >
            ? T
            : never
        >;
      },
      getHomeDashboard() {
        return preloadIpc.invoke(CHANNELS.getHomeDashboard) as Promise<
          ReturnType<WindowSona["shell"]["getHomeDashboard"]> extends Promise<
            infer T
          >
            ? T
            : never
        >;
      },
    },
    settings: {
      getThemePreference() {
        return preloadIpc.invoke(
          CHANNELS.getThemePreference,
        ) as Promise<ThemePreferenceMode>;
      },
      setThemePreference(mode: ThemePreferenceMode) {
        if (!isThemePreferenceMode(mode)) {
          return Promise.reject(new Error("Invalid theme preference mode."));
        }

        return preloadIpc.invoke(
          CHANNELS.setThemePreference,
          mode,
        ) as Promise<ThemeUpdateResult>;
      },
      getStudyPreferences() {
        return preloadIpc.invoke(
          CHANNELS.getStudyPreferences,
        ) as Promise<StudyPreferencesSnapshot>;
      },
      saveStudyPreferences(input: SaveStudyPreferencesInput) {
        if (!isStudyPreferencesInput(input)) {
          return Promise.reject(
            new Error("Invalid study preferences payload."),
          );
        }

        return preloadIpc.invoke(
          CHANNELS.saveStudyPreferences,
          input,
        ) as Promise<SaveStudyPreferencesResult>;
      },
      saveReadingPreferences(input: Partial<ReadingPreferences>) {
        return preloadIpc.invoke(
          CHANNELS.saveReadingPreferences,
          input,
        ) as Promise<ReadingPreferences>;
      },
      validateTextKey() {
        return preloadIpc.invoke(
          CHANNELS.validateTextKey,
        ) as Promise<ValidateTextKeyResult>;
      },
      validateVoiceKey() {
        return preloadIpc.invoke(
          CHANNELS.validateVoiceKey,
        ) as Promise<ValidateVoiceKeyResult>;
      },
      previewVoice() {
        return preloadIpc.invoke(
          CHANNELS.previewVoice,
        ) as Promise<PreviewVoiceResult>;
      },
      clearAnnotationCache() {
        return preloadIpc.invoke(
          CHANNELS.clearAnnotationCache,
        ) as Promise<ClearAnnotationCacheResult>;
      },
      subscribeThemeChanges(listener: (update: ThemeUpdateResult) => void) {
        const handler = (
          _event: Electron.IpcRendererEvent,
          update: ThemeUpdateResult,
        ) => {
          listener(update);
        };

        preloadIpc.on(CHANNELS.themeChanged, handler);

        return () => {
          preloadIpc.removeListener(CHANNELS.themeChanged, handler);
        };
      },
    },
    content: {
      listLibraryItems() {
        return preloadIpc.invoke(CHANNELS.listLibraryItems) as ReturnType<
          WindowSona["content"]["listLibraryItems"]
        >;
      },
      getContentBlocks(contentItemId: string) {
        return preloadIpc.invoke(
          CHANNELS.getContentBlocks,
          contentItemId,
        ) as ReturnType<WindowSona["content"]["getContentBlocks"]>;
      },
      importSrt(input: ImportSrtInput) {
        return preloadIpc.invoke(CHANNELS.importSrt, input) as ReturnType<
          WindowSona["content"]["importSrt"]
        >;
      },
      createArticleFromPaste(input: CreateArticleFromPasteInput) {
        return preloadIpc.invoke(
          CHANNELS.createArticleFromPaste,
          input,
        ) as ReturnType<WindowSona["content"]["createArticleFromPaste"]>;
      },
      createArticleFromUrl(input: CreateArticleFromUrlInput) {
        return preloadIpc.invoke(
          CHANNELS.createArticleFromUrl,
          input,
        ) as ReturnType<WindowSona["content"]["createArticleFromUrl"]>;
      },
      generatePracticeSentences(input: GeneratePracticeSentencesInput) {
        return preloadIpc.invoke(
          CHANNELS.generatePracticeSentences,
          input,
        ) as ReturnType<WindowSona["content"]["generatePracticeSentences"]>;
      },
      getCardWords() {
        return preloadIpc.invoke(CHANNELS.getCardWords) as ReturnType<
          WindowSona["content"]["getCardWords"]
        >;
      },
      startCardLesson(input: StartCardLessonInput) {
        return preloadIpc.invoke(CHANNELS.startCardLesson, input) as ReturnType<
          WindowSona["content"]["startCardLesson"]
        >;
      },
      getCardLesson() {
        return preloadIpc.invoke(CHANNELS.getCardLesson) as ReturnType<
          WindowSona["content"]["getCardLesson"]
        >;
      },
      closeCardLesson() {
        return preloadIpc.invoke(CHANNELS.closeCardLesson) as ReturnType<
          WindowSona["content"]["closeCardLesson"]
        >;
      },
      deleteContent(contentItemId: string) {
        return preloadIpc.invoke(
          CHANNELS.deleteContent,
          contentItemId,
        ) as ReturnType<WindowSona["content"]["deleteContent"]>;
      },
      updateContent(input: UpdateContentInput) {
        return preloadIpc.invoke(
          CHANNELS.updateContent,
          input,
        ) as ReturnType<WindowSona["content"]["updateContent"]>;
      },
    },
    reading: {
      getReadingSession(contentItemId: string) {
        return preloadIpc.invoke(
          CHANNELS.getReadingSession,
          contentItemId,
        ) as ReturnType<WindowSona["reading"]["getReadingSession"]>;
      },
      ensureBlockAudio(blockId: string, speed: SpeechSpeed) {
        return preloadIpc.invoke(
          CHANNELS.ensureBlockAudio,
          blockId,
          speed,
        ) as ReturnType<WindowSona["reading"]["ensureBlockAudio"]>;
      },
      ensureWordAudio(input: WordAudioInput) {
        return preloadIpc.invoke(
          CHANNELS.ensureWordAudio,
          input,
        ) as ReturnType<WindowSona["reading"]["ensureWordAudio"]>;
      },
      ensureLineEnglish(blockId: string) {
        return preloadIpc.invoke(
          CHANNELS.ensureLineEnglish,
          blockId,
        ) as ReturnType<WindowSona["reading"]["ensureLineEnglish"]>;
      },
      lookupWord(input: WordLookupInput) {
        return preloadIpc.invoke(CHANNELS.lookupWord, input) as ReturnType<
          WindowSona["reading"]["lookupWord"]
        >;
      },
      explainGrammar(input: GrammarExplanationInput) {
        return preloadIpc.invoke(CHANNELS.explainGrammar, input) as ReturnType<
          WindowSona["reading"]["explainGrammar"]
        >;
      },
      addToDeck(input: AddToDeckInput) {
        return preloadIpc.invoke(CHANNELS.addToDeck, input) as ReturnType<
          WindowSona["reading"]["addToDeck"]
        >;
      },
      getWordStudyStatus(input: WordStudyStatusInput) {
        return preloadIpc.invoke(
          CHANNELS.getWordStudyStatus,
          input,
        ) as ReturnType<WindowSona["reading"]["getWordStudyStatus"]>;
      },
      saveReadingProgress(input: SaveReadingProgressInput) {
        return preloadIpc.invoke(
          CHANNELS.saveReadingProgress,
          input,
        ) as ReturnType<WindowSona["reading"]["saveReadingProgress"]>;
      },
      flushExposureLog(input: ExposureLogInput) {
        return preloadIpc.invoke(
          CHANNELS.flushExposureLog,
          input,
        ) as ReturnType<WindowSona["reading"]["flushExposureLog"]>;
      },
    },
    review: {
      getQueue(limit?: number) {
        return preloadIpc.invoke(CHANNELS.getQueue, limit) as ReturnType<
          WindowSona["review"]["getQueue"]
        >;
      },
      ensureSentenceAudio(input: EnsureReviewSentenceAudioInput) {
        if (!isEnsureReviewSentenceAudioInput(input)) {
          return Promise.reject(
            new Error("Invalid review sentence audio request."),
          );
        }

        return preloadIpc.invoke(
          CHANNELS.ensureSentenceAudio,
          input,
        ) as ReturnType<WindowSona["review"]["ensureSentenceAudio"]>;
      },
      submitRating(input: SubmitReviewRatingInput) {
        return preloadIpc.invoke(CHANNELS.submitRating, input) as ReturnType<
          WindowSona["review"]["submitRating"]
        >;
      },
      updateCardDetails(input: UpdateReviewCardDetailsInput) {
        return preloadIpc.invoke(
          CHANNELS.updateCardDetails,
          input,
        ) as ReturnType<WindowSona["review"]["updateCardDetails"]>;
      },
      getKnownWordOnboardingStatus() {
        return preloadIpc.invoke(
          CHANNELS.getKnownWordOnboardingStatus,
        ) as ReturnType<WindowSona["review"]["getKnownWordOnboardingStatus"]>;
      },
      completeKnownWordOnboarding(input: CompleteKnownWordOnboardingInput) {
        return preloadIpc.invoke(
          CHANNELS.completeKnownWordOnboarding,
          input,
        ) as ReturnType<WindowSona["review"]["completeKnownWordOnboarding"]>;
      },
      markKnownWord(input: MarkKnownWordInput) {
        return preloadIpc.invoke(CHANNELS.markKnownWord, input) as ReturnType<
          WindowSona["review"]["markKnownWord"]
        >;
      },
      clearKnownWord(input: ClearKnownWordInput) {
        return preloadIpc.invoke(CHANNELS.clearKnownWord, input) as ReturnType<
          WindowSona["review"]["clearKnownWord"]
        >;
      },
    },
  };
}

export function exposeWindowSona(
  bridge: PreloadBridge = contextBridge,
  preloadIpc: PreloadIpc = ipcRenderer,
) {
  const api = createWindowSonaApi(preloadIpc);
  bridge.exposeInMainWorld("sona", api);
  return api;
}

if (contextBridge && typeof contextBridge.exposeInMainWorld === "function") {
  exposeWindowSona();
}
