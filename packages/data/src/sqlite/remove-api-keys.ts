import Database from "better-sqlite3";
import { existsSync } from "node:fs";

const KEY_SETTINGS = {
  openRouter: "integrations.openRouterApiKey",
  openAi: "integrations.openaiApiKey",
} as const;
const MIGRATION = { version: 10, name: "010_web_remove_api_keys" };

export type StoredApiKeys = Record<keyof typeof KEY_SETTINGS, string | null>;

function readKeys(database: Database.Database): StoredApiKeys {
  const read = (key: string) => {
    const row = database
      .prepare<[string], { value_json: string }>("SELECT value_json FROM settings WHERE key = ?")
      .get(key);
    const value = row ? (JSON.parse(row.value_json) as { apiKey?: unknown }).apiKey : null;
    return typeof value === "string" && value.trim() ? value.trim() : null;
  };
  return { openRouter: read(KEY_SETTINGS.openRouter), openAi: read(KEY_SETTINGS.openAi) };
}

/** The keys that are still in the study data. */
export function readStoredApiKeys(databasePath: string): StoredApiKeys {
  if (!existsSync(databasePath)) {
    return { openRouter: null, openAi: null };
  }

  const database = new Database(databasePath, { fileMustExist: true });
  try {
    const hasSettings = database
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'settings'")
      .get();
    return hasSettings ? readKeys(database) : { openRouter: null, openAi: null };
  } finally {
    database.close();
  }
}

/**
 * Web data only: takes the API keys out of the database file, also out of its
 * deleted parts. Refuses when a key is not in the protected file yet.
 */
export function removeApiKeys(database: Database.Database, saved: StoredApiKeys) {
  const stored = readKeys(database);
  const done = database
    .prepare("SELECT 1 FROM schema_migrations WHERE version = ?")
    .get(MIGRATION.version);

  if (done && !stored.openRouter && !stored.openAi) {
    return;
  }
  if ((stored.openRouter && !saved.openRouter) || (stored.openAi && !saved.openAi)) {
    throw new Error(
      "The study data still has an API key that is not in the protected file. Run: npm run web:setup",
    );
  }

  // Overwrites deleted values with zeros. VACUUM then removes the older ones.
  database.pragma("secure_delete = ON");
  database
    .prepare("DELETE FROM settings WHERE key IN (?, ?)")
    .run(KEY_SETTINGS.openRouter, KEY_SETTINGS.openAi);
  // The error text of a voice service can hold a part of a key.
  database
    .prepare("UPDATE block_audio_assets SET failure_reason = NULL WHERE failure_reason IS NOT NULL")
    .run();
  database.exec("VACUUM");

  const [checkpoint] = database.pragma("wal_checkpoint(TRUNCATE)") as Array<{ busy: number }>;
  if (checkpoint?.busy) {
    throw new Error("Another program uses the study data. Close it and start Sona again.");
  }

  // Recorded last, so a stop halfway runs it again.
  database
    .prepare(
      "INSERT OR IGNORE INTO schema_migrations (version, name, checksum, applied_at) VALUES (?, ?, NULL, ?)",
    )
    .run(MIGRATION.version, MIGRATION.name, new Date().toISOString());
}
