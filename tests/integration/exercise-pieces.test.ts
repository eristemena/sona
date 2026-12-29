import { describe, expect, it } from "vitest";

import {
  move, moveTo, place, placedPieces, putLine, startPieces, takeBack, takeBackLast, type Pieces,
} from "../../apps/renderer/lib/exercise-pieces.js";
import { breakRows, cutForm, fitForms } from "../../apps/renderer/lib/paper-rows.js";

const line = {
  id: "x", meaning: "", basicForm: "사다", forms: [],
  words: ["우산", "역", "어제"],
  particles: ["에", "에서", "을", "을"],
};
const [UMBRELLA, STATION, YESTERDAY, TO, AT, OBJECT, OBJECT_TOO] = [0, 1, 2, 3, 4, 5, 6];
const put = (...numbers: number[]) => numbers.reduce(place, startPieces(line));
/** The line with | at the red line. */
const show = (pieces: Pieces) => {
  const texts = placedPieces(pieces).map(({ text }) => text);
  return [...texts.slice(0, pieces.at), "|", ...texts.slice(pieces.at)].join(" ");
};

describe("the pieces and the red line", () => {
  it("starts empty, with the words before the particles", () => {
    const start = startPieces(line);
    expect(show(start)).toBe("|");
    expect(start.tray.map(({ kind, text }) => `${kind} ${text}`)).toEqual([
      "word 우산", "word 역", "word 어제", "particle 에", "particle 에서", "particle 을", "particle 을",
    ]);
  });

  it("puts a piece at the red line, and goes behind it", () => {
    const pieces = put(YESTERDAY, STATION, UMBRELLA, OBJECT);
    expect(show(pieces)).toBe("어제 역 우산 을 |");
    const back = moveTo(pieces, 2);
    expect(show(back)).toBe("어제 역 | 우산 을");
    expect(show(place(back, AT))).toBe("어제 역 에서 | 우산 을");
  });

  it("takes a piece back, and the red line stands there", () => {
    const pieces = put(YESTERDAY, STATION, UMBRELLA);
    expect(show(takeBack(pieces, STATION))).toBe("어제 | 우산");
    expect(show(place(takeBack(pieces, YESTERDAY), YESTERDAY))).toBe("어제 | 역 우산");
  });

  it("moves the red line left and right, and not farther than the line", () => {
    const pieces = put(YESTERDAY, STATION);
    expect(show(move(pieces, -1))).toBe("어제 | 역");
    expect(show(move(move(move(pieces, -1), -1), -1))).toBe("| 어제 역");
    expect(move(pieces, 1)).toBe(pieces);
  });

  it("Backspace takes back the piece before the red line", () => {
    const pieces = put(YESTERDAY, STATION, UMBRELLA);
    expect(show(takeBackLast(moveTo(pieces, 2)))).toBe("어제 | 우산");
    const start = moveTo(pieces, 0);
    expect(takeBackLast(start)).toBe(start);
  });

  it("does nothing with a piece that is there already, or that is no piece", () => {
    const pieces = put(YESTERDAY);
    expect(place(pieces, YESTERDAY)).toBe(pieces);
    expect(place(pieces, 7)).toBe(pieces);
    expect(takeBack(pieces, STATION)).toBe(pieces);
  });

  it("knows two equal pieces apart", () => {
    const pieces = put(OBJECT, UMBRELLA, OBJECT_TOO);
    expect(takeBack(pieces, OBJECT_TOO).line).toEqual([OBJECT, UMBRELLA]);
  });

  it("puts the line of a hint, and the pieces that are there stay the same buttons", () => {
    const pieces = put(OBJECT_TOO, UMBRELLA, TO);
    const hint = putLine(pieces, [
      { kind: "word", text: "어제" }, { kind: "particle", text: "을" }, { kind: "word", text: "우산" }, { kind: "particle", text: "을" },
    ], 0);
    expect(hint.line).toEqual([YESTERDAY, OBJECT_TOO, UMBRELLA, OBJECT]);
    expect(show(hint)).toBe("어제 | 을 우산 을");
  });
});

describe("the rows of the paper", () => {
  /** Each part with its first square. A + stands directly after the part before it. */
  const rows = (columns: number, parts: string, first = 0) =>
    breakRows(
      parts.split(" ").map((part) => ({ part, length: Array.from(part.replace(/[+_]/g, "")).length, isAttached: part.startsWith("+") })),
      columns,
      first,
    ).map((row) => row.map(({ at, part }) => `${part}@${at}`).join(" "));

  it("has one empty square between words, and none before a particle", () => {
    expect(rows(20, "어제 역 +에서 우산 +을 사다")).toEqual(["어제@0 역@3 +에서@4 우산@7 +을@9 사다@11"]);
  });

  it("keeps a word and its particles in one row", () => {
    expect(rows(9, "어제 공원 +에서 자전거 +를")).toEqual(["어제@0 공원@3 +에서@5", "자전거@0 +를@3"]);
    expect(rows(8, "어제 공원 +에서만은")).toEqual(["어제@0", "공원@0 +에서만은@2"]);
  });

  it("breaks between them only when they do not fit in one row", () => {
    expect(rows(8, "텔레비전광고판 +에서")).toEqual(["텔레비전광고판@0", "+에서@0"]);
  });

  it("starts behind the red line of an empty line", () => {
    expect(rows(9, "사다", 1)).toEqual(["사다@1"]);
    expect(rows(3, "이야기", 1)).toEqual(["", "이야기@0"]);
  });

  it.each([
    [9, "사고 싶어요", ["사고 싶어요"]],
    [9, "이야기할 수 있어요", ["이야기할 수", "있어요"]],
    [6, "이야기하고 싶어요", ["이야기하고", "싶어요"]],
    [4, "이야기할 수 있어요", ["이야기할", "수", "있어요"]],
  ])("with %i squares, %s is cut only at a space", (columns, form, parts) => {
    expect(cutForm(form, columns)).toEqual(parts);
  });
});

describe("the three forms on a phone", () => {
  it.each([
    ["short ones", ["샀어요", "사고 싶어요", "살 거예요"], 334, { isSmall: false, rows: 1 }],
    ["longer ones", ["마셨어요", "마시고 싶어요", "마시지 않아요"], 334, { isSmall: true, rows: 1 }],
    ["very long ones", ["이야기했어요", "이야기하고 싶어요", "이야기할 수 있어요"], 334, { isSmall: true, rows: 2 }],
    ["longer ones on a small phone", ["마셨어요", "마시고 싶어요", "마시지 않아요"], 264, { isSmall: true, rows: 2 }],
  ])("%s", (_, forms, width, expected) => {
    expect(fitForms(forms, width)).toEqual(expected);
  });
});
