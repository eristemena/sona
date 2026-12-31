import type Database from "better-sqlite3";

export interface SavedListenRound {
  id: string;
  /** Some of them can be changed or gone now. */
  lines: Array<{ blockId: string; korean: string }>;
  /** How many lines are behind the learner. */
  place: number;
  /** The learner saw the line at this place. */
  isShown: boolean;
}

/** There is one round. It stays after its end, so the next one can take other lines. */
export class SqliteListenRoundRepository {
  constructor(private readonly database: Database.Database) {}

  find(): SavedListenRound | null {
    const row = this.database.prepare("SELECT id, lines, place, is_shown AS isShown FROM listen_rounds").get() as
      | { id: string; lines: string; place: number; isShown: 0 | 1 }
      | undefined;
    return row ? { ...row, lines: JSON.parse(row.lines), isShown: row.isShown === 1 } : null;
  }

  start({ id, lines, startedAt }: Pick<SavedListenRound, "id" | "lines"> & { startedAt: number }): void {
    this.database
      .prepare("INSERT OR REPLACE INTO listen_rounds (number, id, lines, place, is_shown, started_at) VALUES (1, ?, ?, 0, 0, ?)")
      .run(id, JSON.stringify(lines.map(({ blockId, korean }) => ({ blockId, korean }))), startedAt);
  }

  /** Only forward: a step can arrive late, or come from a device that is behind. */
  goTo(id: string, place: number, isShown: boolean): void {
    this.database
      .prepare(
        `UPDATE listen_rounds SET place = @place, is_shown = @isShown
         WHERE id = @id AND (place < @place OR (place = @place AND is_shown < @isShown))`,
      )
      .run({ id, place, isShown: Number(isShown) });
  }
}
