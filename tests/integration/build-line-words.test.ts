import { describe, expect, it } from "vitest";

import {
  checkOrder,
  isFull,
  nextWord,
  place,
  startWords,
  takeBack,
  takeBackLast,
  type Words,
} from "../../apps/renderer/lib/build-words.js";
import { canBuild, splitWords } from "../../packages/domain/src/content/build-line.js";

const texts = (line: string) => splitWords(line).map(({ text }) => text);

describe("the words of a line", () => {
  it.each([
    ["우산이 문 옆에 있어요.", ["우산이", "문", "옆에", "있어요"]],
    ["네, 정말요?! 좋아요…", ["네", "정말요", "좋아요"]],
    ["  바람이   많이\n불어요 ", ["바람이", "많이", "불어요"]],
    ["형이 “같이 가요”라고 말했어요.", ["형이", "같이", "가요라고", "말했어요"]],
    ["그는 '산'이라고 (작게) 썼어요", ["그는", "산이라고", "작게", "썼어요"]],
    ["『작은 숲』을 <오늘> 읽어요", ["작은", "숲을", "오늘", "읽어요"]],
    ["키가 3.5 cm 컸어요", ["키가", "3.5", "cm", "컸어요"]],
    ["7,000원을 3시에 TV를", ["7,000원을", "3시에", "TV를"]],
    ["비가 - 정말 – 와요 ~ !", ["비가", "정말", "와요"]],
    ["천천히~ 한-두 개", ["천천히", "한-두", "개"]],
    ["♪ 라라 ♪", ["라라"]],
    ["... !? \"\"", []],
    ["", []],
  ])("%s", (line, words) => {
    expect(texts(line)).toEqual(words);
  });

  it("know their place in the line, without the signs around them", () => {
    const line = "“네, 물이  그는 '산'이라고 (좋아요).”";
    expect(splitWords(line).map(({ end, start }) => line.slice(start, end))).toEqual([
      "네",
      "물이",
      "그는",
      "산'이라고",
      "좋아요",
    ]);
  });
});

describe("a line can be built", () => {
  it.each([
    [2, false],
    [3, true],
    [10, true],
    [11, false],
  ])("with %i words: %s", (count, expected) => {
    const line = Array.from({ length: count }, (_, index) => `단어${index}가`).join(" ");
    expect(canBuild(`${line}.`)).toBe(expected);
  });

  it("not when each order is right, and not without Korean", () => {
    expect(canBuild("네, 네! 네.")).toBe(false);
    expect(canBuild("네 네 아니요")).toBe(true);
    expect(canBuild("This is English.")).toBe(false);
    expect(canBuild("오늘은 new phone")).toBe(true);
  });
});

const RIGHT = ["우산이", "문", "옆에", "있어요"];
/** In the mixed order: 옆에 0, 있어요 1, 우산이 2, 문 3. */
const MIXED: Words = { tray: ["옆에", "있어요", "우산이", "문"], places: [null, null, null, null], kept: 0, taps: [] };
const put = (words: Words, ...numbers: number[]) => numbers.reduce(place, words);
const shown = ({ places, tray }: Words) => places.map((number) => (number === null ? null : tray[number]));

describe("the mixed order", () => {
  it.each([0, 0.3, 0.5, 0.7, 0.999])("is never the right one, by chance %d", (chance) => {
    for (const right of [RIGHT, ["네", "네", "좋아요"], ["좋아요", "네", "네"], ["가", "나", "가"]]) {
      const { tray } = startWords(right, () => chance);
      expect(tray.join(" ")).not.toBe(right.join(" "));
      expect([...tray].sort()).toEqual([...right].sort());
    }
  });

  it("is another one each time", () => {
    expect(new Set(Array.from({ length: 60 }, () => startWords(RIGHT).tray.join(" "))).size).toBeGreaterThan(5);
  });
});

describe("a tap", () => {
  it("writes a word on the first free place, and nothing for a word that is written", () => {
    const words = put(MIXED, 2, 0);
    expect(shown(words)).toEqual(["우산이", "옆에", null, null]);
    expect(place(words, 0)).toBe(words);
    expect(place(words, 9)).toBe(words);
    // The words keep their order and their numbers.
    expect(words.tray).toBe(MIXED.tray);
  });

  it("takes a word back and leaves its place free for the next one", () => {
    const words = takeBack(put(MIXED, 2, 0, 1), 0);
    expect(shown(words)).toEqual(["우산이", null, "있어요", null]);
    expect(isFull(words)).toBe(false);
    expect(shown(put(words, 3))).toEqual(["우산이", "문", "있어요", null]);
    expect(isFull(put(words, 3, 0))).toBe(true);
  });

  it("takes back the word that was placed last in time, also in the middle", () => {
    const words = put(takeBack(put(MIXED, 2, 0, 1), 0), 3);
    const before = takeBackLast(words);
    expect(shown(before)).toEqual(["우산이", null, "있어요", null]);
    expect(shown(takeBackLast(before))).toEqual(["우산이", null, null, null]);
    expect(shown(takeBackLast(takeBackLast(before)))).toEqual([null, null, null, null]);
    expect(takeBackLast(MIXED)).toBe(MIXED);
  });
});

describe("Check", () => {
  it.each([
    ["the right order", [2, 3, 0, 1], true, 4],
    ["two right words", [2, 3, 1, 0], false, 2],
    ["one right word", [2, 0, 3, 1], false, 1],
    ["none, also when a later one is right", [3, 2, 0, 1], false, 0],
  ])("%s", (_name, numbers, isRight, kept) => {
    const checked = checkOrder(put(MIXED, ...numbers), RIGHT);
    expect(checked.isRight).toBe(isRight);
    expect(checked.words.kept).toBe(kept);
    expect(shown(checked.words)).toEqual(RIGHT.map((word, index) => (index < kept ? word : null)));
    // What stays is written now.
    expect(takeBackLast(checked.words)).toBe(checked.words);
    expect(takeBack(checked.words, numbers[0]!)).toBe(checked.words);
  });

  it("takes two equal words for each other", () => {
    const words = { tray: ["네", "좋아요", "네"], places: [null, null, null], kept: 0, taps: [] };
    for (const order of [[0, 2, 1], [2, 0, 1]]) {
      expect(checkOrder(put(words, ...order), ["네", "네", "좋아요"]).isRight).toBe(true);
    }
  });
});

describe("Next word", () => {
  const step = (words: Words, right = RIGHT) => nextWord(words, right)!;

  it("writes the first word, then the next one, and what it wrote stays", () => {
    const one = step(MIXED);
    expect(shown(one)).toEqual(["우산이", null, null, null]);
    expect(takeBackLast(one)).toBe(one);
    expect(shown(step(one))).toEqual(["우산이", "문", null, null]);
    expect(step(one).kept).toBe(2);
  });

  it("keeps the right words before it, and gives back the word that stood there", () => {
    const words = step(put(MIXED, 2, 1, 0));
    expect(shown(words)).toEqual(["우산이", "문", "옆에", null]);
    expect(words.kept).toBe(2);
    // 옆에 is not checked yet, so it can go back.
    expect(shown(takeBackLast(words))).toEqual(["우산이", "문", null, null]);
  });

  it("takes the word from a later place, and that place gets free", () => {
    expect(shown(step(put(MIXED, 2, 0, 3)))).toEqual(["우산이", "문", null, null]);
  });

  it("does not check: a full paper still waits", () => {
    const words = step(put(MIXED, 2, 3, 0));
    expect(shown(words)).toEqual(RIGHT);
    expect(isFull(words)).toBe(true);
    expect(nextWord(words, RIGHT)).toBeNull();
  });

  it("takes the copy that is not on the paper yet, so nothing there moves", () => {
    const right = ["네", "좋아요", "네"];
    const words = { tray: ["네", "네", "좋아요"], places: [null, null, null], kept: 0, taps: [] };
    // 좋아요 stands first, one 네 after it.
    const after = step(put(words, 2, 0), right);
    expect(after.places).toEqual([1, 0, null]);
    expect(step(after, right).places).toEqual([1, 2, null]);
  });
});
