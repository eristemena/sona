/** Signs without a width, as some web pages have them. */
const HIDDEN = /[\u200b\u2060\ufeff]/g;
/** The Hangul fillers count as letters, but nobody can see them. */
const ONLY_FILLERS = /^[\s\u115f\u1160\u3164\uffa0]*$/;

/**
 * The lines of a song, as the learner pasted them. It is cut only at the end of a line, and empty lines do not count.
 * The page counts with it too, so the number there is the number of saved lines.
 */
export function splitSongLines(text: string): string[] {
  return text
    .replace(HIDDEN, "")
    .split(/\r\n|[\n\r\u2028\u2029]/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter((line) => !ONLY_FILLERS.test(line));
}
