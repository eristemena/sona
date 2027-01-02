import type Database from "better-sqlite3";
import { localJsSegmenter } from "@sona/domain/tokenizer/local-js-segmenter";
import type {
  LessonToContinue,
  StudyDays,
} from '@sona/domain/content/home-dashboard'

import {
  buildContentBlockId,
  cleanLine,
  createDefaultReadingProgress,
  describeLostCards,
  isEmptyLine,
  matchLines,
  moveMarks,
  normalizeSearchText,
  toDifficultyBadge,
  toSavedLines,
  type Annotation,
  type AnnotationCacheEntry,
  type ContentBlock,
  type ContentLibraryItem,
  type ContentSourceRecord,
  type DuplicateCheckResult,
  type ExposureLogEntry,
  type GenerationRequest,
  type KnownWordRecord,
  type LibraryFilter,
  type MeaningLanguage,
  type ReadingBlock,
  type ReviewEventRecord,
  type ReviewRating,
  type ReadingLesson,
  type ReviewCardActivationState,
  type ReviewCardRecord,
  type RequiredDifficultyLevel,
  type SaveReadingProgressInput,
  type UpdateReviewCardDetailsInput,
  type Token,
} from "@sona/domain/content";
import type {
  DeleteContentResult,
  DuplicateWarningResult,
  SaveContentFailure,
  SaveContentResult,
  LibraryLesson,
  SaveContentSuccess,
  UpdateContentFailure,
  SetSongInput,
  UpdateContentInput,
  UpdateContentResult,
} from "@sona/domain/contracts/content-library";

import { CardMove, type EditedLine } from "./card-move.js";
import { SqliteCardTextRepository } from "./card-text-repository.js";
import { SqliteCardWordTypeRepository } from "./card-word-type-repository.js";
import { SqliteLastRatingRepository } from "./last-rating-repository.js";
import { SqliteLineBreakdownRepository } from "./line-breakdown-repository.js";
import { LINE_TEXTS } from "./line-text-repository.js";

interface ContentLibraryItemRow {
  id: string;
  title: string;
  source_type: ContentLibraryItem["sourceType"];
  is_song: 0 | 1;
  difficulty: RequiredDifficultyLevel;
  provenance_label: string;
  provenance_detail: string;
  created_at: number;
}

interface ContentBlockRow {
  id: string;
  content_item_id: string;
  korean: string;
  romanization: string | null;
  tokens_json: string | null;
  annotations_json: string;
  difficulty: RequiredDifficultyLevel;
  source_type: ContentBlock["sourceType"];
  audio_offset: number | null;
  sentence_ordinal: number;
  /** Not there for a line that is read alone. */
  starts_paragraph?: 0 | 1;
  created_at: number;
  /** Only in a lesson that is read, and only when it was made from this Korean. */
  translation?: string | null;
}

interface ReadingProgressRow {
  content_item_id: string;
  active_block_id: string | null;
  playback_state: NonNullable<
    ReadingLesson["progress"]["playbackState"]
  >;
  playback_rate: number;
  current_time_ms: number;
  highlighted_token_index: number | null;
  is_finished: number;
  updated_at: number;
}

interface AnnotationCacheRow {
  id: string;
  canonical_form: string;
  sentence_context_hash: string;
  surface: string;
  part_of_speech: string;
  meaning: string;
  romanization: string;
  grammar_note: string;
  grammar_explanation: string | null;
  model_id: string;
  response_json: string;
  created_at: number;
  refreshed_at: number;
  stale_after: number;
  last_served_at: number;
  refresh_state: AnnotationCacheEntry["refreshState"];
}

interface AnnotationResponseJson {
  register?: unknown;
  sentenceTranslation?: unknown;
  sentence_translation?: unknown;
  surface?: unknown;
  meaning?: unknown;
  pattern?: unknown;
}

interface ReviewCardRow {
  id: string;
  canonical_form: string;
  surface: string;
  meaning: string | null;
  grammar_pattern: string | null;
  grammar_details: string | null;
  romanization: string | null;
  sentence_context: string | null;
  sentence_translation: string | null;
  source_block_id: string;
  source_content_item_id: string;
  sentence_context_hash: string;
  fsrs_state: string;
  due_at: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  last_review_at: number | null;
  activation_state: ReviewCardRecord["activationState"];
  created_at: number;
  updated_at: number;
}

interface KnownWordRow {
  canonical_form: string;
  surface: string;
  source: KnownWordRecord["source"];
  source_detail: string | null;
  created_at: number;
  updated_at: number;
}

/** With the name of the lesson that the word comes from. */
export type DueReviewCard = ReviewCardRecord & { lessonTitle: string | null };

/** A word in a sentence that belongs to a card of its lesson. */
export interface LessonCardPlace {
  contentItemId: string;
  position: number;
  /** As it stood on the card when the lesson was made. */
  cardWord: string;
  /** Null when the card is deleted. */
  card: ReviewCardRecord | null;
}

/** One table for each language, with the same columns except one. */
const ANNOTATIONS: Record<MeaningLanguage, { table: string; meaning: string }> = {
  en: { table: "annotations", meaning: "english_gloss" },
  id: { table: "annotations_indonesian", meaning: "meaning" },
};

export interface SaveContentDraft {
  item: ContentLibraryItem;
  blocks: ContentBlock[];
  sourceRecord: ContentSourceRecord;
  generationRequest?: GenerationRequest;
  confirmDuplicate?: boolean;
}

/** An old line has its id. */
type LineToSave = Omit<EditedLine, "id"> & { id: string | null };
type BlockBefore = Pick<SaveContentSuccess["blocks"][number], "id" | "korean" | "sentenceOrdinal" | "startsParagraph">;

/** The whole text of a page. An old line that did not change keeps its text letter for letter. */
function readLines(before: BlockBefore[], lines: NonNullable<UpdateContentInput["lines"]>): LineToSave[] {
  const rows = toSavedLines(lines);
  return matchLines(before, rows).map((from, index) => {
    const row = rows[index]!;
    if (!from) {
      return { ...row, id: null, kind: "new" };
    }
    const { id, korean } = before[from.index]!;
    return { ...row, id, kind: from.kind, ...(from.kind !== "changed" && { korean }) };
  });
}

/** The steps of a page from before "Edit as text". It says itself which line is which. */
function readSteps(
  before: BlockBefore[],
  { blockOps, paragraphStarts }: Pick<UpdateContentInput, "blockOps" | "paragraphStarts">,
): LineToSave[] {
  const deletedIds = new Set(blockOps.flatMap((op) => (op.op === "delete" ? [op.blockId] : [])));
  const newTexts = new Map(blockOps.flatMap((op) => (op.op === "edit" ? [[op.blockId, cleanLine(op.korean)]] : [])));
  const newLinesAfter = (ordinal: number) =>
    blockOps.flatMap((op) => {
      if (op.op !== "add" || op.insertAfterOrdinal !== ordinal) {
        return [];
      }
      const korean = cleanLine(op.korean);
      return [
        {
          line: { id: null, korean, kind: "new" as const },
          startsParagraph: op.startsParagraph ?? false,
          isGone: isEmptyLine(korean),
        },
      ];
    });

  // The deleted lines too: a space goes from them to the next line. Without the choice of the page, it is from before the
  // spaces, and they stay.
  const chosenStarts = paragraphStarts && new Set(paragraphStarts);
  const all = [
    ...newLinesAfter(0),
    ...before.flatMap(({ id, korean, sentenceOrdinal, startsParagraph }) => {
      const newText = newTexts.get(id) ?? null;
      const isChanged = newText !== null && newText !== cleanLine(korean);
      const isDeleted = deletedIds.has(id);
      return [
        {
          line: { id, korean: isChanged ? newText : korean, kind: isChanged ? ("changed" as const) : ("same" as const) },
          startsParagraph: chosenStarts ? chosenStarts.has(id) : startsParagraph === true,
          isGone: isDeleted || (newText !== null && isEmptyLine(newText)),
        },
        ...(isDeleted ? [] : newLinesAfter(sentenceOrdinal)),
      ];
    }),
  ];
  const starts = moveMarks(all);
  return all.flatMap(({ isGone, line }, index) => (isGone ? [] : [{ ...line, startsParagraph: starts[index]! }]));
}

/** The end of a round. */
export interface StudySessionRecord {
  id: string;
  startedAt: number;
  endedAt: number;
  cardsReviewed: number;
  minutesStudied: number;
  source: "review-session";
}

export class SqliteContentLibraryRepository {
  /** The texts that cards show. Apart from the saved cards, so no text gets into the wrong language. */
  readonly cardTexts: SqliteCardTextRepository;
  readonly cardWordTypes: SqliteCardWordTypeRepository;
  readonly lastRatings: SqliteLastRatingRepository;
  private readonly lineBreakdowns: SqliteLineBreakdownRepository;

  constructor(private readonly database: Database.Database) {
    this.cardTexts = new SqliteCardTextRepository(database, this);
    this.cardWordTypes = new SqliteCardWordTypeRepository(database);
    this.lastRatings = new SqliteLastRatingRepository(database);
    this.lineBreakdowns = new SqliteLineBreakdownRepository(database);
  }

  /** Each lesson with its place. Reading opens it there. */
  listLibraryItems(): LibraryLesson[] {
    const rows = this.database
      .prepare(
        `
          SELECT
            lessons.id,
            lessons.title,
            lessons.source_type,
            lessons.is_song,
            lessons.difficulty,
            lessons.provenance_label,
            lessons.provenance_detail,
            lessons.created_at,
            (
              SELECT COUNT(*) FROM content_blocks WHERE content_item_id = lessons.id
            ) AS block_count,
            (
              SELECT COUNT(*)
              FROM content_blocks AS sentences
              INNER JOIN content_blocks AS current ON current.id = place.active_block_id
              WHERE sentences.content_item_id = lessons.id
                AND sentences.sentence_ordinal <= current.sentence_ordinal
            ) AS sentence_number,
            place.is_finished,
            place.updated_at AS last_read_at
          FROM content_library_items AS lessons
          LEFT JOIN reading_progress AS place ON place.content_item_id = lessons.id
          ORDER BY lessons.created_at DESC
        `,
      )
      .all() as Array<
      ContentLibraryItemRow & {
        block_count: number;
        sentence_number: number;
        is_finished: number | null;
        last_read_at: number | null;
      }
    >;

    return rows.map((row) => ({
      id: row.id,
      title: row.title,
      sourceType: row.source_type,
      isSong: row.is_song === 1,
      difficulty: row.difficulty,
      difficultyBadge: toDifficultyBadge(row.difficulty),
      provenanceLabel: row.provenance_label,
      provenanceDetail: row.provenance_detail,
      createdAt: row.created_at,
      blockCount: row.block_count,
      place:
        row.last_read_at === null
          ? null
          : {
              // Very old data can have a place without a sentence. It opens at the first one.
              sentenceNumber: Math.max(1, row.sentence_number),
              isFinished: row.is_finished === 1,
              lastReadAt: row.last_read_at,
            },
    }));
  }

  getContentBlocks(
    contentItemId: string,
  ): Array<SaveContentSuccess["blocks"][number]> {
    const rows = this.database
      .prepare(
        `
          SELECT
            id,
            content_item_id,
            korean,
            romanization,
            tokens_json,
            annotations_json,
            difficulty,
            source_type,
            audio_offset,
            sentence_ordinal,
            starts_paragraph,
            created_at
          FROM content_blocks
          WHERE content_item_id = ?
          ORDER BY sentence_ordinal ASC
        `,
      )
      .all(contentItemId) as ContentBlockRow[];

    return withoutFirstMark(rows).map(mapBlockRow);
  }

  deleteContent(contentItemId: string): DeleteContentResult {
    this.database
      .prepare("DELETE FROM content_library_items WHERE id = ?")
      .run(contentItemId);
    return { deletedId: contentItemId };
  }

  /** False when nothing was changed: the lesson is gone, or Sona made it. */
  setSong({ contentItemId, isSong }: SetSongInput): boolean {
    return (
      this.database
        .prepare("UPDATE content_library_items SET is_song = ? WHERE id = ? AND source_type != 'generated'")
        .run(Number(isSong), contentItemId).changes > 0
    );
  }

  updateContent(input: UpdateContentInput): UpdateContentResult {
    const itemRow = this.database
      .prepare(
        `SELECT id, title, source_type, is_song, difficulty, source_locator,
                provenance_label, provenance_detail, search_text,
                duplicate_check_text, created_at
         FROM content_library_items WHERE id = ?`,
      )
      .get(input.contentItemId) as
      | (ContentLibraryItemRow & {
          source_locator: string
          search_text: string
          duplicate_check_text: string
        })
      | undefined;

    if (!itemRow) {
      return {
        ok: false,
        reason: "not-found",
        message: "This lesson was deleted. Copy your new text, then reload the page.",
      } satisfies UpdateContentFailure;
    }

    const { expected } = input;
    // Without `expected`, a text of another tab could be written over.
    if (input.lines && (!expected || input.blockOps.length > 0 || input.paragraphStarts)) {
      return { ok: false, reason: "invalid-input", message: "Your changes were not saved." } satisfies UpdateContentFailure;
    }

    const blocksBefore = this.getContentBlocks(input.contentItemId);
    if (expected) {
      const sentences = blocksBefore.map((block) => block.korean);
      const paragraphStarts = blocksBefore.filter((block) => block.startsParagraph).map(({ id }) => id);

      if (
        expected.title !== itemRow.title ||
        expected.difficulty !== itemRow.difficulty ||
        JSON.stringify(expected.sentences) !== JSON.stringify(sentences) ||
        // A page from before the spaces does not know them.
        (expected.paragraphStarts && JSON.stringify(expected.paragraphStarts) !== JSON.stringify(paragraphStarts))
      ) {
        return {
          ok: false,
          reason: "invalid-input",
          message:
            "This lesson was changed in another tab. Copy your new text, then reload the page.",
        } satisfies UpdateContentFailure;
      }
    }

    const lines = this.addNewIds(
      input.lines ? readLines(blocksBefore, input.lines) : readSteps(blocksBefore, input),
      itemRow,
    );
    if (lines.length === 0) {
      return {
        ok: false,
        reason: "invalid-input",
        message: "At least one sentence block is required.",
      } satisfies UpdateContentFailure;
    }

    const cardMove = new CardMove(this.database, blocksBefore, lines);
    const cards = cardMove.plan();
    if (cards.lost.length > 0 && !input.acknowledgeReviewCardDeletion) {
      const lostWords = cards.lost.map(({ word }) => word);
      return {
        ok: false,
        reason: "block-has-review-cards",
        blockIds: [...new Set(cards.lost.map(({ blockId }) => blockId))],
        reviewCardCount: lostWords.length,
        lostWords,
        message: describeLostCards(lostWords),
      };
    }

    const newTitle = input.title ?? itemRow.title;
    const newDifficulty = input.difficulty ?? itemRow.difficulty;
    const keptIds = new Set(lines.map(({ id }) => id));
    const deletedBlocks = blocksBefore.filter(({ id }) => !keptIds.has(id));

    // The order matters: a number is there only once in a lesson, and a line with a card cannot be deleted.
    this.database.transaction(() => {
      this.keepReadingPlace(input.contentItemId, blocksBefore, lines);
      this.database
        .prepare("UPDATE content_blocks SET sentence_ordinal = sentence_ordinal + 100000 WHERE content_item_id = ?")
        .run(input.contentItemId);
      this.writeLines(lines, itemRow, newDifficulty);
      cardMove.write(cards);
      cardMove.copyRedWords();
      const deleteBlock = this.database.prepare("DELETE FROM content_blocks WHERE id = ?");
      deletedBlocks.forEach(({ id }) => deleteBlock.run(id));

      if (input.difficulty !== undefined) {
        this.database
          .prepare("UPDATE content_blocks SET difficulty = ? WHERE content_item_id = ?")
          .run(newDifficulty, input.contentItemId);
      }

      const isSameText =
        deletedBlocks.length === 0 && lines.every(({ kind }) => kind === "same") && lines.length === blocksBefore.length;
      if (!isSameText || input.title !== undefined || input.difficulty !== undefined) {
        const koreans = lines.map(({ korean }) => korean);
        this.database
          .prepare(
            `UPDATE content_library_items
             SET title = @title, difficulty = @difficulty,
                 search_text = @search_text, duplicate_check_text = @duplicate_check_text
             WHERE id = @id`,
          )
          .run({
            id: input.contentItemId,
            title: newTitle,
            difficulty: newDifficulty,
            search_text: normalizeSearchText([newTitle, itemRow.provenance_detail, ...koreans].join(" ")),
            duplicate_check_text: normalizeSearchText(koreans.join(" ")),
          });
      }
    })();

    const updatedBlocks = this.getContentBlocks(input.contentItemId);

    return {
      ok: true,
      item: {
        id: itemRow.id,
        title: newTitle,
        sourceType: itemRow.source_type,
        isSong: itemRow.is_song === 1,
        difficulty: newDifficulty,
        difficultyBadge: toDifficultyBadge(newDifficulty),
        provenanceLabel: itemRow.provenance_label,
        provenanceDetail: itemRow.provenance_detail,
        createdAt: itemRow.created_at,
        blockCount: updatedBlocks.length,
      },
      blocks: updatedBlocks,
    };
  }

  /** Two saves can come in the same moment, so an id that is already there gets the next one. */
  private addNewIds(
    lines: LineToSave[],
    item: Pick<ContentLibraryItemRow, "source_type"> & { source_locator: string },
  ): EditedLine[] {
    const isUsed = this.database.prepare("SELECT 1 FROM content_blocks WHERE id = ?").pluck();
    let createdAt = Date.now();

    return lines.map((line, index) => {
      if (line.id !== null) {
        return { ...line, id: line.id };
      }
      const build = () =>
        buildContentBlockId({
          sourceType: item.source_type,
          sourceLocator: item.source_locator,
          contentItemCreatedAt: createdAt,
          sentenceOrdinal: index + 1,
        });
      while (isUsed.get(build())) {
        createdAt += 1;
      }
      return { ...line, id: build() };
    });
  }

  /**
   * The place stays at its line, also when that moved. A changed line starts at its beginning. When the line is gone: the
   * next old line, or the last one before it. The trigger of migration 013 does the same, but the numbers change here
   * before the line goes away. `updated_at` stays, so this alone does not make the lesson finished.
   */
  private keepReadingPlace(contentItemId: string, before: Array<{ id: string }>, lines: EditedLine[]): void {
    const place = this.database
      .prepare("SELECT active_block_id FROM reading_progress WHERE content_item_id = ?")
      .pluck()
      .get(contentItemId) as string | null | undefined;
    const index = before.findIndex(({ id }) => id === place);
    const kept = new Map(lines.map((line) => [line.id, line]));
    if (index === -1 || (kept.has(place!) && kept.get(place!)!.kind !== "changed")) {
      return;
    }

    const next = [...before.slice(index), ...before.slice(0, index).reverse()].find(({ id }) => kept.has(id));
    this.database
      .prepare(
        `UPDATE reading_progress
         SET active_block_id = ?, playback_state = 'idle', current_time_ms = 0, highlighted_token_index = NULL
         WHERE content_item_id = ?`,
      )
      .run(next?.id ?? null, contentItemId);
  }

  private writeLines(
    lines: EditedLine[],
    item: Pick<ContentLibraryItemRow, "id" | "source_type">,
    difficulty: RequiredDifficultyLevel,
  ): void {
    const setPlace = this.database.prepare(
      "UPDATE content_blocks SET sentence_ordinal = ?, starts_paragraph = ? WHERE id = ?",
    );
    const setText = this.database.prepare(
      "UPDATE content_blocks SET korean = ?, tokens_json = ?, annotations_json = '{}', romanization = NULL WHERE id = ?",
    );
    const insert = this.database.prepare(
      `INSERT INTO content_blocks (
         id, content_item_id, sentence_ordinal, korean, romanization,
         tokens_json, annotations_json, difficulty, source_type,
         audio_offset, starts_paragraph, created_at
       ) VALUES (?, ?, ?, ?, NULL, ?, '{}', ?, ?, NULL, ?, ?)`,
    );
    const tokensOf = (korean: string) =>
      JSON.stringify(localJsSegmenter.tokenize(korean).map((surface) => ({ surface, normalized: surface })));

    lines.forEach(({ id, kind, korean, startsParagraph }, index) => {
      const ordinal = index + 1;
      const mark = Number(startsParagraph);
      if (kind === "new") {
        insert.run(id, item.id, ordinal, korean, tokensOf(korean), difficulty, item.source_type, mark, Date.now());
        return;
      }
      if (kind === "changed") {
        setText.run(korean, tokensOf(korean), id);
      }
      setPlace.run(ordinal, mark, id);
    });
  }

  getReadingSession(contentItemId: string, language: MeaningLanguage = "en"): ReadingLesson | null {
    const { table, text } = LINE_TEXTS[language];
    const item = this.database
      .prepare(
        `
          SELECT id, title, provenance_label, provenance_detail
          FROM content_library_items
          WHERE id = ?
        `,
      )
      .get(contentItemId) as
      | {
          id: string;
          title: string;
          provenance_label: string;
          provenance_detail: string;
        }
      | undefined;

    if (!item) {
      return null;
    }

    const blocks = this.database
      .prepare(
        `
          SELECT
            id,
            content_item_id,
            korean,
            romanization,
            tokens_json,
            annotations_json,
            difficulty,
            source_type,
            audio_offset,
            sentence_ordinal,
            starts_paragraph,
            created_at,
            (SELECT ${text} FROM ${table} WHERE block_id = content_blocks.id AND ${table}.korean = content_blocks.korean) AS translation
          FROM content_blocks
          WHERE content_item_id = ?
          ORDER BY sentence_ordinal ASC
        `,
      )
      .all(contentItemId) as ContentBlockRow[];

    const breakdowns = this.lineBreakdowns.listOfLesson(contentItemId, language);

    const progress = this.database
      .prepare(
        `
          SELECT
            content_item_id,
            active_block_id,
            playback_state,
            playback_rate,
            current_time_ms,
            highlighted_token_index,
            is_finished,
            updated_at
          FROM reading_progress
          WHERE content_item_id = ?
        `,
      )
      .get(contentItemId) as ReadingProgressRow | undefined;

    return {
      language,
      contentItemId: item.id,
      itemTitle: item.title,
      provenanceLabel: item.provenance_label,
      provenanceDetail: item.provenance_detail,
      ...this.markCardWords(
        contentItemId,
        withoutFirstMark(blocks).map((row) => {
          const breakdown = breakdowns.get(row.id);
          return { ...mapReadingBlockRow(row), ...(breakdown && { breakdown }) };
        }),
      ),
      progress: progress
        ? {
            activeBlockId: progress.active_block_id,
            playbackState: progress.playback_state,
            playbackRate: progress.playback_rate,
            currentTimeMs: progress.current_time_ms,
            highlightedTokenIndex: progress.highlighted_token_index,
            ...(progress.is_finished
              ? {
                  activeBlockId: blocks[0]?.id ?? null,
                  playbackState: "idle" as const,
                  currentTimeMs: 0,
                  highlightedTokenIndex: null,
                }
              : {}),
          }
        : createDefaultReadingProgress(),
    };
  }

  /** Only a lesson that was made from cards has these. A word that was edited away does not count. */
  private markCardWords(
    contentItemId: string,
    blocks: ReadingBlock[],
  ): Pick<ReadingLesson, "blocks" | "cards"> {
    const marks = this.database
      .prepare("SELECT block_id, word, position FROM lesson_card_marks WHERE content_item_id = ?")
      .all(contentItemId) as Array<{ block_id: string; word: string; position: number }>;
    if (marks.length === 0) {
      return { blocks };
    }

    const found = new Set<number>();
    const marked = blocks.map((block) => {
      const places = new Map(
        marks.filter(({ block_id }) => block_id === block.id).map(({ position, word }) => [word, position]),
      );
      const words = new Set(block.tokens.map(({ surface }) => surface).filter((word) => places.has(word)));
      words.forEach((word) => found.add(places.get(word)!));
      return words.size > 0 ? { ...block, cardWords: [...words] } : block;
    });
    if (found.size === 0) {
      return { blocks };
    }

    const words = this.database
      .prepare("SELECT card_word, position FROM lesson_card_words WHERE content_item_id = ? ORDER BY position")
      .all(contentItemId) as Array<{ card_word: string; position: number }>;
    return {
      blocks: marked,
      cards: {
        wordCount: words.length,
        missing: words.filter(({ position }) => !found.has(position)).map(({ card_word }) => card_word),
      },
    };
  }

  /** The card of a word in a lesson that was made from cards. Null for all other words. */
  findLessonCard(blockId: string, word: string): LessonCardPlace | null {
    const place = this.database
      .prepare(
        `
          SELECT words.content_item_id, words.position, words.card_word, words.review_card_id
          FROM lesson_card_marks AS marks
          INNER JOIN lesson_card_words AS words
            ON words.content_item_id = marks.content_item_id AND words.position = marks.position
          WHERE marks.block_id = ? AND marks.word = ?
        `,
      )
      .get(blockId, word) as
      | { content_item_id: string; position: number; card_word: string; review_card_id: string | null }
      | undefined;
    if (!place) {
      return null;
    }

    return {
      contentItemId: place.content_item_id,
      position: place.position,
      cardWord: place.card_word,
      card:
        (place.review_card_id && this.getReviewCard(place.review_card_id)) ||
        // The word can be saved again in another lesson.
        this.findReviewCardByCanonical(place.card_word),
    };
  }

  /** From now on, all places of this card word in this lesson belong to this card. */
  setLessonCard({ contentItemId, position }: LessonCardPlace, reviewCardId: string): void {
    this.database
      .prepare("UPDATE lesson_card_words SET review_card_id = ? WHERE content_item_id = ? AND position = ?")
      .run(reviewCardId, contentItemId, position);
  }

  getReadingBlock(blockId: string): ReadingBlock | null {
    const row = this.database
      .prepare(
        `
          SELECT
            id,
            content_item_id,
            korean,
            romanization,
            tokens_json,
            annotations_json,
            difficulty,
            source_type,
            audio_offset,
            sentence_ordinal,
            created_at
          FROM content_blocks
          WHERE id = ?
        `,
      )
      .get(blockId) as ContentBlockRow | undefined;

    return row ? mapReadingBlockRow(row) : null;
  }

  saveReadingProgress(input: SaveReadingProgressInput): void {
    this.database
      .prepare(
        `
          INSERT INTO reading_progress (
            content_item_id,
            active_block_id,
            playback_state,
            playback_rate,
            current_time_ms,
            highlighted_token_index,
            updated_at
          ) VALUES (
            @content_item_id,
            @active_block_id,
            @playback_state,
            @playback_rate,
            @current_time_ms,
            @highlighted_token_index,
            @updated_at
          )
          ON CONFLICT(content_item_id) DO UPDATE SET
            active_block_id = excluded.active_block_id,
            playback_state = excluded.playback_state,
            playback_rate = excluded.playback_rate,
            current_time_ms = excluded.current_time_ms,
            highlighted_token_index = excluded.highlighted_token_index,
            updated_at = excluded.updated_at
        `,
      )
      .run({
        content_item_id: input.contentItemId,
        active_block_id: input.activeBlockId,
        playback_state: input.playbackState,
        playback_rate: input.playbackRate,
        current_time_ms: input.currentTimeMs,
        highlighted_token_index: input.highlightedTokenIndex,
        updated_at: Date.now(),
      });
  }

  findAnnotationForLookup(input: {
    language: MeaningLanguage;
    surface: string;
    canonicalForm?: string | null;
    sentenceContextHash: string;
  }): AnnotationCacheEntry | null {
    const { meaning, table } = ANNOTATIONS[input.language];
    const row = this.database
      .prepare(
        `
          SELECT
            id,
            canonical_form,
            sentence_context_hash,
            surface,
            part_of_speech,
            ${meaning} AS meaning,
            romanization,
            grammar_note,
            grammar_explanation,
            model_id,
            response_json,
            created_at,
            refreshed_at,
            stale_after,
            last_served_at,
            refresh_state
          FROM ${table}
          WHERE sentence_context_hash = @sentence_context_hash
            AND (
              surface = @surface
              OR canonical_form = @surface
              OR (@canonical_form IS NOT NULL AND canonical_form = @canonical_form)
            )
          ORDER BY
            CASE
              WHEN @canonical_form IS NOT NULL AND canonical_form = @canonical_form THEN 0
              WHEN surface = @surface THEN 1
              ELSE 2
            END,
            refreshed_at DESC
          LIMIT 1
        `,
      )
      .get({
        sentence_context_hash: input.sentenceContextHash,
        surface: input.surface,
        canonical_form: input.canonicalForm ?? null,
      }) as AnnotationCacheRow | undefined;

    return row ? mapAnnotationCacheRow(row, input.language) : null;
  }

  saveAnnotationCacheEntry(entry: AnnotationCacheEntry, language: MeaningLanguage): void {
    const { meaning, table } = ANNOTATIONS[language];
    this.database
      .prepare(
        `
          INSERT INTO ${table} (
            id,
            canonical_form,
            sentence_context_hash,
            surface,
            part_of_speech,
            ${meaning},
            romanization,
            grammar_note,
            grammar_explanation,
            model_id,
            response_json,
            created_at,
            refreshed_at,
            stale_after,
            last_served_at,
            refresh_state
          ) VALUES (
            @id,
            @canonical_form,
            @sentence_context_hash,
            @surface,
            @part_of_speech,
            @meaning,
            @romanization,
            @grammar_note,
            @grammar_explanation,
            @model_id,
            @response_json,
            @created_at,
            @refreshed_at,
            @stale_after,
            @last_served_at,
            @refresh_state
          )
          ON CONFLICT(canonical_form, sentence_context_hash) DO UPDATE SET
            surface = excluded.surface,
            part_of_speech = excluded.part_of_speech,
            ${meaning} = excluded.${meaning},
            romanization = excluded.romanization,
            grammar_note = excluded.grammar_note,
            grammar_explanation = excluded.grammar_explanation,
            model_id = excluded.model_id,
            response_json = excluded.response_json,
            refreshed_at = excluded.refreshed_at,
            stale_after = excluded.stale_after,
            last_served_at = excluded.last_served_at,
            refresh_state = excluded.refresh_state
        `,
      )
      .run({
        id: entry.id,
        canonical_form: entry.canonicalForm,
        sentence_context_hash: entry.sentenceContextHash,
        surface: entry.surface,
        part_of_speech: entry.pattern,
        meaning: entry.meaning,
        romanization: entry.romanization,
        grammar_note: entry.sentenceTranslation,
        grammar_explanation: entry.grammarExplanation,
        model_id: entry.modelId,
        response_json: entry.responseJson,
        created_at: entry.createdAt,
        refreshed_at: entry.refreshedAt,
        stale_after: entry.staleAfter,
        last_served_at: entry.lastServedAt,
        refresh_state: entry.refreshState,
      });
  }

  /**
   * The saved answers for words, the translations of the lines, their breakdowns and their exercises, in both languages.
   * A round of exercises has no lines then, so it goes too, but it is no answer to count.
   */
  clearAnnotationCache(): number {
    const tables = [...Object.values(ANNOTATIONS), ...Object.values(LINE_TEXTS)].map(({ table }) => table).concat("line_breakdowns", "line_exercises");
    return this.database.transaction(() => {
      this.database.prepare("DELETE FROM exercise_rounds").run();
      return tables.reduce((count, table) => count + this.database.prepare(`DELETE FROM ${table}`).run().changes, 0);
    })();
  }

  saveReviewCard(card: ReviewCardRecord): void {
    // Never use INSERT OR REPLACE here: it deletes the old row first, and that
    // also deletes the review history of the card (ON DELETE CASCADE).
    this.database
      .prepare(
        `
          INSERT INTO review_cards (
            id,
            canonical_form,
            surface,
            meaning,
            grammar_pattern,
            grammar_details,
            romanization,
            sentence_context,
            sentence_translation,
            source_block_id,
            source_content_item_id,
            sentence_context_hash,
            fsrs_state,
            due_at,
            stability,
            difficulty,
            elapsed_days,
            scheduled_days,
            reps,
            lapses,
            last_review_at,
            activation_state,
            created_at,
            updated_at
          ) VALUES (
            @id,
            @canonical_form,
            @surface,
            @meaning,
            @grammar_pattern,
            @grammar_details,
            @romanization,
            @sentence_context,
            @sentence_translation,
            @source_block_id,
            @source_content_item_id,
            @sentence_context_hash,
            @fsrs_state,
            @due_at,
            @stability,
            @difficulty,
            @elapsed_days,
            @scheduled_days,
            @reps,
            @lapses,
            @last_review_at,
            @activation_state,
            @created_at,
            @updated_at
          )
          ON CONFLICT(id) DO UPDATE SET
            canonical_form = excluded.canonical_form,
            surface = excluded.surface,
            meaning = excluded.meaning,
            grammar_pattern = excluded.grammar_pattern,
            grammar_details = excluded.grammar_details,
            romanization = excluded.romanization,
            sentence_context = excluded.sentence_context,
            sentence_translation = excluded.sentence_translation,
            source_block_id = excluded.source_block_id,
            source_content_item_id = excluded.source_content_item_id,
            sentence_context_hash = excluded.sentence_context_hash,
            fsrs_state = excluded.fsrs_state,
            due_at = excluded.due_at,
            stability = excluded.stability,
            difficulty = excluded.difficulty,
            elapsed_days = excluded.elapsed_days,
            scheduled_days = excluded.scheduled_days,
            reps = excluded.reps,
            lapses = excluded.lapses,
            last_review_at = excluded.last_review_at,
            activation_state = excluded.activation_state,
            updated_at = excluded.updated_at
        `,
      )
      .run({
        id: card.id,
        canonical_form: card.canonicalForm,
        surface: card.surface,
        meaning: card.meaning,
        grammar_pattern: card.grammarPattern,
        grammar_details: card.grammarDetails,
        romanization: card.romanization,
        sentence_context: card.sentenceContext,
        sentence_translation: card.sentenceTranslation,
        source_block_id: card.sourceBlockId,
        source_content_item_id: card.sourceContentItemId,
        sentence_context_hash: card.sentenceContextHash,
        fsrs_state: card.fsrsState,
        due_at: card.dueAt,
        stability: card.stability,
        difficulty: card.difficulty,
        elapsed_days: card.elapsedDays,
        scheduled_days: card.scheduledDays,
        reps: card.reps,
        lapses: card.lapses,
        last_review_at: card.lastReviewAt,
        activation_state: card.activationState,
        created_at: card.createdAt,
        updated_at: card.updatedAt,
      });
  }

  saveReviewEvent(event: ReviewEventRecord): void {
    this.database
      .prepare(
        `
        INSERT INTO review_events (
          id,
          review_card_id,
          rating,
          fsrs_grade,
          reviewed_at,
          previous_state,
          next_state,
          previous_due_at,
          next_due_at,
          scheduled_days
        ) VALUES (
          @id,
          @review_card_id,
          @rating,
          @fsrs_grade,
          @reviewed_at,
          @previous_state,
          @next_state,
          @previous_due_at,
          @next_due_at,
          @scheduled_days
        )
      `,
      )
      .run({
        id: event.id,
        review_card_id: event.reviewCardId,
        rating: event.rating,
        fsrs_grade: event.fsrsGrade,
        reviewed_at: event.reviewedAt,
        previous_state: event.previousState,
        next_state: event.nextState,
        previous_due_at: event.previousDueAt,
        next_due_at: event.nextDueAt,
        scheduled_days: event.scheduledDays,
      });
  }

  /** The last rating of a card that is not Hard. Null when it has none. */
  getLastRatingExceptHard(reviewCardId: string): ReviewRating | null {
    return (
      (this.database
        .prepare(
          `
            SELECT rating
            FROM review_events
            WHERE review_card_id = ? AND rating <> 'hard'
            ORDER BY reviewed_at DESC, rowid DESC
            LIMIT 1
          `,
        )
        .pluck()
        .get(reviewCardId) as ReviewRating | undefined) ?? null
    );
  }

  getReviewCard(reviewCardId: string): ReviewCardRecord | null {
    const row = this.database
      .prepare(
        `
          SELECT
            id,
            canonical_form,
            surface,
            meaning,
            grammar_pattern,
            grammar_details,
            romanization,
            sentence_context,
            sentence_translation,
            source_block_id,
            source_content_item_id,
            sentence_context_hash,
            fsrs_state,
            due_at,
            stability,
            difficulty,
            elapsed_days,
            scheduled_days,
            reps,
            lapses,
            last_review_at,
            activation_state,
            created_at,
            updated_at
          FROM review_cards
          WHERE id = ?
          LIMIT 1
        `,
      )
      .get(reviewCardId) as ReviewCardRow | undefined;

    return row ? mapReviewCardRow(row) : null;
  }

  /**
   * Starts waiting cards, the oldest first, while fewer than `limit` active cards have no review.
   * They are due now, so they come after the cards that are due already.
   */
  startWaitingReviewCards(limit: number, now: number): void {
    this.database
      .prepare(
        `
          UPDATE review_cards
          SET activation_state = 'active',
              due_at = MAX(due_at, @now),
              updated_at = @now
          WHERE id IN (
            SELECT id
            FROM review_cards
            WHERE activation_state = 'deferred'
            ORDER BY created_at ASC, rowid ASC
            LIMIT MAX(0, @limit - (
              SELECT COUNT(*)
              FROM review_cards
              WHERE activation_state = 'active' AND reps = 0
            ))
          )
        `,
      )
      .run({ limit, now });
  }

  flushExposureLog(entries: ExposureLogEntry[]): number {
    if (entries.length === 0) {
      return 0;
    }

    const insertEntry = this.database.prepare(
      `
        INSERT OR IGNORE INTO exposure_log (
          block_id,
          token,
          seen_at
        ) VALUES (?, ?, ?)
      `,
    );

    const transaction = this.database.transaction(
      (items: ExposureLogEntry[]) => {
        let written = 0;

        for (const entry of items) {
          const result = insertEntry.run(
            entry.blockId,
            entry.token,
            entry.seenAt,
          );
          written += result.changes;
        }

        return written;
      },
    );

    return transaction(entries);
  }

  countDueReviewCards(now: number): number {
    const row = this.database
      .prepare(
        `
        SELECT COUNT(*) AS total
        FROM review_cards
        WHERE activation_state = 'active'
          AND due_at <= ?
      `,
      )
      .get(now) as { total: number };

    return row.total;
  }

  /**
   * The lesson that was open last and is not finished.
   * Without one: the newest lesson that was never open. Without one: the finished lesson that was open last.
   */
  getLessonToContinue(): LessonToContinue | null {
    const lesson = this.database
      .prepare(
        `
          WITH sentences AS (
            SELECT
              id,
              content_item_id,
              korean,
              ROW_NUMBER() OVER (PARTITION BY content_item_id ORDER BY sentence_ordinal) AS number,
              COUNT(*) OVER (PARTITION BY content_item_id) AS total
            FROM content_blocks
          )
          SELECT
            lessons.id AS contentItemId,
            lessons.title,
            lessons.is_song AS isSong,
            COALESCE(place.is_finished, 0) AS isFinished,
            sentences.korean AS sentence,
            sentences.number AS sentenceNumber,
            sentences.total AS sentenceCount
          FROM content_library_items AS lessons
          LEFT JOIN reading_progress AS place ON place.content_item_id = lessons.id
          INNER JOIN sentences ON sentences.content_item_id = lessons.id
            -- A finished lesson, and one without a place, starts at the first sentence.
            AND CASE
              WHEN place.active_block_id IS NULL OR place.is_finished THEN sentences.number = 1
              ELSE sentences.id = place.active_block_id
            END
          ORDER BY
            CASE
              WHEN place.updated_at IS NULL THEN 1
              WHEN place.is_finished THEN 2
              ELSE 0
            END,
            place.updated_at DESC,
            lessons.created_at DESC
          LIMIT 1
        `,
      )
      .get() as (Omit<LessonToContinue, "isFinished" | "isSong"> & { isFinished: number; isSong: number }) | undefined;

    return lesson ? { ...lesson, isFinished: lesson.isFinished === 1, isSong: lesson.isSong === 1 } : null;
  }

  getStudyDays(now: number): StudyDays {
    const today = toLocalDateKey(now);
    const days = this.database
      .prepare("SELECT study_date FROM study_days ORDER BY study_date")
      .pluck()
      .all() as string[];

    return {
      today,
      thisMonth: days.filter((day) => day.slice(0, 7) === today.slice(0, 7)),
      last: days.filter((day) => day < today).at(-1) ?? null,
      total: days.length,
    };
  }

  /** All of it, or nothing. */
  inOneStep<Result>(work: () => Result): Result {
    return this.database.transaction(work)();
  }

  /** The time of the newest rating since then. */
  getLastRatingTime(since: number): number | null {
    return this.database.prepare("SELECT MAX(reviewed_at) FROM review_events WHERE reviewed_at >= ?").pluck().get(since) as
      | number
      | null;
  }

  deleteStudySession(id: string): void {
    this.database.prepare("DELETE FROM study_sessions WHERE id = ?").run(id);
  }

  /** A round has one end: a new one takes the place of the old one. */
  saveStudySession(input: StudySessionRecord): void {
    this.inOneStep(() => {
      this.database.prepare("DELETE FROM study_sessions WHERE started_at = ?").run(input.startedAt);
      this.insertStudySession(input);
    });
  }

  private insertStudySession(input: StudySessionRecord): void {
    this.database
      .prepare(
        `
          INSERT INTO study_sessions (
            id,
            started_at,
            ended_at,
            study_date,
            cards_reviewed,
            minutes_studied,
            source
          ) VALUES (
            @id,
            @started_at,
            @ended_at,
            @study_date,
            @cards_reviewed,
            @minutes_studied,
            @source
          )
        `,
      )
      .run({
        id: input.id,
        started_at: input.startedAt,
        ended_at: input.endedAt,
        study_date: toLocalDateKey(input.endedAt),
        cards_reviewed: Math.max(0, Math.trunc(input.cardsReviewed)),
        minutes_studied: Math.max(0, Math.trunc(input.minutesStudied)),
        source: input.source,
      });
  }

  listDueReviewCards(now: number, limit: number): DueReviewCard[] {
    const rows = this.database
      .prepare(
        `
        SELECT
          id,
          canonical_form,
          surface,
          meaning,
          grammar_pattern,
          grammar_details,
          romanization,
          sentence_context,
          sentence_translation,
          source_block_id,
          source_content_item_id,
          sentence_context_hash,
          fsrs_state,
          due_at,
          stability,
          difficulty,
          elapsed_days,
          scheduled_days,
          reps,
          lapses,
          last_review_at,
          activation_state,
          created_at,
          updated_at,
          (SELECT title FROM content_library_items WHERE id = source_content_item_id) AS lesson_title
        FROM review_cards
        WHERE activation_state = 'active'
          AND due_at <= ?
        -- Cards of the same moment always have the same order.
        ORDER BY due_at ASC, created_at ASC, id ASC
        LIMIT ?
      `,
      )
      .all(now, limit) as Array<ReviewCardRow & { lesson_title: string | null }>;

    return rows.map((row) => ({ ...mapReviewCardRow(row), lessonTitle: row.lesson_title }));
  }

  /** Gives false when there is no such card. */
  updateReviewCardDetails(
    input: UpdateReviewCardDetailsInput,
    updatedAt: number,
  ): boolean {
    const { changes } = this.database
      .prepare(
        `
        UPDATE review_cards
        SET meaning = @meaning,
            grammar_pattern = @grammar_pattern,
            grammar_details = @grammar_details,
            updated_at = @updated_at
        WHERE id = @id
      `,
      )
      .run({
        id: input.reviewCardId,
        meaning: input.meaning,
        grammar_pattern: input.grammarPattern,
        grammar_details: input.grammarDetails,
        updated_at: updatedAt,
      });

    return changes > 0;
  }

  getKnownWord(canonicalForm: string): KnownWordRecord | null {
    const row = this.database
      .prepare(
        `
        SELECT canonical_form, surface, source, source_detail, created_at, updated_at
        FROM known_words
        WHERE canonical_form = ?
        LIMIT 1
      `,
      )
      .get(canonicalForm) as KnownWordRow | undefined;

    return row ? mapKnownWordRow(row) : null;
  }

  countKnownWords(): number {
    const row = this.database
      .prepare("SELECT COUNT(*) AS total FROM known_words")
      .get() as { total: number };
    return row.total;
  }

  saveKnownWord(record: KnownWordRecord): void {
    this.database
      .prepare(
        `
        INSERT INTO known_words (
          canonical_form,
          surface,
          source,
          source_detail,
          created_at,
          updated_at
        ) VALUES (
          @canonical_form,
          @surface,
          @source,
          @source_detail,
          @created_at,
          @updated_at
        )
        ON CONFLICT(canonical_form) DO UPDATE SET
          surface = excluded.surface,
          source = excluded.source,
          source_detail = excluded.source_detail,
          updated_at = excluded.updated_at
      `,
      )
      .run({
        canonical_form: record.canonicalForm,
        surface: record.surface,
        source: record.source,
        source_detail: record.sourceDetail,
        created_at: record.createdAt,
        updated_at: record.updatedAt,
      });
  }

  deleteKnownWord(canonicalForm: string): void {
    this.database
      .prepare("DELETE FROM known_words WHERE canonical_form = ?")
      .run(canonicalForm);
  }

  findReviewCardByCanonical(
    canonicalForm: string,
    activationStates?: ReviewCardActivationState[],
  ): ReviewCardRecord | null {
    const states =
      activationStates && activationStates.length > 0 ? activationStates : null;
    const stateClause = states
      ? `AND activation_state IN (${states.map(() => "?").join(", ")})`
      : "";
    const row = this.database
      .prepare(
        `
        SELECT
          id,
          canonical_form,
          surface,
          meaning,
          grammar_pattern,
          grammar_details,
          romanization,
          sentence_context,
          sentence_translation,
          source_block_id,
          source_content_item_id,
          sentence_context_hash,
          fsrs_state,
          due_at,
          stability,
          difficulty,
          elapsed_days,
          scheduled_days,
          reps,
          lapses,
          last_review_at,
          activation_state,
          created_at,
          updated_at
        FROM review_cards
        WHERE canonical_form = ?
          ${stateClause}
        ORDER BY created_at DESC
        LIMIT 1
      `,
      )
      .get(canonicalForm, ...(states ?? [])) as ReviewCardRow | undefined;

    return row ? mapReviewCardRow(row) : null;
  }

  setReviewCardActivationState(
    reviewCardId: string,
    activationState: ReviewCardActivationState,
    updatedAt: number,
  ): void {
    this.database
      .prepare(
        `
        UPDATE review_cards
        SET activation_state = @activation_state,
            updated_at = @updated_at
        WHERE id = @id
      `,
      )
      .run({
        id: reviewCardId,
        activation_state: activationState,
        updated_at: updatedAt,
      });
  }

  /** With the end of the round when it was its last card. All of it, or nothing. */
  applyReviewUpdate(card: ReviewCardRecord, event: ReviewEventRecord, session: StudySessionRecord | null = null): void {
    const transaction = this.database.transaction(() => {
      this.lastRatings.remember({ reviewCardId: card.id, ratingId: event.id, studySessionId: session?.id ?? null });
      this.saveReviewCard(card);
      this.saveReviewEvent(event);
      if (session) {
        this.saveStudySession(session);
      }
    });

    transaction();
  }

  findDuplicateCandidates(duplicateCheckText: string): DuplicateCheckResult {
    const normalized = normalizeSearchText(duplicateCheckText);
    if (!normalized) {
      return {
        isDuplicateCandidate: false,
        matchingItemIds: [],
        requiresConfirmation: false,
      };
    }

    const rows = this.database
      .prepare(
        "SELECT id FROM content_library_items WHERE duplicate_check_text = ? ORDER BY created_at DESC",
      )
      .all(normalized) as Array<{ id: string }>;

    return {
      isDuplicateCandidate: rows.length > 0,
      matchingItemIds: rows.map((row) => row.id),
      requiresConfirmation: rows.length > 0,
    };
  }

  saveContent(input: SaveContentDraft): SaveContentResult {
    const duplicateCheck = this.findDuplicateCandidates(
      input.item.duplicateCheckText,
    );
    if (duplicateCheck.requiresConfirmation && !input.confirmDuplicate) {
      const warning: DuplicateWarningResult = {
        ok: false,
        reason: "duplicate-warning",
        message:
          "You already have this lesson.",
        matchingItemIds: duplicateCheck.matchingItemIds,
      };

      return warning;
    }

    if (input.blocks.length === 0) {
      const failure: SaveContentFailure = {
        ok: false,
        reason: "invalid-input",
        message: "At least one sentence block is required to save content.",
      };

      return failure;
    }

    const insertItem = this.database.prepare(
      `
        INSERT INTO content_library_items (
          id,
          title,
          source_type,
          is_song,
          difficulty,
          source_locator,
          provenance_label,
          provenance_detail,
          search_text,
          duplicate_check_text,
          created_at
        ) VALUES (
          @id,
          @title,
          @source_type,
          @is_song,
          @difficulty,
          @source_locator,
          @provenance_label,
          @provenance_detail,
          @search_text,
          @duplicate_check_text,
          @created_at
        )
      `,
    );

    const insertBlock = this.database.prepare(
      `
        INSERT INTO content_blocks (
          id,
          content_item_id,
          sentence_ordinal,
          korean,
          romanization,
          tokens_json,
          annotations_json,
          difficulty,
          source_type,
          audio_offset,
          starts_paragraph,
          created_at
        ) VALUES (
          @id,
          @content_item_id,
          @sentence_ordinal,
          @korean,
          @romanization,
          @tokens_json,
          @annotations_json,
          @difficulty,
          @source_type,
          @audio_offset,
          @starts_paragraph,
          @created_at
        )
      `,
    );

    const insertSourceRecord = this.database.prepare(
      `
        INSERT INTO content_source_records (
          content_item_id,
          origin_mode,
          file_path,
          url,
          session_id,
          display_source,
          requested_difficulty,
          validated_difficulty,
          captured_at
        ) VALUES (
          @content_item_id,
          @origin_mode,
          @file_path,
          @url,
          @session_id,
          @display_source,
          @requested_difficulty,
          @validated_difficulty,
          @captured_at
        )
      `,
    );

    const insertGenerationRequest = this.database.prepare(
      `
        INSERT INTO generation_requests (
          session_id,
          topic,
          requested_difficulty,
          validated_difficulty,
          validation_outcome,
          generator_model,
          validator_model,
          created_at
        ) VALUES (
          @session_id,
          @topic,
          @requested_difficulty,
          @validated_difficulty,
          @validation_outcome,
          @generator_model,
          @validator_model,
          @created_at
        )
      `,
    );

    const transaction = this.database.transaction(() => {
      insertItem.run({
        id: input.item.id,
        title: input.item.title,
        source_type: input.item.sourceType,
        is_song: input.item.isSong ? 1 : 0,
        difficulty: input.item.difficulty,
        source_locator: input.item.sourceLocator,
        provenance_label: input.item.provenanceLabel,
        provenance_detail: input.item.provenanceDetail,
        search_text: input.item.searchText,
        duplicate_check_text: input.item.duplicateCheckText,
        created_at: input.item.createdAt,
      });

      for (const block of input.blocks) {
        insertBlock.run({
          id: block.id,
          content_item_id: block.contentItemId,
          sentence_ordinal: block.sentenceOrdinal,
          korean: block.korean,
          romanization: block.romanization,
          tokens_json: block.tokens ? JSON.stringify(block.tokens) : null,
          annotations_json: JSON.stringify(block.annotations),
          difficulty: block.difficulty,
          source_type: block.sourceType,
          audio_offset: block.audioOffset,
          starts_paragraph: block.startsParagraph ? 1 : 0,
          created_at: block.createdAt,
        });
      }

      insertSourceRecord.run({
        content_item_id: input.sourceRecord.contentItemId,
        origin_mode: input.sourceRecord.originMode,
        file_path: input.sourceRecord.filePath,
        url: input.sourceRecord.url,
        session_id: input.sourceRecord.sessionId,
        display_source: input.sourceRecord.displaySource,
        requested_difficulty: input.sourceRecord.requestedDifficulty,
        validated_difficulty: input.sourceRecord.validatedDifficulty,
        captured_at: input.sourceRecord.capturedAt,
      });

      if (input.generationRequest) {
        insertGenerationRequest.run({
          session_id: input.generationRequest.sessionId,
          topic: input.generationRequest.topic,
          requested_difficulty: input.generationRequest.requestedDifficulty,
          validated_difficulty: input.generationRequest.validatedDifficulty,
          validation_outcome: input.generationRequest.validationOutcome,
          generator_model: input.generationRequest.generatorModel,
          validator_model: input.generationRequest.validatorModel,
          created_at: input.generationRequest.createdAt,
        });
      }
    });

    transaction();

    return {
      ok: true,
      item: {
        id: input.item.id,
        title: input.item.title,
        sourceType: input.item.sourceType,
        isSong: input.item.isSong,
        difficulty: input.item.difficulty,
        difficultyBadge: input.item.difficultyLabel,
        provenanceLabel: input.item.provenanceLabel,
        provenanceDetail: input.item.provenanceDetail,
        createdAt: input.item.createdAt,
        blockCount: input.blocks.length,
      },
      blocks: input.blocks.map((block) => ({
        id: block.id,
        korean: block.korean,
        romanization: block.romanization,
        tokens: block.tokens,
        annotations: block.annotations,
        difficulty: block.difficulty,
        sourceType: block.sourceType,
        audioOffset: block.audioOffset,
        sentenceOrdinal: block.sentenceOrdinal,
        ...(block.startsParagraph && { startsParagraph: block.startsParagraph }),
        createdAt: block.createdAt,
      })),
    };
  }
}

/** After a way back, the version before can delete lines, so line 1 can have a mark. There is no space above it. */
function withoutFirstMark(rows: ContentBlockRow[]): ContentBlockRow[] {
  return rows.map((row, index) => (index === 0 ? { ...row, starts_paragraph: 0 } : row));
}

function mapBlockRow(
  row: ContentBlockRow,
): SaveContentSuccess["blocks"][number] {
  return {
    id: row.id,
    korean: row.korean,
    romanization: row.romanization,
    tokens: row.tokens_json ? (JSON.parse(row.tokens_json) as Token[]) : null,
    annotations: JSON.parse(row.annotations_json) as Record<
      string,
      Annotation | null
    >,
    difficulty: row.difficulty,
    sourceType: row.source_type,
    audioOffset: row.audio_offset,
    sentenceOrdinal: row.sentence_ordinal,
    ...(row.starts_paragraph && { startsParagraph: true as const }),
    createdAt: row.created_at,
  };
}

function mapReadingBlockRow(row: ContentBlockRow): ReadingBlock {
  const tokens = row.tokens_json
    ? (JSON.parse(row.tokens_json) as Token[])
    : createDerivedTokens(row.korean);

  return {
    id: row.id,
    contentItemId: row.content_item_id,
    korean: row.korean,
    ...(row.translation && { translation: row.translation }),
    romanization: row.romanization,
    tokens: tokens.map((token, index) => {
      const readingToken: ReadingBlock["tokens"][number] = {
        index,
        surface: token.surface,
      };

      if (typeof token.normalized === "string") {
        readingToken.normalized = token.normalized;
      }

      if (typeof token.start === "number") {
        readingToken.start = token.start;
      }

      if (typeof token.end === "number") {
        readingToken.end = token.end;
      }

      return readingToken;
    }),
    audioOffset: row.audio_offset,
    sentenceOrdinal: row.sentence_ordinal,
    ...(row.starts_paragraph && { startsParagraph: true as const }),
  };
}

function createDerivedTokens(text: string): Token[] {
  return localJsSegmenter.tokenize(text).map((surface) => ({
    surface,
    normalized: surface,
  }));
}

function mapAnnotationCacheRow(row: AnnotationCacheRow, language: MeaningLanguage): AnnotationCacheEntry {
  const response = parseAnnotationResponseJson(row.response_json);

  return {
    id: row.id,
    canonicalForm: row.canonical_form,
    sentenceContextHash: row.sentence_context_hash,
    surface: normalizeCachedField(response.surface, row.surface),
    meaning: normalizeCachedField(response.meaning, row.meaning),
    romanization: row.romanization,
    pattern: normalizeCachedField(response.pattern, row.part_of_speech),
    register: normalizeCachedField(response.register, language === "en" ? "Unknown register" : ""),
    sentenceTranslation: normalizeCachedField(
      response.sentenceTranslation ?? response.sentence_translation,
      row.grammar_note,
    ),
    grammarExplanation: row.grammar_explanation,
    modelId: row.model_id,
    responseJson: row.response_json,
    createdAt: row.created_at,
    refreshedAt: row.refreshed_at,
    staleAfter: row.stale_after,
    lastServedAt: row.last_served_at,
    refreshState: row.refresh_state,
  };
}

function parseAnnotationResponseJson(value: string): AnnotationResponseJson {
  try {
    return JSON.parse(value) as AnnotationResponseJson;
  } catch {
    return {};
  }
}

function normalizeCachedField(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : fallback;
}

function mapReviewCardRow(row: ReviewCardRow): ReviewCardRecord {
  return {
    id: row.id,
    canonicalForm: row.canonical_form,
    surface: row.surface,
    meaning: row.meaning,
    grammarPattern: row.grammar_pattern,
    grammarDetails: row.grammar_details,
    romanization: row.romanization,
    sentenceContext: row.sentence_context,
    sentenceTranslation: row.sentence_translation,
    sourceBlockId: row.source_block_id,
    sourceContentItemId: row.source_content_item_id,
    sentenceContextHash: row.sentence_context_hash,
    fsrsState: row.fsrs_state,
    dueAt: row.due_at,
    stability: row.stability,
    difficulty: row.difficulty,
    elapsedDays: row.elapsed_days,
    scheduledDays: row.scheduled_days,
    reps: row.reps,
    lapses: row.lapses,
    lastReviewAt: row.last_review_at,
    activationState: row.activation_state,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapKnownWordRow(row: KnownWordRow): KnownWordRecord {
  return {
    canonicalForm: row.canonical_form,
    surface: row.surface,
    source: row.source,
    sourceDetail: row.source_detail,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toLocalDateKey(timestamp: number): string {
  const date = new Date(timestamp)
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')

  return `${year}-${month}-${day}`
}
