import type Database from "better-sqlite3";

import { letterPairs, type LineKind } from "@sona/domain/content/edited-lines";
import { findOtherEnding } from "@sona/domain/content/other-ending";
import { cleanLine } from "@sona/domain/content/song-lines";
import { findWordPlace } from "@sona/domain/content/word-place";
import type { CardWordType } from "@sona/domain/content/word-type";
import { localJsSegmenter } from "@sona/domain/tokenizer/local-js-segmenter";

import { hashSentenceContext } from "../sentence-hash.js";
import { SqliteCardWordTypeRepository } from "./card-word-type-repository.js";

/** A line as the lesson has it after the save. */
export interface EditedLine {
  id: string;
  korean: string;
  startsParagraph: boolean;
  /** `new`: it has no old line. */
  kind: LineKind | "new";
}

export interface SavedLine {
  id: string;
  korean: string;
}

export interface CardPlan {
  moved: Array<{ cardId: string; line: EditedLine; hasNewText: boolean }>;
  lost: Array<{ cardId: string; blockId: string; word: string }>;
}

interface CardRow {
  id: string;
  surface: string;
  canonical_form: string;
  source_block_id: string;
}

/** Where the cards of changed and deleted lines go, and which ones have no word in the lesson any more. */
export class CardMove {
  private readonly place: Map<string, EditedLine[]>;
  private readonly words = new Map<EditedLine, string[]>();

  constructor(
    private readonly database: Database.Database,
    private readonly before: SavedLine[],
    private readonly lines: EditedLine[],
  ) {
    this.place = findPlaces(before, lines);
  }

  plan(): CardPlan {
    const kept = new Map(this.lines.map((line) => [line.id, line]));
    const touched = this.before.filter(({ id }) => ["changed", undefined].includes(kept.get(id)?.kind));
    const cards = this.database
      .prepare(
        `SELECT cards.id, cards.surface, cards.canonical_form, cards.source_block_id
         FROM review_cards AS cards
         JOIN content_blocks AS blocks ON blocks.id = cards.source_block_id
         WHERE cards.source_block_id IN (SELECT value FROM json_each(?))
         ORDER BY blocks.sentence_ordinal, cards.created_at, cards.rowid`,
      )
      .all(JSON.stringify(touched.map(({ id }) => id))) as CardRow[];
    const wordTypes = new SqliteCardWordTypeRepository(this.database).find(cards.map(({ id }) => id));
    const oldLines = new Map(touched.map((line) => [line.id, line]));

    const plan: CardPlan = { moved: [], lost: [] };
    for (const card of cards) {
      const old = oldLines.get(card.source_block_id)!;
      const line = this.findLine(card, old, { isDeleted: !kept.has(old.id), wordType: wordTypes.get(card.id) });
      if (line) {
        plan.moved.push({ cardId: card.id, line, hasNewText: cleanLine(line.korean) !== cleanLine(old.korean) });
      } else {
        plan.lost.push({ cardId: card.id, blockId: old.id, word: card.surface });
      }
    }
    return plan;
  }

  /**
   * First the pieces at the old place of the line, then all others. For a deleted line the same line somewhere else comes
   * before them. At last the pieces at the old place where only the ending of the word is another one. With more than one:
   * the one that is most like the old line, then the first.
   */
  private findLine(
    card: CardRow,
    old: SavedLine,
    { isDeleted, wordType }: { isDeleted: boolean; wordType: CardWordType | undefined },
  ): EditedLine | null {
    const text = cleanLine(old.korean);
    const same = isDeleted ? this.lines.find((line) => cleanLine(line.korean) === text) : undefined;
    if (same) {
      return same;
    }

    const pairs = letterPairs(text);
    const findMostAlike = (lines: EditedLine[], hasWord: (korean: string) => boolean) => {
      const withWord = lines.filter(({ korean }) => hasWord(korean));
      const likeness = withWord.map(({ korean }) => compareLetters(pairs, letterPairs(korean)));
      return withWord[likeness.indexOf(Math.max(...likeness))];
    };

    const pieces = this.place.get(old.id) ?? [];
    for (const lines of [pieces, this.lines]) {
      // The basic form counts only when no line has the word as it stands on the card.
      for (const word of [card.surface, card.canonical_form]) {
        const line = findMostAlike(lines, (korean) => findWordPlace(korean, [word]) !== null);
        if (line) {
          return line;
        }
      }
    }
    return findMostAlike(pieces, (korean) => findOtherEnding(korean, wordType) !== null) ?? null;
  }

  /** Needs the new lines in the database. */
  write({ lost, moved }: CardPlan): void {
    const deleteCard = this.database.prepare("DELETE FROM review_cards WHERE id = ?");
    lost.forEach(({ cardId }) => deleteCard.run(cardId));

    const setLine = this.database.prepare("UPDATE review_cards SET source_block_id = ? WHERE id = ?");
    const setText = this.database.prepare(
      "UPDATE review_cards SET sentence_context = ?, sentence_context_hash = ?, sentence_translation = NULL WHERE id = ?",
    );
    const clearIndonesian = this.database.prepare(
      "UPDATE card_indonesian SET sentence_translation = NULL WHERE review_card_id = ?",
    );
    for (const { cardId, hasNewText, line } of moved) {
      setLine.run(line.id, cardId);
      if (hasNewText) {
        setText.run(line.korean, hashSentenceContext(line.korean), cardId);
        clearIndonesian.run(cardId);
      }
    }
  }

  /** In a lesson from cards: each red word goes to the pieces at its old place that have it. */
  copyRedWords(): void {
    const marks = this.database
      .prepare(
        `SELECT block_id AS blockId, word, content_item_id AS contentItemId, position FROM lesson_card_marks
         WHERE block_id IN (SELECT value FROM json_each(?))`,
      )
      .all(JSON.stringify([...this.place.keys()])) as Array<{ blockId: string; word: string; contentItemId: string; position: number }>;
    const insert = this.database.prepare(
      "INSERT OR IGNORE INTO lesson_card_marks (block_id, word, content_item_id, position) VALUES (?, ?, ?, ?)",
    );
    for (const { blockId, contentItemId, position, word } of marks) {
      for (const line of this.place.get(blockId)!) {
        const found = findWord(this.wordsOf(line), word);
        if (found !== null) {
          insert.run(line.id, found, contentItemId, position);
        }
      }
    }
  }

  private wordsOf(line: EditedLine): string[] {
    const words = this.words.get(line) ?? localJsSegmenter.tokenize(line.korean);
    this.words.set(line, words);
    return words;
  }
}

/** For each old line the changed and new ones that stand between the same two lines that stay. */
function findPlaces(before: SavedLine[], lines: EditedLine[]): Map<string, EditedLine[]> {
  const indexOf = new Map(before.map(({ id }, index) => [id, index]));
  const places = new Map<string, EditedLine[]>();
  let from = 0;
  let pieces: EditedLine[] = [];

  for (const line of [...lines, null]) {
    if (line && line.kind !== "same") {
      if (line.kind !== "moved") {
        pieces.push(line);
      }
      continue;
    }
    const to = line ? indexOf.get(line.id)! : before.length;
    for (const old of before.slice(from, to)) {
      places.set(old.id, pieces);
    }
    from = to + 1;
    pieces = [];
  }

  return places;
}

/** The whole word as it stands in the line, as a red word of a lesson needs it, or null. The rule is the one of `findWordPlace`. */
function findWord(words: string[], word: string): string | null {
  const wanted = word.normalize("NFC");
  const same = words.find((one) => one.normalize("NFC") === wanted);
  return same ?? (wanted.length > 1 ? words.find((one) => one.normalize("NFC").startsWith(wanted)) : null) ?? null;
}

/** 1 for the same letters, 0 for no pair in common. */
function compareLetters(one: Set<string>, other: Set<string>): number {
  const common = [...one].filter((pair) => other.has(pair)).length;
  return common / (one.size + other.size - common);
}
