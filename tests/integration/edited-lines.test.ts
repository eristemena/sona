import { describe, expect, it } from "vitest";

import { matchLines, countChanges, readRows, toSavedLines, writeText } from "../../packages/domain/src/content/edited-lines.js";

const LINES = [
  "고양이가 월세를 내요",
  "나는 아직 자고 있어요",
  "그래서 오늘도 고양이가 나 대신 시장에 가서 생선을 사요",
  "월세 월세 월세를 내요",
  "냉장고가 밤마다 노래해요",
  "월세 월세 월세를 내요",
  "우유는 벌써 잠들었어요",
];
const LONG = LINES[2]!;
const PIECES = ["그래서 오늘도 고양이가", "나 대신 시장에 가서", "생선을 사요"];

type Line = { korean: string; startsParagraph: boolean };
/** "/ " before a line is a space. */
const read = (lines: string[]): Line[] =>
  lines.map((line) => ({ korean: line.replace(/^\/ /, ""), startsParagraph: line.startsWith("/ ") }));
/** "1" stays, "1m" moved, "1c" changed, "new". The number is the one of the old line. */
const show = (old: string[], rows: string[]) =>
  matchLines(read(old), read(rows))
    .map((from) => (from ? `${from.index + 1}${{ same: "", moved: "m", changed: "c" }[from.kind]}` : "new"))
    .join(" ");
const count = (old: string[], rows: string[]) => {
  const all = countChanges(read(old), read(rows), matchLines(read(old), read(rows)));
  return Object.fromEntries(Object.entries(all).filter(([, number]) => number > 0));
};

describe("the text of a lesson", () => {
  it("has one row for each line, and one empty row for each space", () => {
    const lines = read(["하나", "둘", "/ 셋", "/ 넷"]);
    expect(writeText(lines)).toBe("하나\n둘\n\n셋\n\n넷");
    expect(readRows(writeText(lines))).toEqual(lines);
    expect(writeText([])).toBe("");
  });

  it("is read as a song is: blanks, hidden signs, all line breaks, and many empty rows", () => {
    expect(readRows("\n\n  하나  둘 \r\n셋\u200b넷\u2028다섯\n \u3000\n\n여섯\n\n")).toEqual(
      read(["하나 둘", "셋넷", "다섯", "/ 여섯"]),
    );
  });

  it("shows an old line with a line break as one row, and it is still the same line", () => {
    const old = [{ korean: "하나\n둘" }, { korean: "  셋\u200b  넷 " }];
    expect(writeText(old)).toBe("하나 둘\n셋 넷");
    expect(matchLines(old, readRows(writeText(old))).map((from) => from?.kind)).toEqual(["same", "same"]);
  });

  it("has no row for an old line that nobody can see. Its space goes to the next one, and nothing is counted", () => {
    const old = [{ korean: "하나" }, { korean: "\u3164", startsParagraph: true }, { korean: "둘" }];
    expect(writeText(old)).toBe("하나\n\n둘");
    const rows = readRows(writeText(old));
    expect(countChanges(old, rows, matchLines(old, rows))).toEqual({
      same: 2, moved: 0, changed: 0, added: 0, deleted: 0, spacesAdded: 0, spacesRemoved: 0,
    });
  });

  it("is made clean in the same way when it comes as lines", () => {
    expect(toSavedLines([{ korean: " 하나\n둘 " }, { korean: " ", startsParagraph: true }, { korean: "셋" }])).toEqual(
      read(["하나 둘", "/ 셋"]),
    );
    expect(toSavedLines([{ korean: "", startsParagraph: true }, { korean: "하나", startsParagraph: true }])).toEqual(read(["하나"]));
  });
});

describe("finding the same lines", () => {
  it.each<[string, string[], string]>([
    ["nothing changed", LINES, "1 2 3 4 5 6 7"],
    ["only blanks", LINES.map((line) => `  ${line.replace(" ", "  ")} `), "1 2 3 4 5 6 7"],
    ["cut in two", [...LINES.slice(0, 2), PIECES[0]!, `${PIECES[1]} ${PIECES[2]}`, ...LINES.slice(3)], "1 2 3c new 4 5 6 7"],
    ["cut in three", [...LINES.slice(0, 2), ...PIECES, ...LINES.slice(3)], "1 2 3c new new 4 5 6 7"],
    ["joined", [`${LINES[0]} ${LINES[1]}`, ...LINES.slice(2)], "1c 3 4 5 6 7"],
    [
      "a cut and a join side by side",
      [...LINES.slice(0, 2), PIECES[0]!, `${PIECES[1]} ${PIECES[2]} ${LINES[3]}`, ...LINES.slice(4)],
      "1 2 3c 4c 5 6 7",
    ],
    ["the second chorus is changed", LINES.with(5, "월세 월세 월세를 안 내요"), "1 2 3 4 5 6c 7"],
    ["the first chorus is deleted", LINES.toSpliced(3, 1), "1 2 3 5 6 7"],
    ["the first line goes to the end", [...LINES.slice(1), LINES[0]!], "2 3 4 5 6 7 1m"],
    ["one line is written new", LINES.with(1, "바람이 부는 저녁"), "1 2c 3 4 5 6 7"],
    ["two lines are written new", ["바람이 부는 저녁", "친구와 커피를 마셔요", ...LINES.slice(2)], "new new 3 4 5 6 7"],
    ["a line is moved and corrected", [...LINES.toSpliced(2, 1), LONG.replace("생선", "고기")], "1 2 4 5 6 7 new"],
    ["all replaced", ["바람이 부는 저녁", "친구와 커피를 마셔요", "창밖에 눈이 내려요"], "new new new"],
    ["a new line at the start and the end", ["처음이에요", ...LINES, "끝이에요"], "new 1 2 3 4 5 6 7 new"],
    ["nothing left", [], ""],
  ])("%s", (_name, rows, expected) => {
    expect(show(LINES, rows)).toBe(expected);
  });

  it("two verses change places: the longer one stays", () => {
    expect(show(["하나", "둘", "셋", "넷", "다섯"], ["셋", "넷", "다섯", "하나", "둘"])).toBe("3 4 5 1m 2m");
  });

  it("lines with the same text move in their order", () => {
    expect(show(["야호", "하나", "둘", "셋", "야호"], ["하나", "둘", "셋", "야호", "야호"])).toBe("2 3 4 1m 5");
    expect(show(["야호", "야호", "하나", "둘", "셋"], ["하나", "둘", "셋", "야호", "야호"])).toBe("3 4 5 1m 2m");
  });

  it("very short lines", () => {
    expect(show(["네", "좋아욤", "응"], ["네", "좋아요", "응"])).toBe("1 2c 3");
    expect(show([], ["하나"])).toBe("new");
  });

  it("each old line has one row at most", () => {
    const rows = Array.from({ length: 5 }, () => LONG);
    const used = matchLines(read(LINES), read(rows)).flatMap((from) => (from ? [from.index] : []));
    expect(new Set(used).size).toBe(used.length);
  });
});

describe("counting", () => {
  it("lines", () => {
    expect(count(LINES, LINES)).toEqual({ same: 7 });
    expect(count(LINES, [...LINES.slice(0, 2), ...PIECES, ...LINES.slice(3)])).toEqual({ same: 6, changed: 1, added: 2 });
    expect(count(LINES, [...LINES.slice(1), LINES[0]!])).toEqual({ same: 6, moved: 1 });
    expect(count(LINES, ["바람이 부는 저녁", "/ 눈이 와요"])).toEqual({ added: 2, deleted: 7 });
  });

  const VERSES = ["하나", "둘", "/ 셋", "넷", "/ 다섯", "여섯"];
  it.each<[string, string[], object]>([
    ["a space added", ["하나", "/ 둘", "/ 셋", "넷", "/ 다섯", "여섯"], { same: 6, spacesAdded: 1 }],
    ["a space removed", ["하나", "둘", "셋", "넷", "/ 다섯", "여섯"], { same: 6, spacesRemoved: 1 }],
    ["a space at another place", ["하나", "/ 둘", "셋", "넷", "/ 다섯", "여섯"], { same: 6, spacesAdded: 1, spacesRemoved: 1 }],
    ["a new first line of a paragraph", ["하나", "둘", "/ 새로워", "셋", "넷", "/ 다섯", "여섯"], { same: 6, added: 1 }],
    ["a new last line of a paragraph", ["하나", "둘", "새로워", "/ 셋", "넷", "/ 다섯", "여섯"], { same: 6, added: 1 }],
    ["a paragraph deleted", ["하나", "둘", "/ 다섯", "여섯"], { same: 4, deleted: 2 }],
    ["the first paragraph deleted", ["셋", "넷", "/ 다섯", "여섯"], { same: 4, deleted: 2 }],
    ["the last paragraph deleted", ["하나", "둘", "/ 셋", "넷"], { same: 4, deleted: 2 }],
    ["a paragraph deleted, and the space too", ["하나", "둘", "다섯", "여섯"], { same: 4, deleted: 2, spacesRemoved: 1 }],
    ["a new paragraph in the middle", ["하나", "둘", "/ 새로워", "/ 셋", "넷", "/ 다섯", "여섯"], { same: 6, added: 1, spacesAdded: 1 }],
    ["a new paragraph at the end", [...VERSES, "/ 새로워"], { same: 6, added: 1, spacesAdded: 1 }],
    ["a paragraph goes to the end", ["하나", "둘", "/ 다섯", "여섯", "/ 셋", "넷"], { same: 4, moved: 2 }],
    ["the first paragraph goes to the end", ["셋", "넷", "/ 다섯", "여섯", "/ 하나", "둘"], { same: 4, moved: 2 }],
  ])("%s", (_name, rows, expected) => {
    expect(count(VERSES, rows)).toEqual(expected);
  });
});

describe("a long lesson", () => {
  const SYLLABLES = [..."가나다라마바사아자차카타파하고노도로모보소오조초코토포호구누두루무부수우주추쿠투푸후"];
  function lesson(length: number, seed: number) {
    let state = seed;
    const next = (below: number) => {
      state = (state + 0x6d2b79f5) | 0;
      const mixed = Math.imul(state ^ (state >>> 15), 1 | state);
      return ((mixed ^ (mixed >>> 14)) >>> 0) % below;
    };
    return Array.from({ length }, () =>
      Array.from({ length: 3 + next(4) }, () => Array.from({ length: 2 + next(3) }, () => SYLLABLES[next(SYLLABLES.length)]).join("")).join(" "),
    );
  }

  it.each([1_000, 3_000])("with %i lines: each change is found, and it is quick", (length) => {
    const old = lesson(length, 7);
    const begin = performance.now();
    expect(count(old, old.with(length >> 1, `${old[length >> 1]} 가`))).toEqual({ same: length - 1, changed: 1 });
    expect(count(old, lesson(length, 99)).same ?? 0).toBe(0);
    expect(count(Array(length).fill("라라라"), Array(length + 1).fill("라라라"))).toEqual({ same: length, added: 1 });
    // It takes less than 0.4 s here. This only finds a way that grows with each pair of lines.
    expect(performance.now() - begin).toBeLessThan(5_000);
  });
});
