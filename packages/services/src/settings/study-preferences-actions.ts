import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import type {
  SaveStudyPreferencesInput,
  StudyPreferencesSnapshot,
} from "@sona/domain/contracts/window-sona";
import { isReadingAudioVoice } from "@sona/domain/settings/reading-audio-preference";
import {
  isStudyKoreanLevel,
  STUDY_TTS_VOICE_OPTIONS,
  type StudyKoreanLevel,
} from "@sona/domain/settings/study-preferences";

import type { OpenAiSettingsService } from "../providers/openai-settings-service.js";
import type { OpenRouterSettingsService } from "../providers/openrouter-settings-service.js";

export function saveStudyPreferences(
  settingsRepository: SqliteSettingsRepository,
  openRouterSettingsService: OpenRouterSettingsService,
  openAiSettingsService: OpenAiSettingsService,
  input: SaveStudyPreferencesInput,
) {
  const normalizedInput = normalizeStudyPreferencesInput(input);

  if ("openRouterApiKey" in normalizedInput) {
    settingsRepository.setOpenRouterApiKey(
      normalizedInput.openRouterApiKey,
    );
  }
  if ("openAiApiKey" in normalizedInput) {
    settingsRepository.setOpenAiApiKey(
      normalizedInput.openAiApiKey,
    );
  }
  settingsRepository.setReadingAudioVoice(
    normalizedInput.selectedVoice,
  );
  settingsRepository.setDailyStudyGoal(normalizedInput.dailyGoal);
  settingsRepository.setStudyKoreanLevel(
    normalizedInput.koreanLevel,
  );
  settingsRepository.setMaxLlmCallsPerSession(
    normalizedInput.maxLlmCallsPerSession,
  );
  settingsRepository.setAnnotationCacheDays(
    normalizedInput.annotationCacheDays,
  );
  openAiSettingsService.markConfigurationChanged();
  openRouterSettingsService.markConfigurationChanged();

  return {
    openAiKeyStatus: openAiSettingsService.getProviderKeyStatus(),
    openRouterKeyStatus: openRouterSettingsService.getProviderKeyStatus(),
    selectedVoice: settingsRepository.getReadingAudioVoice(),
    dailyGoal: settingsRepository.getDailyStudyGoal(),
    koreanLevel: settingsRepository.getStudyKoreanLevel(),
    maxLlmCallsPerSession:
      settingsRepository.getMaxLlmCallsPerSession(),
    annotationCacheDays:
      settingsRepository.getAnnotationCacheDays(),
  };
}

export function createStudyPreferencesSnapshot(
  settingsRepository: SqliteSettingsRepository,
  openRouterSettingsService: OpenRouterSettingsService,
  openAiSettingsService: OpenAiSettingsService,
): StudyPreferencesSnapshot {
  return {
    openAiKeyStatus: openAiSettingsService.getProviderKeyStatus(),
    openRouterKeyStatus: openRouterSettingsService.getProviderKeyStatus(),
    availableVoices: STUDY_TTS_VOICE_OPTIONS,
    selectedVoice: settingsRepository.getReadingAudioVoice(),
    dailyGoal: settingsRepository.getDailyStudyGoal(),
    koreanLevel: settingsRepository.getStudyKoreanLevel(),
    maxLlmCallsPerSession: settingsRepository.getMaxLlmCallsPerSession(),
    annotationCacheDays: settingsRepository.getAnnotationCacheDays(),
  };
}

function normalizeStudyPreferencesInput(input: SaveStudyPreferencesInput) {
  if (!input || typeof input !== "object") {
    throw new Error("Invalid study preferences input.");
  }

  if (!isStudyKoreanLevel(input.koreanLevel)) {
    throw new Error("Invalid study preferences Korean level.");
  }

  if (!isReadingAudioVoice(input.selectedVoice)) {
    throw new Error("Invalid study preferences voice.");
  }

  if (
    typeof input.dailyGoal !== "number" ||
    !Number.isFinite(input.dailyGoal)
  ) {
    throw new Error("Invalid daily study goal.");
  }

  return {
    selectedVoice: input.selectedVoice,
    dailyGoal: Math.max(1, Math.min(500, Math.trunc(input.dailyGoal))),
    koreanLevel: input.koreanLevel as StudyKoreanLevel,
    maxLlmCallsPerSession: Math.max(
      1,
      Math.min(50, Math.trunc(input.maxLlmCallsPerSession)),
    ),
    annotationCacheDays: Math.max(
      1,
      Math.min(90, Math.trunc(input.annotationCacheDays)),
    ),
    ...(Object.prototype.hasOwnProperty.call(input, "openAiApiKey")
      ? {
          openAiApiKey:
            typeof input.openAiApiKey === "string" &&
            input.openAiApiKey.trim().length > 0
              ? input.openAiApiKey.trim()
              : null,
        }
      : {}),
    ...(Object.prototype.hasOwnProperty.call(input, "openRouterApiKey")
      ? {
          openRouterApiKey:
            typeof input.openRouterApiKey === "string" &&
            input.openRouterApiKey.trim().length > 0
              ? input.openRouterApiKey.trim()
              : null,
        }
      : {}),
  };
}
