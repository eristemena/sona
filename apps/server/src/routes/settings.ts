import type { FastifyInstance } from "fastify";

import type {
  SaveStudyPreferencesInput,
  ThemePreferenceMode,
} from "@sona/domain/contracts/window-sona";
import type {
  ReadingAudioMode,
  ReadingAudioVoice,
} from "@sona/domain/settings/reading-audio-preference";
import type { SonaServices } from "@sona/services/create-services";
import {
  createStudyPreferencesSnapshot,
  saveStudyPreferences,
} from "@sona/services/settings/study-preferences-actions";

import { integer, nullable, object, oneOf, rpc, text } from "./rpc.js";

const voice = oneOf("alloy", "nova", "shimmer", "echo", "fable", "onyx");
const apiKey = nullable(text(500));

export function registerSettingsRoutes(
  app: FastifyInstance,
  {
    settingsRepository,
    contentRepository,
    openAiSettingsService,
    openRouterSettingsService,
  }: SonaServices,
) {
  rpc(app, "settings/getThemePreference", null, () =>
    settingsRepository.getThemePreferenceMode(),
  );
  rpc<ThemePreferenceMode>(
    app,
    "settings/setThemePreference",
    oneOf("system", "dark", "light"),
    (mode) => {
      settingsRepository.setThemePreferenceMode(mode);
      return { themePreference: mode };
    },
  );
  // Only whether a key is set ever leaves the server.
  rpc(app, "settings/getOpenAiApiKeyStatus", null, () => ({
    configured: settingsRepository.hasOpenAiApiKey(),
  }));
  rpc<string | null>(app, "settings/setOpenAiApiKey", apiKey, (value) => {
    settingsRepository.setOpenAiApiKey(value);
    openAiSettingsService.markConfigurationChanged();
    return { configured: settingsRepository.hasOpenAiApiKey() };
  });
  rpc(app, "settings/validateOpenAiKey", null, () =>
    openAiSettingsService.validateStoredKey(),
  );
  rpc(app, "settings/validateOpenRouterKey", null, () =>
    openRouterSettingsService.validateStoredKey(),
  );
  rpc(app, "settings/getReadingAudioMode", null, () =>
    settingsRepository.getReadingAudioMode(),
  );
  rpc<ReadingAudioMode>(
    app,
    "settings/setReadingAudioMode",
    oneOf("standard", "learner-slow"),
    (mode) => {
      settingsRepository.setReadingAudioMode(mode);
      return { mode: settingsRepository.getReadingAudioMode() };
    },
  );
  rpc(app, "settings/getReadingAudioVoice", null, () =>
    settingsRepository.getReadingAudioVoice(),
  );
  rpc<ReadingAudioVoice>(
    app,
    "settings/setReadingAudioVoice",
    voice,
    (value) => {
      settingsRepository.setReadingAudioVoice(value);
      return { voice: settingsRepository.getReadingAudioVoice() };
    },
  );
  rpc(app, "settings/getStudyPreferences", null, () =>
    createStudyPreferencesSnapshot(
      settingsRepository,
      openRouterSettingsService,
      openAiSettingsService,
    ),
  );
  rpc<SaveStudyPreferencesInput>(
    app,
    "settings/saveStudyPreferences",
    object(
      {
        openAiApiKey: apiKey,
        openRouterApiKey: apiKey,
        selectedVoice: voice,
        dailyGoal: integer,
        koreanLevel: oneOf("topik-i-core", "topik-ii-core"),
        maxLlmCallsPerSession: integer,
        annotationCacheDays: integer,
      },
      ["openAiApiKey", "openRouterApiKey"],
    ),
    (input) =>
      saveStudyPreferences(
        settingsRepository,
        openRouterSettingsService,
        openAiSettingsService,
        input,
      ),
  );
  rpc<{ voice: ReadingAudioVoice }>(
    app,
    "settings/previewTtsVoice",
    object({ voice }),
    (input) => openAiSettingsService.previewVoice(input.voice),
  );
  rpc(app, "settings/clearAnnotationCache", null, () => ({
    removedEntries: contentRepository.clearAnnotationCache(),
  }));
}
