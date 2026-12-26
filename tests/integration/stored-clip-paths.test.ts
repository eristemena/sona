import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { expect, it } from "vitest";

it("cuts the stored paths of old clips to file names, and only for web data", () => {
  const database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  database.pragma("foreign_keys = OFF");
  const insert = database.prepare(
    `INSERT INTO block_audio_assets
       (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
     VALUES (?, ?, 'openai', 'm', 'alloy', ?, ?, 'verbose_json', 'ready', 1)`,
  );
  insert.run("a", "a", "a", "/old/audio-cache/clip.mp3");
  insert.run("b", "b", "b", null);
  const paths = () =>
    database.prepare("SELECT audio_file_path FROM block_audio_assets ORDER BY id").pluck().all();

  runShellMigrations(database);
  expect(paths()).toEqual(["/old/audio-cache/clip.mp3", null]);

  runShellMigrations(database, { web: true });
  runShellMigrations(database, { web: true });
  expect(paths()).toEqual(["clip.mp3", null]);
  database.close();
});
