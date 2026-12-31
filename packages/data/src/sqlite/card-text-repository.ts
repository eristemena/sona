import type Database from "better-sqlite3";

import {
  hasMeaning,
  partsOf,
  type CardSides,
  type CardTexts,
  type CardToWrite,
  type SavedCardTexts,
} from "@sona/domain/content/card-texts";
import { otherLanguage, type MeaningLanguage } from "@sona/domain/content/meaning-language";
import type { ReviewCardRecord, UpdateReviewCardDetailsInput } from "@sona/domain/content/review-card";

import type { SqliteContentLibraryRepository } from "./content-library-repository.js";
import { LINE_TEXTS } from "./line-text-repository.js";

export interface MissingCard extends CardToWrite {
  id: string;
}

export interface CardCount {
  all: number;
  /** The cards without a meaning in this language. */
  missing: Record<MeaningLanguage, number>;
  /** The cards without a meaning in any language. */
  empty: number;
}

interface CardRow {
  id: string;
  word: string;
  sentence: string | null;
  en: string;
  id_texts: string;
}

const NO_TEXTS: SavedCardTexts = {
  meaning: null,
  grammarPattern: null,
  grammarDetails: null,
  sentenceTranslation: null,
};

/** Without its own translation, a card has the one of its line, when that was made from the sentence of the card. */
const textsOf = (table: string, language: MeaningLanguage) => `json_object(
  'meaning', ${table}.meaning,
  'grammarPattern', ${table}.grammar_pattern,
  'grammarDetails', ${table}.grammar_details,
  'sentenceTranslation', COALESCE(
    NULLIF(TRIM(${table}.sentence_translation), ''),
    (
      SELECT lines.${LINE_TEXTS[language].text} FROM ${LINE_TEXTS[language].table} AS lines
      WHERE lines.block_id = cards.source_block_id AND lines.korean = cards.sentence_context
    )
  )
)`;

const CARDS = `
  SELECT cards.id, cards.surface AS word, cards.sentence_context AS sentence,
    ${textsOf("cards", "en")} AS en, ${textsOf("indonesian", "id")} AS id_texts
  FROM review_cards AS cards
  LEFT JOIN card_indonesian AS indonesian ON indonesian.review_card_id = cards.id
`;

/**
 * Only the texts of cards, in both languages. English is in `review_cards`, Indonesian in its own table. A saved card
 * never gets the Indonesian: a rating writes the whole card back, and the English would be gone.
 */
export class SqliteCardTextRepository {
  constructor(
    private readonly database: Database.Database,
    private readonly content: Pick<SqliteContentLibraryRepository, "saveReviewCard" | "updateReviewCardDetails">,
  ) {}

  find(reviewCardIds: string[]): Map<string, CardSides> {
    const rows = this.database
      .prepare(`${CARDS} WHERE cards.id IN (SELECT value FROM json_each(?))`)
      .all(JSON.stringify(reviewCardIds)) as CardRow[];
    return new Map(rows.map((row) => [row.id, readSides(row)]));
  }

  /** The cards without a meaning in this language, the oldest first. Also the waiting and the known ones. */
  listMissing(language: MeaningLanguage): MissingCard[] {
    const rows = this.database.prepare(`${CARDS} ORDER BY cards.created_at, cards.id`).all() as CardRow[];
    return rows.flatMap((row) => {
      const sides = readSides(row);
      const other = sides[otherLanguage(language)];
      return hasMeaning(sides[language])
        ? []
        : [
            {
              id: row.id,
              word: row.word,
              sentence: sentenceOf(row.sentence),
              otherMeaning: hasMeaning(other) ? other.meaning : null,
              parts: partsOf(hasMeaning(other) ? other : null, otherLanguage(language)),
            },
          ];
    });
  }

  count(): CardCount {
    const rows = (this.database.prepare(CARDS).all() as CardRow[]).map(readSides);
    const without = (language: MeaningLanguage) => rows.filter((sides) => !hasMeaning(sides[language]));
    return {
      all: rows.length,
      missing: { en: without("en").length, id: without("id").length },
      empty: without("en").filter(({ id }) => !hasMeaning(id)).length,
    };
  }

  /**
   * The texts of Claude, only for a card that still has no meaning. Another text that is there stays. `sentence` is the one
   * that Claude got: when the card has another one now, its translation is left out.
   */
  fill(
    language: MeaningLanguage,
    cards: Array<{ id: string; sentence: string | null; texts: CardTexts }>,
    modelId: string,
  ): void {
    const save = this.database.prepare(FILL[language]);
    const findSentence = this.database.prepare("SELECT sentence_context FROM review_cards WHERE id = ?").pluck();
    const now = Date.now();
    this.database.transaction(() => {
      for (const { id, sentence, texts } of cards) {
        const isSameSentence = sentenceOf(findSentence.get(id) as string | null | undefined) === sentence;
        const sentenceTranslation = isSameSentence ? texts.sentenceTranslation : null;
        save.run({ id, ...texts, sentenceTranslation, modelId, now });
      }
    })();
  }

  /** The form of the learner. It writes only this language. False when the card is gone. */
  edit(language: MeaningLanguage, input: UpdateReviewCardDetailsInput, now: number): boolean {
    if (language === "en") {
      return this.content.updateReviewCardDetails(input, now);
    }
    const { grammarDetails, grammarPattern, meaning, reviewCardId } = input;
    return (
      this.database
        .prepare(
          `
            INSERT INTO card_indonesian
              (review_card_id, meaning, grammar_pattern, grammar_details, written_by, created_at, updated_at)
            SELECT id, @meaning, @grammarPattern, @grammarDetails, 'owner', @now, @now FROM review_cards
            WHERE id = @reviewCardId
            ON CONFLICT(review_card_id) DO UPDATE SET
              meaning = excluded.meaning,
              grammar_pattern = excluded.grammar_pattern,
              grammar_details = excluded.grammar_details,
              written_by = 'owner',
              model_id = NULL,
              updated_at = excluded.updated_at
          `,
        )
        .run({ grammarDetails, grammarPattern, meaning, reviewCardId, now }).changes > 0
    );
  }

  /** A new card. Its texts are in this language, and the other side stays empty. All of it, or nothing. */
  add(card: ReviewCardRecord, language: MeaningLanguage): void {
    if (language === "en") {
      this.content.saveReviewCard(card);
      return;
    }
    const { grammarDetails, grammarPattern, meaning, sentenceTranslation } = card;
    this.database.transaction(() => {
      this.content.saveReviewCard({ ...card, ...NO_TEXTS });
      if (hasMeaning(card)) {
        this.database
          .prepare(FILL.id)
          .run({ id: card.id, meaning, grammarPattern, grammarDetails, sentenceTranslation, modelId: null, now: card.createdAt });
      }
    })();
  }
}

const sentenceOf = (sentence: string | null | undefined) => sentence?.trim() || null;

const isEmpty = (column: string) => `TRIM(COALESCE(${column}, '')) = ''`;
const keep = (table: string, column: string, value: string) =>
  `${column} = CASE WHEN ${isEmpty(`${table}.${column}`)} THEN ${value} ELSE ${table}.${column} END`;

const FILL: Record<MeaningLanguage, string> = {
  en: `
    UPDATE review_cards SET
      meaning = @meaning,
      ${keep("review_cards", "grammar_pattern", "@grammarPattern")},
      ${keep("review_cards", "grammar_details", "@grammarDetails")},
      ${keep("review_cards", "sentence_translation", "@sentenceTranslation")},
      updated_at = @now
    WHERE id = @id AND ${isEmpty("meaning")}
  `,
  id: `
    INSERT INTO card_indonesian
      (review_card_id, meaning, grammar_pattern, grammar_details, sentence_translation, written_by, model_id, created_at, updated_at)
    SELECT id, @meaning, @grammarPattern, @grammarDetails, @sentenceTranslation, 'claude', @modelId, @now, @now
    FROM review_cards WHERE id = @id
    ON CONFLICT(review_card_id) DO UPDATE SET
      meaning = excluded.meaning,
      ${keep("card_indonesian", "grammar_pattern", "excluded.grammar_pattern")},
      ${keep("card_indonesian", "grammar_details", "excluded.grammar_details")},
      ${keep("card_indonesian", "sentence_translation", "excluded.sentence_translation")},
      written_by = 'claude',
      model_id = excluded.model_id,
      updated_at = excluded.updated_at
    WHERE ${isEmpty("card_indonesian.meaning")}
  `,
};

const readSides = (row: CardRow): CardSides => ({
  en: JSON.parse(row.en) as SavedCardTexts,
  id: JSON.parse(row.id_texts) as SavedCardTexts,
});
