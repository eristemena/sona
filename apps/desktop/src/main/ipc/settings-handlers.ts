import { BrowserWindow, ipcMain, nativeTheme } from "electron";
import type {
  SaveStudyPreferencesInput,
} from "@sona/domain/contracts/window-sona";

import {
  isReadingAudioMode,
  type ReadingAudioMode,
  isReadingAudioVoice,
  type ReadingAudioVoice,
} from "@sona/domain/settings/reading-audio-preference";
import {
  resolveThemePreference,
  type ThemePreferenceMode,
} from "@sona/domain/settings/theme-preference";

import {
  createStudyPreferencesSnapshot,
  saveStudyPreferences,
} from "@sona/services/settings/study-preferences-actions";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import { OpenAiSettingsService } from "@sona/services/providers/openai-settings-service";
import { OpenRouterSettingsService } from "@sona/services/providers/openrouter-settings-service";

const CHANNELS = {
  getThemePreference: "sona:settings:get-theme-preference",
  setThemePreference: "sona:settings:set-theme-preference",
  getOpenAiApiKeyStatus: "sona:settings:get-openai-api-key-status",
  setOpenAiApiKey: "sona:settings:set-openai-api-key",
  validateOpenAiKey: "sona:settings:validate-openai-key",
  getReadingAudioMode: "sona:settings:get-reading-audio-mode",
  setReadingAudioMode: "sona:settings:set-reading-audio-mode",
  getReadingAudioVoice: "sona:settings:get-reading-audio-voice",
  setReadingAudioVoice: "sona:settings:set-reading-audio-voice",
  getStudyPreferences: "sona:settings:get-study-preferences",
  saveStudyPreferences: "sona:settings:save-study-preferences",
  validateOpenRouterKey: "sona:settings:validate-openrouter-key",
  previewTtsVoice: "sona:settings:preview-tts-voice",
  clearAnnotationCache: "sona:settings:clear-annotation-cache",
  themeChanged: "sona:settings:theme-changed",
} as const;

interface SettingsElectronRuntime {
  ipcMain: {
    handle: (channel: string, listener: (...args: any[]) => unknown) => void;
  };
  nativeTheme: {
    shouldUseDarkColors: boolean;
    themeSource: ThemePreferenceMode;
  };
}

interface RegisterSettingsHandlersOptions {
  settingsRepository: SqliteSettingsRepository;
  windows: () => BrowserWindow[];
  clearAnnotationCache?: () => number;
  openAiSettingsService?: OpenAiSettingsService;
  openRouterSettingsService?: OpenRouterSettingsService;
}

function emitThemeChanged(
  options: RegisterSettingsHandlersOptions,
  mode: ThemePreferenceMode,
  currentNativeTheme: SettingsElectronRuntime["nativeTheme"],
) {
  const update = resolveThemePreference({
    storedPreference: mode,
    systemTheme: currentNativeTheme.shouldUseDarkColors ? "dark" : "light",
  });

  for (const window of options.windows()) {
    window.webContents.send(CHANNELS.themeChanged, {
      themePreference: update.themePreference,
      resolvedTheme: update.resolvedTheme,
    });
  }

  return {
    themePreference: update.themePreference,
    resolvedTheme: update.resolvedTheme,
  };
}

export function registerSettingsHandlers(
  options: RegisterSettingsHandlersOptions,
) {
  return registerSettingsHandlersWithRuntime(options, { ipcMain, nativeTheme });
}

export function registerSettingsHandlersWithRuntime(
  options: RegisterSettingsHandlersOptions,
  runtime: SettingsElectronRuntime,
) {
  const openRouterSettingsService =
    options.openRouterSettingsService ??
    new OpenRouterSettingsService({
      getApiKey: () => options.settingsRepository.getOpenRouterApiKey(),
    });
  const openAiSettingsService =
    options.openAiSettingsService ??
    new OpenAiSettingsService({
      fetch,
      getApiKey: () => options.settingsRepository.getOpenAiApiKey(),
      modelsEndpoint: "https://api.openai.com/v1/models",
      speechEndpoint: "https://api.openai.com/v1/audio/speech",
    });

  runtime.ipcMain.handle(CHANNELS.getThemePreference, () =>
    options.settingsRepository.getThemePreferenceMode(),
  );
  runtime.ipcMain.handle(CHANNELS.getOpenAiApiKeyStatus, () => ({
    configured: options.settingsRepository.hasOpenAiApiKey(),
  }));
  runtime.ipcMain.handle(CHANNELS.validateOpenAiKey, () =>
    openAiSettingsService.validateStoredKey(),
  );
  runtime.ipcMain.handle(CHANNELS.getReadingAudioMode, () =>
    options.settingsRepository.getReadingAudioMode(),
  );
  runtime.ipcMain.handle(CHANNELS.getReadingAudioVoice, () =>
    options.settingsRepository.getReadingAudioVoice(),
  );
  runtime.ipcMain.handle(CHANNELS.getStudyPreferences, () =>
    createStudyPreferencesSnapshot(
      options.settingsRepository,
      openRouterSettingsService,
      openAiSettingsService,
    ),
  );
  runtime.ipcMain.handle(CHANNELS.validateOpenRouterKey, () =>
    openRouterSettingsService.validateStoredKey(),
  );
  runtime.ipcMain.handle(
    CHANNELS.previewTtsVoice,
    (_event, input: { voice: string }) => {
      if (
        !input ||
        typeof input !== "object" ||
        typeof input.voice !== "string"
      ) {
        throw new Error("Invalid TTS voice preview input.");
      }

      if (!isReadingAudioVoice(input.voice)) {
        throw new Error("Invalid TTS voice preview input.");
      }

      return openAiSettingsService.previewVoice(input.voice);
    },
  );

  runtime.ipcMain.handle(
    CHANNELS.setThemePreference,
    (_event, mode: ThemePreferenceMode) => {
      options.settingsRepository.setThemePreferenceMode(mode);
      runtime.nativeTheme.themeSource = mode;
      return emitThemeChanged(options, mode, runtime.nativeTheme);
    },
  );

  runtime.ipcMain.handle(
    CHANNELS.setOpenAiApiKey,
    (_event, apiKey: string | null) => {
      options.settingsRepository.setOpenAiApiKey(apiKey);
      openAiSettingsService.markConfigurationChanged();
      return { configured: options.settingsRepository.hasOpenAiApiKey() };
    },
  );
  runtime.ipcMain.handle(
    CHANNELS.setReadingAudioMode,
    (_event, mode: ReadingAudioMode) => {
      if (!isReadingAudioMode(mode)) {
        throw new Error("Invalid reading audio mode.");
      }

      options.settingsRepository.setReadingAudioMode(mode);
      return { mode: options.settingsRepository.getReadingAudioMode() };
    },
  );
  runtime.ipcMain.handle(
    CHANNELS.setReadingAudioVoice,
    (_event, voice: ReadingAudioVoice) => {
      if (!isReadingAudioVoice(voice)) {
        throw new Error("Invalid reading audio voice.");
      }

      options.settingsRepository.setReadingAudioVoice(voice);
      return { voice: options.settingsRepository.getReadingAudioVoice() };
    },
  );
  runtime.ipcMain.handle(
    CHANNELS.saveStudyPreferences,
    (_event, input: SaveStudyPreferencesInput) => {
      return saveStudyPreferences(
        options.settingsRepository,
        openRouterSettingsService,
        openAiSettingsService,
        input,
      );
    },
  );
  runtime.ipcMain.handle(CHANNELS.clearAnnotationCache, () => ({
    removedEntries: options.clearAnnotationCache
      ? options.clearAnnotationCache()
      : 0,
  }));
}

export { CHANNELS as SETTINGS_CHANNELS, emitThemeChanged };
