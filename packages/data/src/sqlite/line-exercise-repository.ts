import { randomUUID } from "node:crypto";

import type Database from "better-sqlite3";

import { BREAKDOWN_FORM } from "@sona/domain/content/breakdown";
import { EXERCISE_FORM, type LineToPrepare } from "@sona/domain/content/exercise";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import { LINE_TEXTS } from "./line-text-repository.js";

/** What Claude wrote. Nothing in it is checked. */
export interface SavedAnswer {
  id: string;
  answer: unknown;
  tries: number;
  createdAt: number;
}

/** A heard line of now. */
export interface HeardMeaning extends LineToPrepare {
  blockId: string;
  /** Of this Korean and this meaning, also from an equal line. */
  saved: SavedAnswer | null;
}

/** A line as it was when Claude prepared it. The lesson can say something else now. */
export interface PreparedLine extends SavedAnswer, LineToPrepare {
  blockId: string;
  language: MeaningLanguage;
  contentItemId: string;
  lessonTitle: string;
}

interface AnswerRow {
  id: string | null;
  answer: string | null;
  tries: number | null;
  createdAt: number | null;
}

export class SqliteLineExerciseRepository {
  constructor(private readonly database: Database.Database) {}

  /**
   * The lines that the voice said in a lesson that is no song, and that have a meaning in this language. A line that a
   * breakdown keeps out of exercises is not there.
   */
  listLines(language: MeaningLanguage): HeardMeaning[] {
    const { table, text } = LINE_TEXTS[language];
    return this.database
      .prepare<object, AnswerRow & LineToPrepare & { blockId: string }>(
        `
          WITH prepared AS (
            SELECT id, korean, meaning, answer, tries, created_at,
              ROW_NUMBER() OVER (PARTITION BY korean, meaning ORDER BY tries DESC, created_at DESC, rowid DESC) AS place
            FROM line_exercises
            WHERE language = @language AND form = @form
          )
          SELECT blocks.id AS blockId, blocks.korean, texts.${text} AS meaning, prepared.id, prepared.answer, prepared.tries,
            prepared.created_at AS createdAt
          FROM content_blocks AS blocks
          JOIN content_library_items AS items ON items.id = blocks.content_item_id AND items.is_song = 0
          JOIN ${table} AS texts ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          LEFT JOIN prepared
            ON prepared.place = 1 AND prepared.korean = blocks.korean AND prepared.meaning = texts.${text}
          WHERE EXISTS (SELECT 1 FROM exposure_log WHERE exposure_log.block_id = blocks.id)
            AND NOT EXISTS (
              SELECT 1 FROM line_breakdowns AS breakdowns
              WHERE breakdowns.korean = blocks.korean AND breakdowns.meaning = texts.${text}
                AND breakdowns.language = @language AND breakdowns.form = @breakdownForm
                AND breakdowns.is_good = 1 AND breakdowns.is_for_exercise = 0
            )
          ORDER BY blocks.id
        `,
      )
      .all({ language, form: EXERCISE_FORM, breakdownForm: BREAKDOWN_FORM })
      .map(({ answer, blockId, createdAt, id, korean, meaning, tries }) => ({
        blockId,
        korean,
        meaning,
        saved: id === null ? null : { id, answer: readJson(answer!), tries: tries!, createdAt: createdAt! },
      }));
  }

  /** Null when the line is gone, or when a newer answer took its place. */
  find(id: string): PreparedLine | null {
    const row = this.database
      .prepare(
        `
          SELECT saved.id, saved.block_id AS blockId, saved.language, saved.korean, saved.meaning, saved.answer, saved.tries,
            saved.created_at AS createdAt,
            items.id AS contentItemId, items.title AS lessonTitle
          FROM line_exercises AS saved
          JOIN content_blocks AS blocks ON blocks.id = saved.block_id
          JOIN content_library_items AS items ON items.id = blocks.content_item_id
          WHERE saved.id = ? AND saved.form = ?
        `,
      )
      .get(id, EXERCISE_FORM) as (Omit<PreparedLine, "answer"> & { answer: string }) | undefined;
    return row ? { ...row, answer: readJson(row.answer) } : null;
  }

  /** Writes only when the line still has this Korean and this meaning. All in one step, so nothing can change in between. */
  save(
    { blockId, korean, meaning }: LineToPrepare & { blockId: string },
    language: MeaningLanguage,
    { answer, modelId, tries }: { answer: unknown; modelId: string; tries: number },
  ): void {
    const { table, text } = LINE_TEXTS[language];
    this.database
      .prepare(
        `
          INSERT OR REPLACE INTO line_exercises
            (id, block_id, language, korean, meaning, answer, form, tries, model_id, created_at)
          SELECT @id, blocks.id, @language, blocks.korean, texts.${text}, @answer, @form, @tries, @modelId, @createdAt
          FROM content_blocks AS blocks
          JOIN ${table} AS texts ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          WHERE blocks.id = @blockId AND blocks.korean = @korean AND texts.${text} = @meaning
        `,
      )
      .run({
        id: randomUUID(),
        blockId,
        language,
        korean,
        meaning,
        answer: JSON.stringify(answer),
        form: EXERCISE_FORM,
        tries,
        modelId,
        createdAt: Date.now(),
      });
  }

  /** Claude was asked again, and the answer from before stays. */
  countTry({ id, tries }: SavedAnswer): void {
    this.database.prepare("UPDATE line_exercises SET tries = ? WHERE id = ?").run(tries + 1, id);
  }
}

/** Something that cannot be read does not pass the checks. */
function readJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}
