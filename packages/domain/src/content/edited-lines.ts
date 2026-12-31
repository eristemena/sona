import { moveMarks, type ParagraphLine } from "./paragraphs.js";
import { cleanLine, isEmptyLine, splitSongParagraphs } from "./song-lines.js";

/** A line of a saved lesson, or one of a page. */
export interface LessonLine {
  korean: string;
  startsParagraph?: boolean;
}

/** `same`: the same text in the same order. `moved`: the same text at another place. `changed`: another text. */
export type LineKind = "same" | "moved" | "changed";

/** The old line that a row belongs to. */
export interface OldLine {
  /** Its place in the old lines, from 0. */
  index: number;
  kind: LineKind;
}

export interface LineChanges {
  same: number;
  moved: number;
  changed: number;
  added: number;
  deleted: number;
  spacesAdded: number;
  spacesRemoved: number;
}

/** The rows of the text field, with their spaces. One row is one line, as in a song. */
export const readRows = splitSongParagraphs;

/** The lines as they are saved. An empty one is none, and its space goes to the next line. */
export function toSavedLines(lines: LessonLine[]): ParagraphLine[] {
  const cleaned = lines.map(({ korean }) => cleanLine(korean));
  const starts = moveMarks(
    lines.map(({ startsParagraph = false }, index) => ({ startsParagraph, isGone: isEmptyLine(cleaned[index]!) })),
  );
  return cleaned.flatMap((korean, index) => (isEmptyLine(korean) ? [] : [{ korean, startsParagraph: starts[index]! }]));
}

/** The text of the field: one row for each line, and an empty row for each space. */
export const writeText = (lines: LessonLine[]): string =>
  toSavedLines(lines)
    .map(({ korean, startsParagraph }, index) => `${index === 0 ? "" : startsParagraph ? "\n\n" : "\n"}${korean}`)
    .join("");

/** With more pairs of lines than this at one place, no row is found by its letters. That would take too long. */
const MOST_PAIRS_OF_LINES = 2_000_000;

/**
 * For each row the old line that it belongs to, or null for a new one. The page counts with it, and the server saves with
 * it, so both say the same.
 *
 * 1. The most lines that can stay in their order. 2. Equal lines that are left. 3. Lines that are like each other, only
 * between two lines that stay.
 */
export function matchLines(old: LessonLine[], rows: LessonLine[]): Array<OldLine | null> {
  const before = old.map(({ korean }) => cleanLine(korean));
  const after = rows.map(({ korean }) => cleanLine(korean));
  const found = after.map((): OldLine | null => null);
  const isTaken = before.map(isEmptyLine);
  const take = (row: number, index: number, kind: LineKind) => {
    found[row] = { index, kind };
    isTaken[index] = true;
  };

  let start = 0;
  while (start < before.length && start < after.length && before[start] === after[start]) {
    take(start, start, "same");
    start += 1;
  }
  let oldEnd = before.length;
  let end = after.length;
  while (oldEnd > start && end > start && before[oldEnd - 1] === after[end - 1]) {
    oldEnd -= 1;
    end -= 1;
    take(end, oldEnd, "same");
  }

  for (const { index, row } of findLongestOrder(before, after, start, oldEnd, end)) {
    take(row, index, "same");
  }

  const left = new Map<string, number[]>();
  for (let index = start; index < oldEnd; index += 1) {
    if (!isTaken[index]) {
      addTo(left, before[index]!, index);
    }
  }
  for (let row = start; row < end; row += 1) {
    const index = found[row] ? undefined : left.get(after[row]!)?.shift();
    if (index !== undefined) {
      take(row, index, "moved");
    }
  }

  let oldFrom = start;
  let from = start;
  for (let row = start; row <= end; row += 1) {
    const line = row === end ? null : found[row]!;
    if (row < end && line?.kind !== "same") {
      continue;
    }
    const oldTo = line ? line.index : oldEnd;
    const oldLines = range(oldFrom, oldTo).filter((index) => !isTaken[index]);
    const newRows = range(from, row).filter((index) => !found[index]);
    for (const { index, row: changedRow } of findChangedRows(before, after, oldLines, newRows)) {
      take(changedRow, index, "changed");
    }
    oldFrom = oldTo + 1;
    from = row + 1;
  }

  return found;
}

/** What the page says about the changes. */
export function countChanges(old: LessonLine[], rows: LessonLine[], found: Array<OldLine | null>): LineChanges {
  const count = (kind: LineKind) => found.filter((line) => line?.kind === kind).length;
  const seen = old.filter(({ korean }) => !isEmptyLine(cleanLine(korean))).length;
  const kept = found.filter(Boolean).length;
  const same = count("same");
  const spaces = same > 0 ? compareSpaces(old, rows, found) : { added: [], removed: 0 };

  return {
    same,
    moved: count("moved"),
    changed: count("changed"),
    added: found.length - kept,
    deleted: seen - kept,
    spacesAdded: spaces.added.length,
    spacesRemoved: spaces.removed,
  };
}

/** The rows with a space before them that the learner added. */
export const findNewSpaces = (old: LessonLine[], rows: LessonLine[], found: Array<OldLine | null>): number[] =>
  found.some((line) => line?.kind === "same") ? compareSpaces(old, rows, found).added : [];

/**
 * Spaces are counted between two lines that stay. So a new first line of a paragraph changes none. A space that went away
 * with its paragraph does not count, and it can come back with a paragraph at another place.
 */
function compareSpaces(old: LessonLine[], rows: LessonLine[], found: Array<OldLine | null>) {
  const stays = new Set(found.flatMap((line) => (line?.kind === "same" ? [line.index] : [])));
  const isKept = new Set(found.flatMap((line) => (line && line.kind !== "moved" ? [line.index] : [])));
  const marksOf = (isGone: (index: number) => boolean) =>
    moveMarks(old.map(({ startsParagraph = false }, index) => ({ startsParagraph, isGone: isGone(index) })));
  const before = findBetween(marksOf((index) => !isKept.has(index)), (index) => stays.has(index));
  const after = findBetween(
    rows.map(({ startsParagraph }, index) => startsParagraph === true && index > 0),
    (index) => found[index]?.kind === "same",
  );
  /** The old line of this row had a space before it too, so this one is the old one of two. */
  const isOld = (row: number) => {
    const line = found[row];
    return line != null && line.kind !== "moved" && old[line.index]!.startsParagraph === true;
  };

  let removed = 0;
  const added = after.flatMap((spaces, place) => {
    const difference = spaces.length - before[place]!.length;
    removed += Math.max(0, -difference);
    return [...spaces.filter((row) => !isOld(row)), ...spaces.filter(isOld)].slice(0, Math.max(0, difference));
  });
  const all = marksOf((index) => isEmptyLine(cleanLine(old[index]!.korean))).filter(Boolean).length;
  const wentAway = all - before.flat().length;
  return { added: added.slice(0, Math.max(0, added.length - wentAway)), removed };
}

/** The places of the marks, in one list up to each line that stays, and in one after the last. */
function findBetween(marks: boolean[], stays: (index: number) => boolean): number[][] {
  const lists: number[][] = [[]];
  marks.forEach((isMarked, index) => {
    if (isMarked) {
      lists.at(-1)!.push(index);
    }
    if (stays(index)) {
      lists.push([]);
    }
  });
  return lists;
}

/** The most equal lines in the same order. (Hunt and Szymanski: only the equal pairs are looked at.) */
function findLongestOrder(before: string[], after: string[], start: number, oldEnd: number, end: number) {
  const places = new Map<string, number[]>();
  for (let index = start; index < oldEnd; index += 1) {
    addTo(places, before[index]!, index);
  }

  interface Step {
    index: number;
    row: number;
    previous: Step | null;
  }
  /** The best last step for each length. */
  const best: Step[] = [];
  for (let row = start; row < end; row += 1) {
    // From the last place to the first, so a row is not used two times in one order.
    const equal = places.get(after[row]!) ?? [];
    for (let place = equal.length - 1; place >= 0; place -= 1) {
      const index = equal[place]!;
      let low = 0;
      let high = best.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (best[middle]!.index < index) {
          low = middle + 1;
        } else {
          high = middle;
        }
      }
      best[low] = { index, row, previous: low > 0 ? best[low - 1]! : null };
    }
  }

  const order: Step[] = [];
  for (let step = best.at(-1) ?? null; step; step = step.previous) {
    order.push(step);
  }
  return order;
}

/** At one place: for each old line the first free row that is like it. */
function findChangedRows(before: string[], after: string[], oldLines: number[], newRows: number[]) {
  if (oldLines.length === 1 && newRows.length === 1) {
    return [{ index: oldLines[0]!, row: newRows[0]! }];
  }
  if (oldLines.length === 0 || newRows.length === 0 || oldLines.length * newRows.length > MOST_PAIRS_OF_LINES) {
    return [];
  }

  const rowsWith = new Map<string, number[]>();
  const sizes = newRows.map((row, place) => {
    const pairs = letterPairs(after[row]!);
    pairs.forEach((pair) => addTo(rowsWith, pair, place));
    return pairs.size;
  });

  const isFree = newRows.map(() => true);
  /** No row before this one is free, so nobody has to look at them again. */
  let firstFree = 0;
  const common = new Int32Array(newRows.length);

  return oldLines.flatMap((index) => {
    const pairs = letterPairs(before[index]!);
    common.fill(0, firstFree);
    for (const pair of pairs) {
      const places = rowsWith.get(pair) ?? [];
      // From the last one, so it can stop at the first free row.
      for (let at = places.length - 1; at >= 0 && places[at]! >= firstFree; at -= 1) {
        common[places[at]!]! += 1;
      }
    }

    for (let place = firstFree; place < newRows.length; place += 1) {
      if (isFree[place] && common[place]! > 0 && common[place]! * 2 >= Math.min(pairs.size, sizes[place]!)) {
        isFree[place] = false;
        while (isFree[firstFree] === false) {
          firstFree += 1;
        }
        return [{ index, row: newRows[place]! }];
      }
    }
    return [];
  });
}

/** Two letters that stand together, without blanks. Single ones do not work: 요, 가 and 를 stand in nearly all lines. */
export function letterPairs(line: string): Set<string> {
  const letters = [...line.replace(/\s/g, "")];
  return new Set(letters.length < 2 ? letters : letters.slice(1).map((letter, index) => letters[index]! + letter));
}

function addTo<Key>(lists: Map<Key, number[]>, key: Key, value: number) {
  const list = lists.get(key);
  if (list) {
    list.push(value);
  } else {
    lists.set(key, [value]);
  }
}

const range = (from: number, to: number) => Array.from({ length: Math.max(0, to - from) }, (_, index) => from + index);

const MOST_WORDS_IN_QUESTION = 12;

/** What the question says before a save that takes cards away. */
export function describeLostCards(words: string[]): string {
  const more = words.length - MOST_WORDS_IN_QUESTION;
  const list = `${words.slice(0, MOST_WORDS_IN_QUESTION).join(", ")}${more > 0 ? ` and ${more} more` : ""}`;
  return words.length === 1
    ? `1 card will be lost: ${list}. Its word is not in the new lines.`
    : `${words.length} cards will be lost: ${list}. Their words are not in the new lines.`;
}
