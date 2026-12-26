import type Database from "better-sqlite3";

import type { LineEnglish } from "@sona/domain/content/line-english";

/** A line of a lesson, with its English when there is one for this Korean. */
export interface LessonLine {
  blockId: string;
  korean: string;
  english: string | null;
}

export class SqliteLineEnglishRepository {
  constructor(private readonly database: Database.Database) {}

  /** All lines of the lesson that has this line, in their order. Empty when the line is gone. */
  listLessonLines(blockId: string): LessonLine[] {
    return this.database
      .prepare(
        `
          SELECT blocks.id AS blockId, blocks.korean, line_english.english
          FROM content_blocks AS blocks
          LEFT JOIN line_english
            ON line_english.block_id = blocks.id AND line_english.korean = blocks.korean
          WHERE blocks.content_item_id = (SELECT content_item_id FROM content_blocks WHERE id = ?)
          ORDER BY blocks.sentence_ordinal
        `,
      )
      .all(blockId) as LessonLine[];
  }

  /** A line that was edited or deleted in the meantime is left out. */
  save(lines: LineEnglish[], modelId: string): void {
    const save = this.database.prepare(
      `
        INSERT OR REPLACE INTO line_english (block_id, korean, english, model_id, created_at)
        SELECT id, korean, @english, @modelId, @createdAt FROM content_blocks
        WHERE id = @blockId AND korean = @korean
      `,
    );
    const createdAt = Date.now();
    this.database.transaction(() => lines.forEach((line) => save.run({ ...line, modelId, createdAt })))();
  }
}
