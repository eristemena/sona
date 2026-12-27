import type Database from "better-sqlite3";

export interface HeardLine {
  blockId: string;
  contentItemId: string;
  lessonTitle: string;
  korean: string;
  english: string | null;
}

export class SqliteBuildLineRepository {
  constructor(private readonly database: Database.Database) {}

  /** The lines that the voice said in a lesson: first the ones with English, then the ones that were heard last. */
  listHeardLines(): HeardLine[] {
    return this.database
      .prepare(
        `
          SELECT blocks.id AS blockId, blocks.content_item_id AS contentItemId, items.title AS lessonTitle,
            blocks.korean, line_english.english
          FROM (SELECT block_id, MAX(seen_at) AS heard_at FROM exposure_log GROUP BY block_id) AS heard
          JOIN content_blocks AS blocks ON blocks.id = heard.block_id
          JOIN content_library_items AS items ON items.id = blocks.content_item_id
          LEFT JOIN line_english
            ON line_english.block_id = blocks.id AND line_english.korean = blocks.korean
          ORDER BY line_english.english IS NULL, heard.heard_at DESC, blocks.id
        `,
      )
      .all() as HeardLine[];
  }
}
