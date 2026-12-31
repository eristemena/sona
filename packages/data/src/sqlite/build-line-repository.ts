import type Database from "better-sqlite3";

import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import { LINE_TEXTS } from "./line-text-repository.js";

export interface HeardLine {
  blockId: string;
  contentItemId: string;
  lessonTitle: string;
  korean: string;
  translation: string | null;
}

export class SqliteBuildLineRepository {
  constructor(private readonly database: Database.Database) {}

  /** This line, also when nobody heard it. Null when it is gone. */
  findLine(blockId: string, language: MeaningLanguage): HeardLine | null {
    const { table, text } = LINE_TEXTS[language];
    const row = this.database
      .prepare(
        `
          SELECT blocks.id AS blockId, blocks.content_item_id AS contentItemId, items.title AS lessonTitle,
            blocks.korean, texts.${text} AS translation
          FROM content_blocks AS blocks
          JOIN content_library_items AS items ON items.id = blocks.content_item_id
          LEFT JOIN ${table} AS texts
            ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          WHERE blocks.id = ?
        `,
      )
      .get(blockId) as HeardLine | undefined;
    return row ?? null;
  }

  /** The lines that the voice said in a lesson: first the ones with a translation in this language, then the ones that were heard last. */
  listHeardLines(language: MeaningLanguage): HeardLine[] {
    const { table, text } = LINE_TEXTS[language];
    return this.database
      .prepare(
        `
          SELECT blocks.id AS blockId, blocks.content_item_id AS contentItemId, items.title AS lessonTitle,
            blocks.korean, texts.${text} AS translation
          FROM (SELECT block_id, MAX(seen_at) AS heard_at FROM exposure_log GROUP BY block_id) AS heard
          JOIN content_blocks AS blocks ON blocks.id = heard.block_id
          JOIN content_library_items AS items ON items.id = blocks.content_item_id
          LEFT JOIN ${table} AS texts
            ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          ORDER BY texts.${text} IS NULL, heard.heard_at DESC, blocks.id
        `,
      )
      .all() as HeardLine[];
  }
}
