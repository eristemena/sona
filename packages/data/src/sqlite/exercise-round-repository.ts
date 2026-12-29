import type Database from "better-sqlite3";

import type { CheckedPieces } from "@sona/domain/content/exercise";
import type { MeaningLanguage } from "@sona/domain/content/meaning-language";

export interface SavedRound {
  id: string;
  language: MeaningLanguage;
  /** Of the prepared lines. Some of them can be gone now. */
  lineIds: string[];
  /** How many lines are behind the learner. */
  place: number;
  checked: CheckedPieces | null;
  startedAt: number;
}

interface RoundRow extends Omit<SavedRound, "lineIds" | "checked"> {
  lineIds: string;
  checked: string | null;
}

const COLUMNS = "id, language, line_ids AS lineIds, place, checked, started_at AS startedAt";

/** One round for each language. It stays after its end, so the next one can take other lines. */
export class SqliteExerciseRoundRepository {
  constructor(private readonly database: Database.Database) {}

  findLast(language: MeaningLanguage): SavedRound | null {
    return this.read("language", language);
  }

  find(id: string): SavedRound | null {
    return this.read("id", id);
  }

  start({ id, language, lineIds, startedAt }: Pick<SavedRound, "id" | "language" | "lineIds" | "startedAt">): void {
    this.database
      .prepare(
        "INSERT OR REPLACE INTO exercise_rounds (language, id, line_ids, place, checked, started_at) VALUES (?, ?, ?, 0, NULL, ?)",
      )
      .run(language, id, JSON.stringify(lineIds), startedAt);
  }

  savePlace(id: string, place: number, checked: CheckedPieces | null): void {
    this.database
      .prepare("UPDATE exercise_rounds SET place = ?, checked = ? WHERE id = ?")
      .run(place, checked && JSON.stringify(checked), id);
  }

  private read(column: "id" | "language", value: string): SavedRound | null {
    const row = this.database.prepare(`SELECT ${COLUMNS} FROM exercise_rounds WHERE ${column} = ?`).get(value) as RoundRow | undefined;
    return row
      ? { ...row, lineIds: JSON.parse(row.lineIds), checked: row.checked === null ? null : JSON.parse(row.checked) }
      : null;
  }
}
