import type { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";
import type {
  SaveStudyPreferencesInput,
  StudyPreferencesSnapshot,
} from "@sona/domain/contracts/window-sona";
import {
  isStudyKoreanLevel,
  MAX_ROUND_SIZE,
  type ReadingPreferences,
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

  settingsRepository.setRoundSize(normalizedInput.roundSize);
  settingsRepository.setStudyKoreanLevel(
    normalizedInput.koreanLevel,
  );
  settingsRepository.setAnnotationCacheDays(
    normalizedInput.annotationCacheDays,
  );

  return {
    voiceKeyStatus: voiceSettingsService.getProviderKeyStatus(),
    textKeyStatus: textSettingsService.getProviderKeyStatus(),
    roundSize: settingsRepository.getRoundSize(),
    koreanLevel: settingsRepository.getStudyKoreanLevel(),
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
    ...settingsRepository.getReadingPreferences(),
    voiceName: voiceSettingsService.voiceName,
    roundSize: settingsRepository.getRoundSize(),
    koreanLevel: settingsRepository.getStudyKoreanLevel(),
    annotationCacheDays: settingsRepository.getAnnotationCacheDays(),
    meaningLanguage: settingsRepository.getMeaningLanguage(),
  };
}

export function saveReadingPreferences(
  settingsRepository: SqliteSettingsRepository,
  input: Partial<ReadingPreferences>,
): ReadingPreferences {
  settingsRepository.setReadingPreferences(input);
  return settingsRepository.getReadingPreferences();
}

function normalizeStudyPreferencesInput(input: SaveStudyPreferencesInput) {
  if (!input || typeof input !== "object") {
    throw new Error("Invalid study preferences input.");
  }

  if (!isStudyKoreanLevel(input.koreanLevel)) {
    throw new Error("Invalid study preferences Korean level.");
  }

  if (
    typeof input.roundSize !== "number" ||
    !Number.isFinite(input.roundSize)
  ) {
    throw new Error("Invalid round size.");
  }

  return {
    roundSize: Math.max(1, Math.min(MAX_ROUND_SIZE, Math.trunc(input.roundSize))),
    koreanLevel: input.koreanLevel as StudyKoreanLevel,
    annotationCacheDays: Math.max(
      1,
      Math.min(90, Math.trunc(input.annotationCacheDays)),
    ),
  };
}
