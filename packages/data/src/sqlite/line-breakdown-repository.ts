import type Database from "better-sqlite3";

import {
  BREAKDOWN_FORM,
  type Breakdown,
  type BreakdownResult,
  type LineToBreakDown,
  type ShownBreakdown,
} from "@sona/domain/content/breakdown";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

import { LINE_TEXTS } from "./line-text-repository.js";

/** A line as it is now. */
export interface FoundLine extends Omit<LineToBreakDown, "meaning"> {
  contentItemId: string;
  /** The saved one of this Korean, or null. */
  meaning: string | null;
  /** The newest one that was made in this lesson from this Korean and this meaning, or null. */
  breakdown: ShownBreakdown | null;
}

interface FoundRow {
  id: string;
  korean: string;
  meaning: string | null;
  isGood: 0 | 1 | null;
  content: string | null;
}

/** So many lines before and after go along, only to read. */
const LINES_BEFORE = 2;
const LINES_AFTER = 1;

/**
 * The lines of a lesson, each with its meaning and with the breakdown that belongs to both. Equal lines share it, so the
 * chorus of a song is paid once. It counts by what it was made from, not by what its own line says now.
 */
function listLines(
  database: Database.Database,
  contentItemId: string,
  language: MeaningLanguage,
): FoundRow[] {
  const { table, text } = LINE_TEXTS[language];
  return database
    .prepare(
      `
        WITH saved AS (
          SELECT rows.korean, rows.meaning, rows.is_good, rows.content,
            -- Two in the same millisecond: the last one that was written has the highest rowid.
            ROW_NUMBER() OVER (
              PARTITION BY rows.korean, rows.meaning ORDER BY rows.created_at DESC, rows.rowid DESC
            ) AS place
          FROM line_breakdowns AS rows
          JOIN content_blocks AS owners ON owners.id = rows.block_id
          WHERE owners.content_item_id = @contentItemId AND rows.language = @language AND rows.form = @form
        )
        SELECT blocks.id, blocks.korean, texts.${text} AS meaning, saved.is_good AS isGood, saved.content
        FROM content_blocks AS blocks
        LEFT JOIN ${table} AS texts
          ON texts.block_id = blocks.id AND texts.korean = blocks.korean
        LEFT JOIN saved
          ON saved.place = 1 AND saved.korean = blocks.korean AND saved.meaning = texts.${text}
        WHERE blocks.content_item_id = @contentItemId
        ORDER BY blocks.sentence_ordinal
      `,
    )
    .all({ contentItemId, language, form: BREAKDOWN_FORM }) as FoundRow[];
}

function readBreakdown({ content, isGood }: FoundRow): ShownBreakdown | null {
  if (isGood === null) {
    return null;
  }
  if (!isGood) {
    return "nothing";
  }
  try {
    return JSON.parse(content!) as Breakdown | null;
  } catch {
    // It counts as missing, and the next tap makes a new one.
    return null;
  }
}

export class SqliteLineBreakdownRepository {
  constructor(private readonly database: Database.Database) {}

  /** Null when the line is gone. */
  find(blockId: string, language: MeaningLanguage): FoundLine | null {
    const contentItemId = this.database
      .prepare("SELECT content_item_id FROM content_blocks WHERE id = ?")
      .pluck()
      .get(blockId) as string | undefined;
    if (contentItemId === undefined) {
      return null;
    }
    const lines = listLines(this.database, contentItemId, language);
    const place = lines.findIndex(({ id }) => id === blockId);
    const line = lines[place];
    if (!line) {
      return null;
    }
    const koreanOf = (from: number, to: number) => lines.slice(Math.max(0, from), to).map(({ korean }) => korean);
    return {
      contentItemId,
      korean: line.korean,
      meaning: line.meaning,
      before: koreanOf(place - LINES_BEFORE, place),
      after: koreanOf(place + 1, place + 1 + LINES_AFTER),
      breakdown: readBreakdown(line),
    };
  }

  /** The saved breakdowns of a lesson, by the id of their line. */
  listOfLesson(contentItemId: string, language: MeaningLanguage): Map<string, ShownBreakdown> {
    return new Map(
      listLines(this.database, contentItemId, language).flatMap((line) => {
        const breakdown = readBreakdown(line);
        return breakdown ? [[line.id, breakdown] as const] : [];
      }),
    );
  }

  /** Writes only when the line still has this Korean and this meaning, and says if it did. All in one step, so nothing can change in between. */
  save(
    blockId: string,
    { korean, meaning }: Pick<LineToBreakDown, "korean" | "meaning">,
    language: MeaningLanguage,
    result: BreakdownResult,
    modelId: string,
  ): boolean {
    const { table, text } = LINE_TEXTS[language];
    const { changes } = this.database
      .prepare(
        `
          INSERT OR REPLACE INTO line_breakdowns
            (block_id, language, korean, meaning, is_good, is_for_exercise, content, form, model_id, created_at)
          SELECT blocks.id, @language, blocks.korean, texts.${text}, @isGood, @isForExercise, @content, @form, @modelId, @createdAt
          FROM content_blocks AS blocks
          JOIN ${table} AS texts ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          WHERE blocks.id = @blockId AND blocks.korean = @korean AND texts.${text} = @meaning
        `,
      )
      .run({
        blockId,
        language,
        korean,
        meaning,
        isGood: Number(result.isGood),
        isForExercise: Number(result.isGood && result.isForExercise),
        content: result.isGood ? JSON.stringify(result.breakdown) : null,
        form: BREAKDOWN_FORM,
        modelId,
        createdAt: Date.now(),
      });
    return changes > 0;
  }
}
