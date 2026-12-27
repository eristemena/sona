import type Database from "better-sqlite3";

import type { CardTextsWork } from "@sona/domain/content/card-texts";
import {
  isMeaningLanguage,
  type AskedLanguage,
  type MeaningLanguage,
} from "@sona/domain/content/meaning-language";
import {
  normalizeThemePreferenceRecord,
  resolveThemePreference,
  THEME_PREFERENCE_SETTING_KEY,
  type ThemePreferenceMode,
} from "@sona/domain/settings/theme-preference";
import {
  DEFAULT_ANNOTATION_CACHE_DAYS,
  DEFAULT_ROUND_SIZE,
  DEFAULT_STUDY_KOREAN_LEVEL,
  DEFAULT_SPEECH_SPEED,
  isSpeechSpeed,
  KEEP_PLAYING_SETTING_KEY,
  MAX_ROUND_SIZE,
  MEANING_LANGUAGE_SETTING_KEY,
  normalizeStudyKoreanLevelRecord,
  ROUND_SIZE_SETTING_KEY,
  SQUARES_SETTING_KEY,
  STUDY_ANNOTATION_CACHE_DAYS_SETTING_KEY,
  STUDY_KOREAN_LEVEL_SETTING_KEY,
  SPEED_SETTING_KEY,
  type KeepPlaying,
  type ReadingPreferences,
  type SpeechSpeed,
  type StudyKoreanLevel,
} from "@sona/domain/settings/study-preferences";

const CARD_TEXTS_WORK_SETTING_KEY = "cards.texts";
export const KNOWN_WORD_ONBOARDING_SETTING_KEY =
  "study.knownWords.onboardingComplete";

interface SettingRow {
  key: string;
  value_json: string;
  updated_at: string;
}

export interface KnownWordOnboardingSettingRecord {
  completed: true;
  completedAt: number;
  selectedSeedPack: string;
}

export class SqliteSettingsRepository {
  constructor(private readonly database: Database.Database) {}

  getAnnotationCacheDays(): number {
    const existing = this.getSetting(STUDY_ANNOTATION_CACHE_DAYS_SETTING_KEY);
    const parsed = existing
      ? normalizePositiveIntegerSettingRecord(JSON.parse(existing.value_json))
      : null;

    if (!existing || !parsed) {
      this.setAnnotationCacheDays(DEFAULT_ANNOTATION_CACHE_DAYS);
      return DEFAULT_ANNOTATION_CACHE_DAYS;
    }

    return parsed.value;
  }

  getRoundSize(): number {
    const existing = this.getSetting(ROUND_SIZE_SETTING_KEY);
    const parsed = existing
      ? normalizePositiveIntegerSettingRecord(JSON.parse(existing.value_json))
      : null;

    return normalizeRoundSize(parsed?.value ?? DEFAULT_ROUND_SIZE);
  }

  getReadingPreferences(): ReadingPreferences {
    return {
      squares: this.getValue(SQUARES_SETTING_KEY) !== false,
      keepPlaying: this.getKeepPlaying(),
      speed: this.getSpeechSpeed(),
    };
  }

  getSpeechSpeed(): SpeechSpeed {
    const value = this.getValue(SPEED_SETTING_KEY);
    return isSpeechSpeed(value) ? value : DEFAULT_SPEECH_SPEED;
  }

  setReadingPreferences({ squares, keepPlaying, speed }: Partial<ReadingPreferences>) {
    if (squares !== undefined) {
      this.setJsonSetting(SQUARES_SETTING_KEY, { value: squares, updatedAt: Date.now() });
    }
    if (keepPlaying !== undefined) {
      this.setJsonSetting(KEEP_PLAYING_SETTING_KEY, { value: keepPlaying, updatedAt: Date.now() });
    }
    if (speed !== undefined) {
      this.setJsonSetting(SPEED_SETTING_KEY, { value: speed, updatedAt: Date.now() });
    }
  }

  getMeaningLanguage(): MeaningLanguage {
    const value = this.getValue(MEANING_LANGUAGE_SETTING_KEY);
    return isMeaningLanguage(value) ? value : "en";
  }

  setMeaningLanguage(language: MeaningLanguage) {
    this.setJsonSetting(MEANING_LANGUAGE_SETTING_KEY, { value: language, updatedAt: Date.now() });
  }

  getCardTextsWork(): { work: CardTextsWork; savedAt: number } {
    const existing = this.getSetting(CARD_TEXTS_WORK_SETTING_KEY);
    return existing
      ? (JSON.parse(existing.value_json) as { work: CardTextsWork; savedAt: number })
      : { work: { status: "none" }, savedAt: 0 };
  }

  saveCardTextsWork(work: CardTextsWork, savedAt: number) {
    this.setJsonSetting(CARD_TEXTS_WORK_SETTING_KEY, { work, savedAt });
  }

  /** A page that says no language is from before Indonesian, and knows only English. */
  findLanguage(asked: AskedLanguage | undefined): MeaningLanguage {
    return asked === "chosen" ? this.getMeaningLanguage() : (asked ?? "en");
  }

  getStudyKoreanLevel(): StudyKoreanLevel {
    const existing = this.getSetting(STUDY_KOREAN_LEVEL_SETTING_KEY);
    const parsed = existing
      ? normalizeStudyKoreanLevelRecord(JSON.parse(existing.value_json))
      : null;

    if (!existing || !parsed) {
      this.setStudyKoreanLevel(DEFAULT_STUDY_KOREAN_LEVEL);
      return DEFAULT_STUDY_KOREAN_LEVEL;
    }

    return parsed.level;
  }

  getThemePreferenceMode(): ThemePreferenceMode {
    const existing = this.getSetting(THEME_PREFERENCE_SETTING_KEY);
    const parsed = existing
      ? normalizeThemePreferenceRecord(JSON.parse(existing.value_json))
      : null;
    const resolved = resolveThemePreference({
      storedPreference: parsed?.mode ?? null,
      systemTheme: null,
    });

    if (!existing || !parsed) {
      this.setThemePreferenceMode(resolved.themePreference);
    }

    return resolved.themePreference;
  }

  setThemePreferenceMode(mode: ThemePreferenceMode) {
    const now = new Date().toISOString();
    const payload = JSON.stringify({ mode });
    const statement = this.database.prepare(
      `
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (@key, @value_json, @updated_at)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
      `,
    );

    statement.run({
      key: THEME_PREFERENCE_SETTING_KEY,
      value_json: payload,
      updated_at: now,
    });
  }

  setRoundSize(cards: number) {
    this.setJsonSetting(ROUND_SIZE_SETTING_KEY, {
      value: normalizeRoundSize(cards),
      updatedAt: Date.now(),
    });
  }

  setAnnotationCacheDays(days: number) {
    this.setJsonSetting(STUDY_ANNOTATION_CACHE_DAYS_SETTING_KEY, {
      value: normalizeAnnotationCacheDays(days),
      updatedAt: Date.now(),
    });
  }

  setStudyKoreanLevel(level: StudyKoreanLevel) {
    this.setJsonSetting(STUDY_KOREAN_LEVEL_SETTING_KEY, {
      level,
      updatedAt: Date.now(),
    });
  }

  getKnownWordOnboardingRecord(): KnownWordOnboardingSettingRecord | null {
    const existing = this.getSetting(KNOWN_WORD_ONBOARDING_SETTING_KEY);
    if (!existing) {
      return null;
    }

    return normalizeKnownWordOnboardingSettingRecord(
      JSON.parse(existing.value_json),
    );
  }

  setKnownWordOnboardingRecord(record: KnownWordOnboardingSettingRecord) {
    this.setJsonSetting(KNOWN_WORD_ONBOARDING_SETTING_KEY, record);
  }

  clearKnownWordOnboardingRecord() {
    this.deleteSetting(KNOWN_WORD_ONBOARDING_SETTING_KEY);
  }

  private getKeepPlaying(): KeepPlaying {
    const value = this.getValue(KEEP_PLAYING_SETTING_KEY);
    return value === false || value === "repeat" ? value : true;
  }

  private getValue(key: string): unknown {
    const existing = this.getSetting(key);
    return existing ? JSON.parse(existing.value_json)?.value : undefined;
  }

  private getSetting(key: string): SettingRow | undefined {
    return this.database
      .prepare("SELECT key, value_json, updated_at FROM settings WHERE key = ?")
      .get(key) as SettingRow | undefined;
  }

  private deleteSetting(key: string) {
    this.database.prepare("DELETE FROM settings WHERE key = ?").run(key);
  }

  private setJsonSetting(key: string, value: unknown) {
    const now = new Date().toISOString();
    const payload = JSON.stringify(value);
    this.database
      .prepare(
        `
        INSERT INTO settings (key, value_json, updated_at)
        VALUES (@key, @value_json, @updated_at)
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = excluded.updated_at
      `,
      )
      .run({
        key,
        value_json: payload,
        updated_at: now,
      });
  }
}

function normalizeKnownWordOnboardingSettingRecord(
  value: unknown,
): KnownWordOnboardingSettingRecord | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as Partial<KnownWordOnboardingSettingRecord>;
  if (
    record.completed !== true ||
    typeof record.completedAt !== "number" ||
    !Number.isFinite(record.completedAt) ||
    typeof record.selectedSeedPack !== "string" ||
    record.selectedSeedPack.trim().length === 0
  ) {
    return null;
  }

  return {
    completed: true,
    completedAt: record.completedAt,
    selectedSeedPack: record.selectedSeedPack.trim(),
  };
}

function normalizeRoundSize(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_ROUND_SIZE;
  }

  return Math.max(1, Math.min(MAX_ROUND_SIZE, Math.trunc(value)));
}

function normalizeAnnotationCacheDays(value: number): number {
  if (!Number.isFinite(value)) {
    return DEFAULT_ANNOTATION_CACHE_DAYS;
  }

  return Math.max(1, Math.min(90, Math.trunc(value)));
}

function normalizePositiveIntegerSettingRecord(
  value: unknown,
): { value: number; updatedAt: number } | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const record = value as { value?: unknown; updatedAt?: unknown };
  if (typeof record.value !== "number" || !Number.isFinite(record.value)) {
    return null;
  }

  const updatedAt =
    typeof record.updatedAt === "number" && Number.isFinite(record.updatedAt)
      ? record.updatedAt
      : Date.now();

  return {
    value: Math.max(1, Math.trunc(record.value)),
    updatedAt,
  };
}