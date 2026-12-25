import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import type {
  SaveStudyPreferencesInput,
  StudyPreferencesSnapshot,
} from "@sona/domain/contracts/window-sona";
import {
  isStudyKoreanLevel,
  type StudyKoreanLevel,
} from "@sona/domain/settings/study-preferences";

import type { TextSettingsService } from "../providers/text-settings-service.js";
import type { VoiceSettingsService } from "../providers/voice-settings-service.js";

export function saveStudyPreferences(
  settingsRepository: SqliteSettingsRepository,
  textSettingsService: TextSettingsService,
  voiceSettingsService: VoiceSettingsService,
  input: SaveStudyPreferencesInput,
) {
  const normalizedInput = normalizeStudyPreferencesInput(input);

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

  return {
    voiceKeyStatus: voiceSettingsService.getProviderKeyStatus(),
    textKeyStatus: textSettingsService.getProviderKeyStatus(),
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
  textSettingsService: TextSettingsService,
  voiceSettingsService: VoiceSettingsService,
): StudyPreferencesSnapshot {
  return {
    voiceKeyStatus: voiceSettingsService.getProviderKeyStatus(),
    textKeyStatus: textSettingsService.getProviderKeyStatus(),
    voiceName: voiceSettingsService.voiceName,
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

  if (
    typeof input.dailyGoal !== "number" ||
    !Number.isFinite(input.dailyGoal)
  ) {
    throw new Error("Invalid daily study goal.");
  }

  return {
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
  };
}
