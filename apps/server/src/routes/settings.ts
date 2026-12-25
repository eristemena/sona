import type { FastifyInstance } from "fastify";

import type {
  SaveStudyPreferencesInput,
  ThemePreferenceMode,
} from "@sona/domain/contracts/window-sona";
import type { SonaServices } from "@sona/services/create-services";
import {
  createStudyPreferencesSnapshot,
  saveStudyPreferences,
} from "@sona/services/settings/study-preferences-actions";

import { integer, object, oneOf, rpc } from "./rpc.js";

export function registerSettingsRoutes(
  app: FastifyInstance,
  {
    settingsRepository,
    contentRepository,
    voiceSettingsService,
    textSettingsService,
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
  rpc(app, "settings/validateVoiceKey", null, () =>
    voiceSettingsService.validateStoredKey(),
  );
  rpc(app, "settings/validateTextKey", null, () =>
    textSettingsService.validateStoredKey(),
  );
  // Only whether a key is set ever leaves the server.
  rpc(app, "settings/getStudyPreferences", null, () =>
    createStudyPreferencesSnapshot(
      settingsRepository,
      textSettingsService,
      voiceSettingsService,
    ),
  );
  rpc<SaveStudyPreferencesInput>(
    app,
    "settings/saveStudyPreferences",
    object({
      dailyGoal: integer,
      koreanLevel: oneOf("topik-i-core", "topik-ii-core"),
      maxLlmCallsPerSession: integer,
      annotationCacheDays: integer,
    }),
    (input) =>
      saveStudyPreferences(
        settingsRepository,
        textSettingsService,
        voiceSettingsService,
        input,
      ),
  );
  rpc(app, "settings/previewVoice", null, () => voiceSettingsService.previewVoice());
  rpc(app, "settings/clearAnnotationCache", null, () => ({
    removedEntries: contentRepository.clearAnnotationCache(),
  }));
}
