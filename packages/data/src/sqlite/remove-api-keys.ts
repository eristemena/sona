import type Database from "better-sqlite3";

const MIGRATION = { version: 10, name: "010_web_remove_api_keys" };

/** The desktop app kept its API keys in these settings. The web app uses none of them. */
export const isApiKeySetting = (key: string) => /^integrations\..*ApiKey$/.test(key);

const keySettings = (database: Database.Database) =>
  database
    .prepare<[], { key: string; value_json: string }>("SELECT key, value_json FROM settings")
    .all()
    .filter(({ key }) => isApiKeySetting(key));

/** The keys that are still in the study data. */
export function readStoredApiKeys(database: Database.Database): string[] {
  return keySettings(database)
    .map(({ value_json }) => (JSON.parse(value_json) as { apiKey?: unknown }).apiKey)
    .filter((key) => typeof key === "string")
    .map((key) => key.trim())
    .filter(Boolean);
}

/**
 * Web data only: takes the API keys of the desktop app out of the database
 * file, also out of its deleted parts.
 */
export function removeApiKeys(database: Database.Database) {
  const stored = keySettings(database);
  const done = database
    .prepare("SELECT 1 FROM schema_migrations WHERE version = ?")
    .get(MIGRATION.version);

  if (done && stored.length === 0) {
    return;
  }

  // Overwrites deleted values with zeros. VACUUM then removes the older ones.
  database.pragma("secure_delete = ON");
  const remove = database.prepare("DELETE FROM settings WHERE key = ?");
  for (const { key } of stored) {
    remove.run(key);
  }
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
