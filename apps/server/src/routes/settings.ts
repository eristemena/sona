import type { FastifyInstance } from "fastify";

import type {
  ReadingPreferences,
  SaveStudyPreferencesInput,
  ThemePreferenceMode,
} from "@sona/domain/contracts/window-sona";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import type { SonaServices } from "@sona/services/create-services";
import {
  createStudyPreferencesSnapshot,
  saveReadingPreferences,
  saveStudyPreferences,
} from "@sona/services/settings/study-preferences-actions";

import { boolean, integer, meaningLanguage, object, oneOf, rpc } from "./rpc.js";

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
    object(
      {
        roundSize: integer,
        koreanLevel: oneOf("topik-i-core", "topik-ii-core"),
        // Not used. A page from before, that is still open, sends it.
        annotationCacheDays: integer,
      },
      ["annotationCacheDays"],
    ),
    (input) =>
      saveStudyPreferences(
        settingsRepository,
        textSettingsService,
        voiceSettingsService,
        input,
      ),
  );
  rpc<Partial<ReadingPreferences>>(
    app,
    "settings/saveReadingPreferences",
    object(
      { squares: boolean, keepPlaying: oneOf(true, false, "repeat"), speed: oneOf("slow", "normal") },
      ["squares", "keepPlaying", "speed"],
    ),
    (input) => saveReadingPreferences(settingsRepository, input),
  );
  rpc<MeaningLanguage>(app, "settings/setMeaningLanguage", meaningLanguage, (language) => {
    settingsRepository.setMeaningLanguage(language);
    return language;
  });
  rpc(app, "settings/previewVoice", null, () => voiceSettingsService.previewVoice());
  rpc(app, "settings/clearAnnotationCache", null, () => ({
    removedEntries: contentRepository.clearAnnotationCache(),
  }));
}
