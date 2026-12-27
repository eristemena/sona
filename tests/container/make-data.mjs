// Pretend study data for the container test.
import { createHash } from "node:crypto";
import path from "node:path";

import { createSqliteConnection } from "../../packages/data/dist/sqlite/connection.js";
import { runShellMigrations } from "../../packages/data/dist/sqlite/migrations/run-migrations.js";

const database = createSqliteConnection({ databasePath: path.join(process.argv[2], "sona.db") });
runShellMigrations(database, { web: true });
database.exec(`
  INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('a', 'A', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1);
  INSERT INTO content_source_records (content_item_id, origin_mode, url, display_source, captured_at)
    VALUES ('a', 'article-scrape', 'https://example.com', 'x', 1);
  INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at)
    VALUES ('a:1', 'a', 1, '안녕하세요', 1, 'article', 1);
  INSERT INTO block_audio_assets
    (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
    VALUES ('clip', 'a:1', 'openai', 'm', 'v', '${createHash("sha256").update("v1:standard:안녕하세요").digest("hex")}', 'one.mp3', 'verbose_json', 'ready', 1);
`);
database.close();
