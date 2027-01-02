import { describe, expect, it } from "vitest";

import {
  countOthers,
  LineIndex,
  readSearch,
  searchLines,
  type KnownWord,
} from "../../packages/domain/src/content/word-search.js";

/** All in one lesson. The numbers start at 1. */
const indexOf = (lines: string[], words: KnownWord[] = []) =>
  new LineIndex(
    lines.map((korean, place) => ({ lessonId: "a", number: place + 1, korean, text: null })),
    words,
  );

function search(typed: string, lines: string[], words: KnownWord[] = []) {
  const index = indexOf(lines, words);
  const found = readSearch(typed, index)!;
  return { names: found.names, places: searchLines(found, index).map(({ number }) => number) };
}

/** Each word, with a verb that has a form like it. */
const LIST = [
  ["사실", "살다"], ["자신", "자다"], ["대신", "대다"], ["거실", "걸다"], ["사진", "사다"], ["편지", "펴다"],
  ["남자", "남다"], ["나라", "나다"], ["하나", "하다"], ["하지만", "하다"], ["그리고", "그리다"], ["가게", "가다"],
  ["감기", "감다"], ["바람", "바라다"], ["기름", "기르다"], ["피자", "피다"], ["피곤", "피다"], ["실수", "시다"],
  ["절대", "절다"], ["적어도", "적다"], ["나름", "나르다"], ["내가", "내다"], ["나는", "날다"], ["저는", "절다"],
  ["안", "알다"], ["참", "차다"], ["전", "절다"], ["날", "나다"], ["돈", "돌다"], ["문", "물다"],
  ["팔", "파다"], ["딸", "따다"], ["땀", "따다"], ["봄", "보다"],
] as const;

describe("a word that only looks like a verb", () => {
  it("is not in the lines of 살다", () => {
    const lines = ["저는 부산에 살아요.", "사실 잘 몰라요.", "사실은 비가 와요."];
    expect(search("살다", lines)).toEqual({ names: ["살다"], places: [1] });
    expect(search("살아요", lines)).toEqual({ names: ["살다"], places: [1] });
    expect(search("사실", lines)).toEqual({ names: ["사실"], places: [2, 3] });
  });

  it.each(LIST)("%s is not of %s", (word, verb) => {
    const lines = [`${word} 그래요?`];
    expect(search(verb, lines)).toEqual({ names: [verb], places: [] });
    const typed = search(word, lines);
    expect(typed.places).toEqual([1]);
    expect(typed.names).toHaveLength(1);
    expect(word.startsWith(typed.names[0]!)).toBe(true);
  });

  it.each([["감기를", "감다"], ["바람이", "바라다"], ["기름은", "기르다"], ["땀을", "따다"], ["봄에", "보다"], ["나라는", "나다"]])(
    "%s is not of %s, also with its particle",
    (word, verb) => {
      expect(search(verb, [`${word} 몰라요.`]).places).toEqual([]);
    },
  );

  it("has its own name in the title, without the particle", () => {
    expect(search("사진이", ["사진이 커요.", "우산을 사요."])).toEqual({ names: ["사진"], places: [1] });
    expect(search("거실에서", ["거실에서 놀아요."]).names).toEqual(["거실"]);
  });

  it("is a verb when Sona knows that from a lookup", () => {
    const lines = ["할머니가 사실 집", "사실 몰라요."];
    const known: KnownWord = { word: "사실", basicForm: "살다", kind: "verb", lines: [{ lessonId: "a", number: 1 }] };
    const other: KnownWord = { word: "사실", basicForm: "사실", kind: "noun", lines: [{ lessonId: "a", number: 2 }] };
    expect(search("살다", lines, [known, other]).places).toEqual([1]);
    expect(search("사실", lines, [known, other]).names.sort()).toEqual(["사실", "살다"]);
  });

  it("does not count in the word note", () => {
    const index = indexOf(["저는 부산에 살아요.", "사실 잘 몰라요.", "바다 옆에 살고 있어요."]);
    expect(countOthers("살아요", { lessonId: "a", korean: "저는 부산에 살아요." }, index)).toBe(1);
  });
});

describe("a real form of a verb stays", () => {
  it.each([
    ["대신하다", "제가 대신하고 가요."],
    ["팔다", "과일을 팔고 있어요."],
    ["팔다", "다 팔 거예요."],
    ["참다", "조금만 참아요."],
    ["참다", "참을 수 있어요."],
    ["날다", "새가 날아요."],
    ["전하다", "소식을 전하고 왔어요."],
    ["하다", "어떻게 하나요?"],
    ["안다", "아기를 안은 사람"],
    // Both are common, so these are not in the list.
    ["사다", "우산을 사고 싶어요."],
    ["가다", "아직 가지 마세요."],
    ["자다", "잘 때 추워요."],
    ["살다", "여기 산 사람"],
    ["그리다", "그림을 그려요."],
  ])("%s finds: %s", (verb, line) => {
    expect(search(verb, [line]).places).toEqual([1]);
  });

  it("gives the name of a typed form", () => {
    expect(search("대신하고", ["제가 대신하고 가요.", "제가 대신해요."]).names).toEqual(["대신하다"]);
    expect(search("팔고", ["과일을 팔고 있어요."]).names).toEqual(["팔다"]);
  });
});
