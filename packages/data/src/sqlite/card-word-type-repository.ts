import type Database from "better-sqlite3";

import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import { isWordKind, type WordType } from "@sona/domain/content/word-type";

interface CardWordTypeRow {
  id: string;
  kind: string;
  basicForm: string;
  en: string | null;
  indonesian: string | null;
}

/** The kind and the basic form are the same in both languages. */
export type CardWordType = Omit<WordType, "meaning"> & { meanings: Record<MeaningLanguage, string | null> };

/** The kind of the word on a card, and its basic form. Apart from the card, because a rating writes the whole card back. */
export class SqliteCardWordTypeRepository {
  constructor(private readonly database: Database.Database) {}

  find(reviewCardIds: string[]): Map<string, CardWordType> {
    const rows = this.database
      .prepare(
        `
          SELECT review_card_id AS id, kind, basic_form AS basicForm, meaning_en AS en, meaning_id AS indonesian
          FROM card_word_types WHERE review_card_id IN (SELECT value FROM json_each(?))
        `,
      )
      .all(JSON.stringify(reviewCardIds)) as CardWordTypeRow[];
    return new Map(
      rows.flatMap(({ basicForm, en, id, indonesian, kind }) =>
        isWordKind(kind) ? [[id, { kind, basicForm, meanings: { en, id: indonesian } }]] : [],
      ),
    );
  }

  /** Puts it on the card of this word in this sentence, if there is one. What a card has stays: only a missing meaning comes. */
  fill(
    word: { surface: string; sentenceContextHash: string },
    { basicForm, kind, meaning }: WordType,
    language: MeaningLanguage,
    now: number,
  ): void {
    const add = (column: string) =>
      `${column} = CASE WHEN basic_form = excluded.basic_form THEN COALESCE(${column}, excluded.${column}) ELSE ${column} END`;
    this.database
      .prepare(
        `
          INSERT INTO card_word_types (review_card_id, kind, basic_form, meaning_en, meaning_id, created_at, updated_at)
          SELECT id, @kind, @basicForm, @en, @id, @now, @now FROM review_cards
          WHERE surface = @surface AND sentence_context_hash = @sentenceContextHash
          ON CONFLICT(review_card_id) DO UPDATE SET ${add("meaning_en")}, ${add("meaning_id")}, updated_at = excluded.updated_at
        `,
      )
      .run({ ...word, kind, basicForm, en: null, id: null, [language]: meaning, now });
  }
}
