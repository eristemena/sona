import type Database from "better-sqlite3";

import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import type { CardToName, NamedCard } from "@sona/domain/content/card-kinds";
import { canHaveWordType, isWordKind, type CardWordType, type WordType } from "@sona/domain/content/word-type";

export interface UnnamedCard extends CardToName {
  id: string;
}

/** In the place of the kind: Claude was asked, and there is no clear one. The card then shows nothing. */
const UNCLEAR = "unclear";

interface CardWordTypeRow {
  id: string;
  kind: string;
  basicForm: string;
  en: string | null;
  indonesian: string | null;
}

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

  countCards(): number {
    return this.database.prepare("SELECT COUNT(*) FROM review_cards").pluck().get() as number;
  }

  /** The cards that nobody asked about, the oldest first. Also the waiting and the known ones. */
  listMissing(): UnnamedCard[] {
    const rows = this.database
      .prepare(
        `
          SELECT cards.id, cards.surface AS word, cards.sentence_context AS sentence,
            cards.meaning AS en, indonesian.meaning AS indonesian
          FROM review_cards AS cards
          LEFT JOIN card_indonesian AS indonesian ON indonesian.review_card_id = cards.id
          WHERE cards.id NOT IN (SELECT review_card_id FROM card_word_types)
          ORDER BY cards.created_at, cards.id
        `,
      )
      .all() as Array<Record<"id" | "word", string> & Record<"sentence" | "en" | "indonesian", string | null>>;
    return rows
      .filter(({ word }) => canHaveWordType(word))
      .map(({ en, id, indonesian, sentence, word }) => ({
        id,
        word,
        sentence: sentence?.trim() || null,
        meanings: { en: en?.trim() || null, id: indonesian?.trim() || null },
      }));
  }

  /** The answers for old cards. A card that got a line in the meantime keeps it. */
  add(cards: Array<{ id: string; type: NamedCard }>, now: number): void {
    const save = this.database.prepare(`${INSERT} WHERE id = @cardId ON CONFLICT(review_card_id) DO NOTHING`);
    this.database.transaction(() =>
      cards.forEach(({ id: cardId, type }) =>
        save.run(
          type === "unclear"
            ? { cardId, ...NO_KIND, now }
            : { cardId, kind: type.kind, basicForm: type.basicForm, ...type.meanings, now },
        ),
      ),
    )();
  }

  /** The word note knows that the kind is not clear. So nobody asks for it again on the card. */
  markUnclear(word: { surface: string; sentenceContextHash: string }, now: number): void {
    this.database.prepare(`${INSERT} ${OF_WORD} ON CONFLICT(review_card_id) DO NOTHING`).run({ ...word, ...NO_KIND, now });
  }

  /**
   * Puts it on the card of this word in this sentence, if there is one. What a card has stays: only a missing meaning
   * comes. A card without a clear kind takes all of it.
   */
  fill(
    word: { surface: string; sentenceContextHash: string },
    { basicForm, kind, meaning }: WordType,
    language: MeaningLanguage,
    now: number,
  ): void {
    const take = (column: string) => `${column} = CASE WHEN kind = '${UNCLEAR}' THEN excluded.${column} ELSE ${column} END`;
    const add = (column: string) =>
      `${column} = CASE WHEN kind = '${UNCLEAR}' OR basic_form = excluded.basic_form THEN COALESCE(${column}, excluded.${column}) ELSE ${column} END`;
    this.database
      .prepare(
        `
          ${INSERT} ${OF_WORD}
          ON CONFLICT(review_card_id) DO UPDATE SET ${take("kind")}, ${take("basic_form")}, ${add("meaning_en")}, ${add("meaning_id")}, updated_at = excluded.updated_at
        `,
      )
      .run({ ...word, kind, basicForm, en: null, id: null, [language]: meaning, now });
  }
}

const INSERT = `
  INSERT INTO card_word_types (review_card_id, kind, basic_form, meaning_en, meaning_id, created_at, updated_at)
  SELECT id, @kind, @basicForm, @en, @id, @now, @now FROM review_cards
`;
const OF_WORD = "WHERE surface = @surface AND sentence_context_hash = @sentenceContextHash";
const NO_KIND = { kind: UNCLEAR, basicForm: "", en: null, id: null };
