import type Database from "better-sqlite3";

import type { LineText } from "@sona/domain/content/line-text";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

/** A line of a lesson, with its translation when there is one for this Korean. */
export interface LessonLine {
  blockId: string;
  korean: string;
  text: string | null;
}

/** One table for each language, with the same columns except one. */
export const LINE_TEXTS: Record<MeaningLanguage, { table: string; text: string }> = {
  en: { table: "line_english", text: "english" },
  id: { table: "line_indonesian", text: "indonesian" },
};

export class SqliteLineTextRepository {
  constructor(private readonly database: Database.Database) {}

  /** All lines of the lesson that has this line, in their order. Empty when the line is gone. */
  listLessonLines(blockId: string, language: MeaningLanguage): LessonLine[] {
    const { table, text } = LINE_TEXTS[language];
    return this.database
      .prepare(
        `
          SELECT blocks.id AS blockId, blocks.korean, texts.${text} AS text
          FROM content_blocks AS blocks
          LEFT JOIN ${table} AS texts
            ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          WHERE blocks.content_item_id = (SELECT content_item_id FROM content_blocks WHERE id = ?)
          ORDER BY blocks.sentence_ordinal
        `,
      )
      .all(blockId) as LessonLine[];
  }

  /** A line that was edited or deleted in the meantime is left out. */
  save(lines: LineText[], language: MeaningLanguage, modelId: string): void {
    const { table, text } = LINE_TEXTS[language];
    const save = this.database.prepare(
      `
        INSERT OR REPLACE INTO ${table} (block_id, korean, ${text}, model_id, created_at)
        SELECT id, korean, @text, @modelId, @createdAt FROM content_blocks
        WHERE id = @blockId AND korean = @korean
      `,
    );
    const createdAt = Date.now();
    this.database.transaction(() => lines.forEach((line) => save.run({ ...line, modelId, createdAt })))();
  }
}
