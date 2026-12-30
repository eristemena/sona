import { createHash } from "node:crypto";

import type Database from "better-sqlite3";

import { findRefusedWords } from "@sona/domain/content/line-tone";

/** About, in dollars. */
const PRICE_OF_LESSON = 0.005;
const PRICE_OF_REST = 0.01;

interface WrongLine {
  blockId: string;
  contentItemId: string;
  ordinal: number;
  korean: string;
  indonesian: string;
  words: string[];
}

/** A line that a person saw, and the words that are wrong in it. If it is not found, the check is not ready. */
export interface ExpectedLine {
  ordinal: number;
  words: string[];
}

/** Only numbers. Nothing in it says what a line is about. */
export interface WrongTone {
  lines: number;
  lessons: number;
  /** Rows that were made from one of these meanings. */
  exercises: number;
  breakdowns: number;
  /** Of the open rounds, how many of their lines have one of these exercises. */
  inOpenRound: number;
  /** The most that it can cost to make all of it again. */
  dollars: number;
  /** The expected line is among them. */
  hasExpected: boolean;
  /** It is another one when a line came, went or changed. */
  fingerprint: string;
}

/** The saved Indonesian of the lines of now that Sona would refuse today. */
function listWrong(database: Database.Database): WrongLine[] {
  const rows = database
    .prepare(
      `
        SELECT blocks.id AS blockId, blocks.content_item_id AS contentItemId, blocks.sentence_ordinal AS ordinal,
          blocks.korean, texts.indonesian
        FROM line_indonesian AS texts
        JOIN content_blocks AS blocks ON blocks.id = texts.block_id AND blocks.korean = texts.korean
        ORDER BY blocks.id
      `,
    )
    .all() as Array<Omit<WrongLine, "words">>;
  return rows.flatMap((row) => {
    const words = findRefusedWords(row.korean, row.indonesian);
    return words.length > 0 ? [{ ...row, words }] : [];
  });
}

/** An exercise keeps its own copy of the meaning. Equal lines share it, so the texts count and not the line. */
function listOf(database: Database.Database, table: "line_exercises" | "line_breakdowns", lines: WrongLine[]): number[] {
  const find = database.prepare(`SELECT rowid FROM ${table} WHERE language = 'id' AND korean = ? AND meaning = ?`).pluck();
  return [...new Set(lines.flatMap(({ indonesian, korean }) => find.all(korean, indonesian) as number[]))];
}

function countInOpenRounds(database: Database.Database, exercises: number[]): number {
  const idOf = database.prepare("SELECT id FROM line_exercises WHERE rowid = ?").pluck();
  const ids = new Set(exercises.map((row) => idOf.get(row)));
  const rounds = database.prepare("SELECT line_ids AS lineIds, place FROM exercise_rounds").all() as Array<{ lineIds: string; place: number }>;
  return rounds
    .map(({ lineIds, place }) => ({ all: JSON.parse(lineIds) as string[], place }))
    .filter(({ all, place }) => place < all.length)
    .reduce((sum, { all }) => sum + all.filter((id) => ids.has(id)).length, 0);
}

/** Changes nothing. */
export function findWrongTone(database: Database.Database, expected: ExpectedLine): WrongTone {
  const lines = listWrong(database);
  const exercises = listOf(database, "line_exercises", lines);
  const breakdowns = listOf(database, "line_breakdowns", lines).length;
  const lessons = new Set(lines.map(({ contentItemId }) => contentItemId)).size;
  return {
    lines: lines.length,
    lessons,
    exercises: exercises.length,
    breakdowns,
    inOpenRound: countInOpenRounds(database, exercises),
    // Each lesson needs one question, and at most a second one.
    dollars: lessons * 2 * PRICE_OF_LESSON + (exercises.length + breakdowns) * PRICE_OF_REST,
    hasExpected: lines.some(
      ({ ordinal, words }) => ordinal === expected.ordinal && expected.words.every((word) => words.includes(word)),
    ),
    fingerprint: createHash("sha256")
      .update(JSON.stringify(lines.map(({ blockId, indonesian, korean }) => [blockId, korean, indonesian])))
      .digest("hex")
      .slice(0, 12),
  };
}

/**
 * Deletes exactly the meanings that were counted, and the exercises that were made from them. The next tap makes them again.
 * All in one step, so nothing can change in between. Breakdowns stay: without their meaning they never show.
 */
export function deleteWrongTone(database: Database.Database, expected: ExpectedLine, fingerprint: string): WrongTone {
  return database
    .transaction(() => {
      const found = findWrongTone(database, expected);
      if (found.fingerprint !== fingerprint) {
        throw new Error("These are not the lines from the count any more. Count again.");
      }
      if (!found.hasExpected) {
        throw new Error("The expected line is not among them. Nothing was deleted.");
      }
      const lines = listWrong(database);
      const deleteExercise = database.prepare("DELETE FROM line_exercises WHERE rowid = ?");
      listOf(database, "line_exercises", lines).forEach((row) => deleteExercise.run(row));
      const deleteMeaning = database.prepare("DELETE FROM line_indonesian WHERE block_id = ?");
      lines.forEach(({ blockId }) => deleteMeaning.run(blockId));
      return found;
    })
    .immediate();
}
