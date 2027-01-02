import type Database from "better-sqlite3";

import type { MeaningLanguage } from "@sona/domain/content/meaning-language";
import { checkWordType, isWordKind, readWrittenWordType, type WordKind } from "@sona/domain/content/word-type";
import type { KnownWord, SearchLine } from "@sona/domain/content/word-search";

import { hashSentenceContext } from "../sentence-hash.js";
import { LINE_TEXTS } from "./line-text-repository.js";

interface SavedWord {
  word: string;
  hash: string;
  basicForm: string;
  kind: WordKind;
}

/** All lines of all lessons, for the search in the browser. It only reads. */
export class SqliteLessonLinesRepository {
  constructor(private readonly database: Database.Database) {}

  /** The number is the one that the learner sees in the lesson. */
  listLines(language: MeaningLanguage): SearchLine[] {
    const { table, text } = LINE_TEXTS[language];
    return this.database
      .prepare(
        `
          SELECT
            blocks.content_item_id AS lessonId,
            ROW_NUMBER() OVER (PARTITION BY blocks.content_item_id ORDER BY blocks.sentence_ordinal) AS number,
            blocks.korean,
            texts.${text} AS text
          FROM content_blocks AS blocks
          LEFT JOIN ${table} AS texts ON texts.block_id = blocks.id AND texts.korean = blocks.korean
          ORDER BY blocks.content_item_id, blocks.sentence_ordinal
        `,
      )
      .all() as SearchLine[];
  }

  /** The basic forms of cards and of words that were looked up, each with its lines. */
  listKnownWords(lines: SearchLine[]): KnownWord[] {
    const places = new Map<string, KnownWord["lines"]>();
    for (const { korean, lessonId, number } of lines) {
      const hash = hashSentenceContext(korean);
      places.set(hash, [...(places.get(hash) ?? []), { lessonId, number }]);
    }

    const words = new Map<string, KnownWord>();
    for (const { basicForm, hash, kind, word } of [...this.listLookedUp("en"), ...this.listLookedUp("id"), ...this.listCards()]) {
      words.set(`${word} ${basicForm} ${hash}`, { word, basicForm, kind, lines: places.get(hash) ?? [] });
    }
    return [...words.values()];
  }

  private listLookedUp(language: MeaningLanguage): SavedWord[] {
    const rows = this.database
      .prepare(
        `SELECT surface AS word, sentence_context_hash AS hash, response_json AS answer
         FROM ${language === "en" ? "annotations" : "annotations_indonesian"}`,
      )
      .all() as Array<{ word: string; hash: string; answer: string }>;
    return rows.flatMap(({ answer, hash, word }) => {
      const written = readWrittenWordType(answer);
      const type = written && checkWordType(word, written, language);
      return type ? [{ word, hash, basicForm: type.basicForm, kind: type.kind }] : [];
    });
  }

  private listCards(): SavedWord[] {
    const rows = this.database
      .prepare(
        `SELECT cards.surface AS word, cards.sentence_context_hash AS hash, types.basic_form AS basicForm, types.kind
         FROM card_word_types AS types INNER JOIN review_cards AS cards ON cards.id = types.review_card_id`,
      )
      .all() as Array<Omit<SavedWord, "kind"> & { kind: string }>;
    return rows.flatMap((row) => (isWordKind(row.kind) ? [{ ...row, kind: row.kind }] : []));
  }
}
