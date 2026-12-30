import { splitKoreanArticleSentences } from "./sentence-splitter.js";

/** One line of a lesson. The mark means: a new paragraph or verse starts here, so there is a space before it. */
export interface ParagraphLine {
  korean: string;
  startsParagraph: boolean;
}

const countSigns = (text: string) => text.replace(/\s+/g, "").length;

/** So many signs stand before each paragraph. An empty line ends the one before it. */
function findParagraphs(text: string): Set<number> {
  const starts = new Set<number>();
  let signs = 0;

  for (const line of text.split(/\r\n|[\n\r]/)) {
    const count = countSigns(line);
    if (count === 0 && signs > 0) {
      starts.add(signs);
    }
    signs += count;
  }

  return starts;
}

/**
 * The sentences of a text, cut as always, and where its paragraphs start. The cut changes only blanks, so a sentence is
 * found again by the number of signs before it. An empty line inside a sentence that was not cut there gives no mark.
 *
 * `shownText` has the same signs, with the line breaks that the learner sees. A web page has more of them in its file.
 */
export function splitTextParagraphs(text: string, shownText = text): ParagraphLine[] {
  const starts = findParagraphs(shownText);
  let signs = 0;

  return splitKoreanArticleSentences(text).map((korean) => {
    const startsParagraph = starts.has(signs);
    signs += countSigns(korean);
    return { korean, startsParagraph };
  });
}

/**
 * The marks after some lines went away. The mark of such a line goes on to the next one that stays. So a paragraph keeps
 * its space, two spaces become one, and line 1 has none.
 */
export function moveMarks(lines: Array<{ startsParagraph: boolean; isGone: boolean }>): boolean[] {
  let isFirst = true;
  let isWaiting = false;

  return lines.map(({ isGone, startsParagraph }) => {
    const isMarked = isWaiting || startsParagraph;
    isWaiting = isGone && isMarked;
    if (isGone) {
      return false;
    }

    const hasSpace = isMarked && !isFirst;
    isFirst = false;
    return hasSpace;
  });
}
