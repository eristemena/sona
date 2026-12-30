import { describe, expect, it } from "vitest";

import { extractArticleSource } from "../../packages/domain/src/content/article-source.js";
import { moveMarks, splitTextParagraphs, type ParagraphLine } from "../../packages/domain/src/content/paragraphs.js";
import { splitKoreanArticleSentences } from "../../packages/domain/src/content/sentence-splitter.js";
import { splitSongLines, splitSongParagraphs } from "../../packages/domain/src/content/song-lines.js";

/** A line that starts a paragraph has a "/" before it. */
const show = (lines: ParagraphLine[]) => lines.map(({ korean, startsParagraph }) => `${startsParagraph ? "/ " : ""}${korean}`);
const song = (text: string) => show(splitSongParagraphs(text));
const text = (value: string) => show(splitTextParagraphs(value));
function page(html: string) {
  const { shownText, text } = extractArticleSource(`<html><body>${html}</body></html>`);
  expect(splitTextParagraphs(text, shownText).map(({ korean }) => korean)).toEqual(splitKoreanArticleSentences(text));
  return show(splitTextParagraphs(text, shownText));
}

const LONG = "주전자가 노래를 부르면 고양이가 춤을 추고 ".repeat(8).trim();

describe("a song", () => {
  it.each([
    ["one empty line", "물이 끓어\n차를 마셔\n\n비가 와", ["물이 끓어", "차를 마셔", "/ 비가 와"]],
    ["many empty lines", "물이 끓어\n\n\n\n비가 와", ["물이 끓어", "/ 비가 와"]],
    ["a line with only blanks", "물이 끓어\n \t\u00a0\u3000\n비가 와", ["물이 끓어", "/ 비가 와"]],
    ["empty lines before and after", "\n\n물이 끓어\n비가 와\n\n\n", ["물이 끓어", "비가 와"]],
    ["line breaks from Windows", "물이 끓어\r\n차를 마셔\r\n\r\n비가 와", ["물이 끓어", "차를 마셔", "/ 비가 와"]],
    ["line breaks from an old Mac", "물이 끓어\r차를 마셔\r\r비가 와", ["물이 끓어", "차를 마셔", "/ 비가 와"]],
    [
      "a hidden sign inside line 1, and a line with only a filler",
      "물이\u200b 끓\u2060어\n\u3164\n차를 마셔\n비가 와\n\n\ufeff우산이 없어",
      ["물이 끓어", "/ 차를 마셔", "비가 와", "/ 우산이 없어"],
    ],
    ["the same line twice", "야호\n\n야호\n야호", ["야호", "/ 야호", "야호"]],
    ["no text", " \n\u200b\n", []],
  ])("%s", (_name, value, lines) => {
    expect(song(value)).toEqual(lines);
    expect(splitSongLines(value)).toEqual(lines.map((line) => line.replace("/ ", "")));
  });
});

describe("a text", () => {
  it.each([
    ["one empty line", "물이 끓어요. 차를 마셔요.\n\n비가 와요.", ["물이 끓어요.", "차를 마셔요.", "/ 비가 와요."]],
    ["many empty lines", "물이 끓어요.\n\n\n\n비가 와요. 추워요.", ["물이 끓어요.", "/ 비가 와요.", "추워요."]],
    ["a line with only blanks", "물이 끓어요.\n \t\u00a0\n비가 와요.", ["물이 끓어요.", "/ 비가 와요."]],
    ["empty lines before and after", "\n \n물이 끓어요.\n비가 와요.\n\n", ["물이 끓어요.", "비가 와요."]],
    ["one line break from Windows", "물이 끓어요.\r\n비가 와요.", ["물이 끓어요.", "비가 와요."]],
    ["an empty line from Windows", "물이 끓어요.\r\n차를 마셔요.\r\n\r\n비가 와요.", ["물이 끓어요.", "차를 마셔요.", "/ 비가 와요."]],
    ["a hidden sign inside line 1", "물이\u200b 끓어요.\n\n비가 와요.", ["물이\u200b 끓어요.", "/ 비가 와요."]],
    ["no empty line", "물이 끓어요.\n비가 와요.", ["물이 끓어요.", "비가 와요."]],
    ["no text", " \n ", []],
  ])("%s", (_name, value, lines) => {
    expect(text(value)).toEqual(lines);
    expect(splitKoreanArticleSentences(value)).toEqual(lines.map((line) => line.replace("/ ", "")));
  });

  it("has no space for an empty line inside a line that is not cut there", () => {
    const value = `제목\n \n${LONG}.\n\n비가 와요.`;
    const lines = splitTextParagraphs(value);
    expect(lines.map(({ korean }) => korean)).toEqual(splitKoreanArticleSentences(value));
    expect(lines[0]!.korean).toMatch(/^제목 +주전자가/);
    expect(lines.map(({ startsParagraph }) => startsParagraph)).toEqual([false, true]);
  });
});

describe("a web page", () => {
  it.each([
    ["paragraphs", "<p>물이 끓어요. 차를 마셔요.</p><p>비가 와요.</p>\n<p>추워요.</p>", ["물이 끓어요.", "차를 마셔요.", "/ 비가 와요.", "/ 추워요."]],
    ["one <br> and a line break in the file", "물이 끓어요.<br>\n차를 마셔요.<br/>\r\n비가 와요.", ["물이 끓어요.", "차를 마셔요.", "비가 와요."]],
    ["two <br>", "물이 끓어요.<br>\n<br>\n비가 와요.<br><br />추워요.", ["물이 끓어요.", "/ 비가 와요.", "/ 추워요."]],
    ["a line break inside a paragraph", "<p>물이 끓어요.\r\n차를 마셔요.</p>\r\n\r\n<p>비가 와요.</p>", ["물이 끓어요.", "차를 마셔요.", "/ 비가 와요."]],
    ["simple boxes", "<div>물이 끓어요.</div>\n<div>비가 와요.</div>", ["물이 끓어요.", "비가 와요."]],
    ["an empty box", "<div>물이 끓어요.</div><div>&nbsp;</div><div>비가 와요.</div>", ["물이 끓어요.", "/ 비가 와요."]],
    ["a script between them", "<p>물이 끓어요.</p><script>a\n\nb</script><p>비가 와요.</p>", ["물이 끓어요.", "/ 비가 와요."]],
  ])("%s", (_name, html, lines) => {
    expect(page(html)).toEqual(lines);
  });
});

describe("a space when lines go away", () => {
  /** "/5" starts a paragraph, "-6" goes away. */
  const after = (lines: string) => {
    const all = lines.split(" ");
    const marks = moveMarks(all.map((line) => ({ startsParagraph: line.includes("/"), isGone: line.includes("-") })));
    return all.flatMap((line, index) => (line.includes("-") ? [] : [`${marks[index] ? "/" : ""}${line.replace("/", "")}`])).join(" ");
  };

  it.each([
    ["the first line of a paragraph", "1 2 -/3 4", "1 2 /4"],
    ["two of them", "1 2 -/3 -4 5", "1 2 /5"],
    ["a whole paragraph", "1 2 -/3 -4 /5 6", "1 2 /5 6"],
    ["the first lines of the lesson", "-1 -2 /3 4", "3 4"],
    ["the last paragraph", "1 2 -/3 -4", "1 2"],
    ["another line", "1 -2 /3 -4 5", "1 /3 5"],
    ["nothing", "1 /2 3 /4", "1 /2 3 /4"],
    ["an old mark on line 1", "/1 2 /3", "1 2 /3"],
    ["everything", "-1 -/2", ""],
  ])("%s", (_name, before, expected) => {
    expect(after(before)).toBe(expected);
  });
});
