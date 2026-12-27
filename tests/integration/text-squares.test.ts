import { describe, expect, it } from "vitest";

import { fitSquares, layOutSquares, splitRow, squaresIn } from "../../apps/renderer/lib/text-squares.js";

/** One row as text: | between squares, _ for a space, nothing for an empty square, and [word 3] for a box of 3 squares. */
const draw = (sentence: string, columns: number, fillsOneRow = false) =>
  layOutSquares(sentence, columns, fillsOneRow).map((row) => {
    expect(row.reduce((sum, { span }) => sum + span, 0)).toBeLessThanOrEqual(columns);
    return row.map(({ kind, span, text }) => (kind === "space" ? "_" : kind === "word" ? `[${text} ${span}]` : text)).join("|");
  });

describe("a sentence in squares", () => {
  it("gives each letter, sign and space one square, and one row has no empty squares", () => {
    expect(draw("빵 주세요.", 20)).toEqual(["빵|_|주|세|요|."]);
  });

  it("breaks between words, fills each row, and starts no row with a space", () => {
    expect(draw("오늘 빵을 샀어요", 6)).toEqual(["오|늘|_|빵|을|", "샀|어|요|||"]);
    // The row is full, so there is no square for the space after it.
    expect(draw("오늘 빵을 샀어요", 5)).toEqual(["오|늘|_|빵|을", "샀|어|요||"]);
  });

  it("breaks a word only when it is longer than a row", () => {
    expect(draw("네 아이스아메리카노요", 5)).toEqual(["네||||", "아|이|스|아|메", "리|카|노|요|"]);
  });

  it("puts two digits in one square, and capitals and dots as on Korean paper", () => {
    expect(draw("2026년 KTX 역...", 20)).toEqual(["20|26|년|_|K|T|X|_|역|..."]);
    expect(draw("아… 10시 5분", 20)).toEqual(["아|…|_|10|시|_|5|분"]);
    expect(draw("TV로 3D 영화, MP3", 20)).toEqual(["T|V|로|_|3|D|_|영|화|,|_|M|P|3"]);
  });

  it("makes a digit large when it stands alone in its square", () => {
    const kinds = (sentence: string) => layOutSquares(sentence, 20)[0]!.map(({ kind }) => kind);
    expect(kinds("5분")).toEqual(["letter", "letter"]);
    expect(kinds("3D")).toEqual(["letter", "letter"]);
    expect(kinds("125번")).toEqual(["half", "letter", "letter"]);
  });

  it("keeps an English word whole in one box, with its particle and its signs in squares", () => {
    expect(draw("mm, 우리 coffee를 마셔요", 20)).toEqual(["[mm 2]|,|_|우|리|_|[coffee 2]|를|_|마|셔|요"]);
    expect(draw("K-pop “don’t” 5km a.m.", 20)).toEqual(["[K-pop 2]|_|“|[don’t 2]|”|_|[5km 2]|_|[a.m 2]|."]);
    expect(draw("beautiful! 아", 20)).toEqual(["[beautiful 3]|!|_|아"]);
    expect(draw("네 strawberry", 20)).toEqual(["네|_|[strawberry 4]"]);
    expect(draw("so…good 아", 20)).toEqual(["[so 1]|…|[good 2]|_|아"]);
  });

  it("takes a box to the next row whole, and fills the row with empty squares", () => {
    expect(draw("오늘 우리 coffee를 마셔요", 10)).toEqual(["오|늘|_|우|리|_|[coffee 2]|를|", "마|셔|요|||||||"]);
    expect(draw("오늘은 우리가 coffee를 마셔요", 10)).toEqual(["오|늘|은|_|우|리|가|||", "[coffee 2]|를|_|마|셔|요|||"]);
    expect(draw("coffee 네", 10, true)).toEqual(["[coffee 2]|_|네||||||"]);
  });

  it("breaks only a box that is longer than a row, with two letters in one square", () => {
    expect(draw("네 internationalizations를", 5)).toEqual(["네||||", "in|te|rn|at|io", "na|li|za|ti|on", "s|를|||"]);
    // The word fits, and its particle is alone in the next row, as for a long Korean word.
    expect(draw("strawberry를", 4)).toEqual(["[strawberry 4]", "를|||"]);
  });

  it("changes nothing in the squares of a line without small English letters", () => {
    for (const row of layOutSquares("오늘 “빵”을 24개, TV 옆에…", 10, true)) {
      expect(row).toHaveLength(10);
      expect(row.every(({ kind, span }) => span === 1 && kind !== "word")).toBe(true);
    }
  });

  it("keeps an emoji and a letter that has parts in one square", () => {
    expect(draw("👩‍🍳 좋아", 20)).toEqual(["👩‍🍳|_|좋|아"]);
    expect(draw("좋아".normalize("NFD"), 20)).toEqual(["좋아".normalize("NFD").match(/.{3}|.{2}/gu)!.join("|")]);
  });

  it("knows where each square starts, so a copy gives the normal text", () => {
    const sentence = "오늘  빵을 12개";
    const squares = layOutSquares(sentence, 20)[0]!;
    const pick = (from: number, to: number) =>
      sentence.slice(squares[from]!.start, squares[to]!.start + squares[to]!.text.length);
    expect(pick(0, 1)).toBe("오늘");
    expect(pick(3, 6)).toBe("빵을 12");
  });
});

describe("the size", () => {
  const size = (sentence: string, width: number) => fitSquares(sentence, width).size;
  const long = "오늘은 날씨가 정말 좋아서 친구와 함께 공원에 갔어요";

  it("is large for a short sentence and smaller for a long one", () => {
    expect(size("빵 주세요", 900)).toBe(61);
    expect(size(long, 690)).toBe(49);
    expect(fitSquares(long, 690).rows[0]!.length).toBe(14);
    expect(size(`${long}. ${long}.`, 690)).toBe(41);
  });

  it("gives a phone ten squares in a row that fill its width", () => {
    const { rows, size } = fitSquares(long, 311);
    expect(rows[0]).toHaveLength(10);
    expect(rows[0]!.length * (size - 1) + 1).toBeCloseTo(311);
  });

  it("never needs more than the width", () => {
    for (let width = 240; width <= 1300; width += 7) {
      const { rows, size } = fitSquares(long, width);
      expect(rows[0]!.length * (size - 1) + 1).toBeLessThanOrEqual(width + 0.01);
    }
  });
});

it("the size of a card counts the squares of a box", () => {
  const sentence = "네 strawberry 케이크";
  const { rows, size } = fitSquares(sentence, 900);
  expect([rows.length, size, squaresIn(rows[0]!)]).toEqual([1, 61, 10]);
});

it("the circle stands around the word, without the signs beside it, also over two rows", () => {
  const marked = (sentence: string, columns: number, word: string) => {
    const from = sentence.indexOf(word);
    return layOutSquares(sentence, columns).map((row) =>
      splitRow(row, from, from + word.length)
        .filter(({ isMarked }) => isMarked)
        .map(({ squares }) => squares.map(({ text }) => text).join(""))
        .join("+"),
    );
  };

  expect(marked("빵, 빵을 주세요.", 20, "주세요.")).toEqual(["주세요"]);
  expect(marked("오늘 빵을 샀어요", 6, "빵을 샀어요")).toEqual(["빵을", "샀어요"]);
  expect(marked("오늘 빵", 20, "물")).toEqual([""]);
  expect(marked("네, “coffee를” 마셔요", 20, "coffee를")).toEqual(["coffee를"]);
});
