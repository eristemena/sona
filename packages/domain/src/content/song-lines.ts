import type { ParagraphLine } from "./paragraphs.js";

/** Signs without a width, as some web pages have them. */
const HIDDEN = /[\u200b\u2060\ufeff]/g;
/** The Hangul fillers count as letters, but nobody can see them. */
const ONLY_FILLERS = /^[\s\u115f\u1160\u3164\uffa0]*$/;

/**
 * The lines of a song, as the learner pasted them. It is cut only at the end of a line. Empty lines are not lines, but the
 * next one starts a verse. The page counts with it too, so the numbers there are the numbers of the saved song.
 */
export function splitSongParagraphs(text: string): ParagraphLine[] {
  const lines: ParagraphLine[] = [];
  let isAfterEmpty = false;

  for (const part of text.replace(HIDDEN, "").split(/\r\n|[\n\r\u2028\u2029]/)) {
    const korean = part.replace(/\s+/g, " ").trim();
    if (ONLY_FILLERS.test(korean)) {
      isAfterEmpty = lines.length > 0;
    } else {
      lines.push({ korean, startsParagraph: isAfterEmpty });
      isAfterEmpty = false;
    }
  }

  return lines;
}

export const splitSongLines = (text: string): string[] => splitSongParagraphs(text).map(({ korean }) => korean);
