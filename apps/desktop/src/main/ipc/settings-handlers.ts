import { BrowserWindow, ipcMain, nativeTheme } from "electron";
import type {
  ReadingPreferences,
  SaveStudyPreferencesInput,
} from "@sona/domain/contracts/window-sona";

import {
  resolveThemePreference,
  type ThemePreferenceMode,
} from "@sona/domain/settings/theme-preference";

import {
  createStudyPreferencesSnapshot,
  saveReadingPreferences,
  saveStudyPreferences,
} from "@sona/services/settings/study-preferences-actions";
import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import { TextSettingsService } from "@sona/services/providers/text-settings-service";
import type { VoiceSettingsService } from "@sona/services/providers/voice-settings-service";

const CHANNELS = {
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
  voiceSettingsService: VoiceSettingsService;
  textSettingsService: TextSettingsService;
}

function emitThemeChanged(
  options: Pick<RegisterSettingsHandlersOptions, "windows">,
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
  runtime.ipcMain.handle(CHANNELS.getThemePreference, () =>
    options.settingsRepository.getThemePreferenceMode(),
  );
  runtime.ipcMain.handle(CHANNELS.getStudyPreferences, () =>
    createStudyPreferencesSnapshot(
      options.settingsRepository,
      options.textSettingsService,
      options.voiceSettingsService,
    ),
  );
  runtime.ipcMain.handle(CHANNELS.validateTextKey, () =>
    options.textSettingsService.validateStoredKey(),
  );
  runtime.ipcMain.handle(CHANNELS.validateVoiceKey, () =>
    options.voiceSettingsService.validateStoredKey(),
  );
  runtime.ipcMain.handle(CHANNELS.previewVoice, () =>
    options.voiceSettingsService.previewVoice(),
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
    CHANNELS.saveStudyPreferences,
    (_event, input: SaveStudyPreferencesInput) => {
      return saveStudyPreferences(
        options.settingsRepository,
        options.textSettingsService,
        options.voiceSettingsService,
        input,
      );
    },
  );
  runtime.ipcMain.handle(
    CHANNELS.saveReadingPreferences,
    (_event, input: Partial<ReadingPreferences>) =>
      saveReadingPreferences(options.settingsRepository, input),
  );
  runtime.ipcMain.handle(CHANNELS.clearAnnotationCache, () => ({
    removedEntries: options.clearAnnotationCache
      ? options.clearAnnotationCache()
      : 0,
  }));
}

export { CHANNELS as SETTINGS_CHANNELS, emitThemeChanged };
