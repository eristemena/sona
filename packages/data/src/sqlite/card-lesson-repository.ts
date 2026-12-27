import type Database from "better-sqlite3";

import type { CardLessonState, ReviewedCard } from "@sona/domain/content/card-lesson";
import type { SaveContentSuccess } from "@sona/domain/contracts/content-library";

import type { SaveContentDraft, SqliteContentLibraryRepository } from "./content-library-repository.js";

const STATE_KEY = "cards.lesson";

export interface CardLessonDraft {
  draft: SaveContentDraft;
  /** The place in this list, from 1, is the number of the word. */
  words: Array<{ word: string; reviewCardId: string }>;
  marks: Array<{ blockId: string; word: string; position: number }>;
}

/** What a lesson from cards needs from the database. */
export class SqliteCardLessonRepository {
  constructor(
    private readonly database: Database.Database,
    private readonly content: Pick<SqliteContentLibraryRepository, "saveContent">,
  ) {}

  /** Active cards with their last rating, and with their English. */
  listReviewedCards(): ReviewedCard[] {
    return this.database
      .prepare(
        `
          SELECT
            cards.id AS reviewCardId,
            cards.surface AS word,
            cards.meaning,
            'en' AS language,
            events.rating AS lastRating,
            events.reviewed_at AS lastReviewedAt
          FROM review_cards AS cards
          INNER JOIN review_events AS events ON events.rowid = (
            SELECT rowid FROM review_events
            WHERE review_card_id = cards.id
            ORDER BY reviewed_at DESC, rowid DESC
            LIMIT 1
          )
          WHERE cards.activation_state = 'active'
        `,
      )
      .all() as ReviewedCard[];
  }

  /** 0 when no round had an end yet. Then all ratings are of this round. */
  getLastRoundStart(): number {
    return (
      (this.database
        .prepare("SELECT started_at FROM study_sessions ORDER BY ended_at DESC, rowid DESC LIMIT 1")
        .pluck()
        .get() as number | undefined) ?? 0
    );
  }

  listKnownWords(limit: number): string[] {
    return this.database
      .prepare("SELECT surface FROM known_words ORDER BY updated_at DESC, canonical_form LIMIT ?")
      .pluck()
      .all(limit) as string[];
  }

  /** The words that the learner saw most often in lessons. */
  listOftenSeenWords(limit: number): string[] {
    return this.database
      .prepare("SELECT token FROM exposure_log GROUP BY token ORDER BY COUNT(*) DESC, token LIMIT ?")
      .pluck()
      .all(limit) as string[];
  }

  /** The lesson with its card words, or nothing. */
  saveLesson({ draft, marks, words }: CardLessonDraft): SaveContentSuccess["item"] {
    return this.database.transaction(() => {
      const saved = this.content.saveContent({ ...draft, confirmDuplicate: true });
      if (!saved.ok) {
        throw new Error(saved.message);
      }

      const insertWord = this.database.prepare(
        // The card can be deleted while the lesson was made.
        `INSERT INTO lesson_card_words (content_item_id, position, card_word, review_card_id)
         VALUES (?, ?, ?, (SELECT id FROM review_cards WHERE id = ?))`,
      );
      words.forEach(({ reviewCardId, word }, index) => insertWord.run(saved.item.id, index + 1, word, reviewCardId));

      const insertMark = this.database.prepare(
        "INSERT INTO lesson_card_marks (block_id, word, content_item_id, position) VALUES (?, ?, ?, ?)",
      );
      marks.forEach(({ blockId, position, word }) => insertMark.run(blockId, word, saved.item.id, position));
      return saved.item;
    })();
  }

  getState(): CardLessonState {
    const value = this.database.prepare("SELECT value_json FROM settings WHERE key = ?").pluck().get(STATE_KEY);
    return value ? (JSON.parse(value as string) as CardLessonState) : { status: "none" };
  }

  saveState(state: CardLessonState): void {
    this.database
      .prepare(
        `INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
      )
      .run(STATE_KEY, JSON.stringify(state), new Date().toISOString());
  }
}
