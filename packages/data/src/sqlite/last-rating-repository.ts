import type Database from "better-sqlite3";

/** Why a rating cannot be taken back. */
export type UndoRefusal = "gone" | "known" | "rated-again";

interface UndoRatingInput {
  reviewCardId: string;
  ratingId: string;
  /** How many cards without a review can be active. */
  newCardLimit: number;
  now: number;
}

/** All that a rating changes on a card. Its texts are not in it. */
const NUMBERS = [
  "fsrs_state",
  "due_at",
  "stability",
  "difficulty",
  "elapsed_days",
  "scheduled_days",
  "reps",
  "lapses",
  "last_review_at",
];
const areSame = NUMBERS.map((name) => `cards.${name} IS last.${name}`).join(" AND ");

/** The last rating of each card, and how it is taken back. */
export class SqliteLastRatingRepository {
  constructor(private readonly database: Database.Database) {}

  /** Before the card gets its new numbers, in the same step. */
  remember(rating: { reviewCardId: string; ratingId: string; studySessionId: string | null }): void {
    this.database
      .prepare(
        `INSERT OR REPLACE INTO last_ratings (review_card_id, review_event_id, study_session_id, ${NUMBERS.join(", ")})
         SELECT id, @ratingId, @studySessionId, ${NUMBERS.join(", ")} FROM review_cards WHERE id = @reviewCardId`,
      )
      .run(rating);
  }

  /** All of it, or nothing. Null when it is done, also when it was done before. */
  undo({ newCardLimit, now, ratingId, reviewCardId }: UndoRatingInput): UndoRefusal | null {
    return this.database.transaction((): UndoRefusal | null => {
      const card = this.database
        .prepare(
          `
            SELECT
              cards.activation_state AS activationState,
              last.study_session_id AS studySessionId,
              last.is_undone AS isUndone,
              ${areSame} AS hasOldNumbers,
              (
                SELECT id FROM review_events WHERE review_card_id = cards.id
                ORDER BY reviewed_at DESC, rowid DESC LIMIT 1
              ) AS newestRatingId
            FROM review_cards AS cards
            LEFT JOIN last_ratings AS last ON last.review_card_id = cards.id AND last.review_event_id = @ratingId
            WHERE cards.id = @reviewCardId
          `,
        )
        .get({ ratingId, reviewCardId }) as
        | {
            activationState: string;
            studySessionId: string | null;
            /** Null when the last rating is another one. */
            isUndone: 0 | 1 | null;
            hasOldNumbers: 0 | 1;
            newestRatingId: string | null;
          }
        | undefined;

      if (!card) {
        return "gone";
      }
      if (card.activationState === "known") {
        return "known";
      }
      if (card.isUndone === 1 && card.hasOldNumbers) {
        return null;
      }
      // The version before saves a rating without a row in last_ratings.
      if (card.isUndone !== 0 || card.newestRatingId !== ratingId) {
        return "rated-again";
      }

      this.database
        .prepare(
          `UPDATE review_cards SET (${NUMBERS.join(", ")}) =
             (SELECT ${NUMBERS.join(", ")} FROM last_ratings WHERE review_card_id = review_cards.id), updated_at = ?
           WHERE id = ?`,
        )
        .run(now, reviewCardId);
      this.takeFromStudyDay(ratingId);
      this.database.prepare("DELETE FROM review_events WHERE id = ?").run(ratingId);
      this.database.prepare("DELETE FROM study_sessions WHERE id = ?").run(card.studySessionId);
      this.giveBackPlace(reviewCardId, newCardLimit, now);
      this.database.prepare("UPDATE last_ratings SET is_undone = 1 WHERE review_card_id = ?").run(reviewCardId);
      return null;
    })();
  }

  /** A day without a count is from before the counting, and stays. */
  private takeFromStudyDay(ratingId: string): void {
    const day = "(SELECT date(reviewed_at / 1000, 'unixepoch', 'localtime') FROM review_events WHERE id = ?)";
    this.database.prepare(`UPDATE study_days SET ratings = ratings - 1 WHERE study_date = ${day}`).run(ratingId);
    this.database.prepare(`DELETE FROM study_days WHERE study_date = ${day} AND ratings <= 0`).run(ratingId);
  }

  /** The rating of a new card can have started a waiting one. With too many new cards, the last one to start waits again. */
  private giveBackPlace(reviewCardId: string, newCardLimit: number, now: number): void {
    this.database
      .prepare(
        `
          UPDATE review_cards
          SET activation_state = 'deferred', due_at = created_at, updated_at = @now
          WHERE id = (
            SELECT id FROM review_cards
            WHERE activation_state = 'active' AND reps = 0 AND id <> @reviewCardId
            -- A card is due when it starts.
            ORDER BY due_at DESC, created_at DESC, rowid DESC
            LIMIT 1
          )
          AND (SELECT activation_state = 'active' AND reps = 0 FROM review_cards WHERE id = @reviewCardId)
          AND (SELECT COUNT(*) FROM review_cards WHERE activation_state = 'active' AND reps = 0) > @newCardLimit
        `,
      )
      .run({ newCardLimit, now, reviewCardId });
  }
}
