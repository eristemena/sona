import { describe, expect, it } from "vitest";

import { findOtherEnding } from "../../packages/domain/src/content/other-ending.js";
import type { WordKind } from "../../packages/domain/src/content/word-type.js";

/** The sentence with the found letters in [ ]. All lines are invented. */
const show = (sentence: string, basicForm: string, kind: WordKind = "noun") => {
  const place = findOtherEnding(sentence, { kind, basicForm });
  return place ? `${sentence.slice(0, place.start)}[${sentence.slice(place.start, place.end)}]${sentence.slice(place.end)}` : null;
};
const isSame = (word: string, basicForm: string, kind?: WordKind) => show(word, basicForm, kind) !== null;

const split = (endings: string) => endings.split(" ");
const AFTER_CONSONANT = split("은 이 을 과 이랑 이에요 이었어요 이야");
const AFTER_CONSONANT_NOT_L = split("으로 으로는 으로도");
const AFTER_VOWEL = split("는 가 를 와 랑 예요 였어요 야");
const AFTER_VOWEL_OR_L = split("로 로는 로도");
const AFTER_ANY = split(
  "의 에 에는 에도 에서 에서는 에서도 에게 에게는 에게도 에게서 한테 한테는 한테도 한테서 께 께서 도 만 부터 까지 보다 처럼 마다 밖에 요 이요 입니다 입니까 이다 이고 인데 인데요",
);

describe("the same word with another ending", () => {
  it.each([
    ["a consonant", "우산", [AFTER_CONSONANT, AFTER_CONSONANT_NOT_L], [AFTER_VOWEL, AFTER_VOWEL_OR_L]],
    ["a vowel", "모자", [AFTER_VOWEL, AFTER_VOWEL_OR_L], [AFTER_CONSONANT, AFTER_CONSONANT_NOT_L]],
    ["ㄹ", "연필", [AFTER_CONSONANT, AFTER_VOWEL_OR_L], [AFTER_VOWEL, AFTER_CONSONANT_NOT_L]],
  ])("takes each ending that fits after %s, and no other one", (_name, word, right, wrong) => {
    for (const ending of ["", ...AFTER_ANY, ...right.flat()]) {
      expect([ending, isSame(word + ending, word)]).toEqual([ending, true]);
    }
    for (const ending of wrong.flat()) {
      expect([ending, isSame(word + ending, word)]).toEqual([ending, false]);
    }
  });

  it.each([
    ["우산꽂이", "우산"],
    ["새우산이", "우산"],
    ["사진첩", "사진"],
    ["기타줄", "기타"],
    ["우산이랑은", "우산"],
    // Endings that can make another word.
    ["공부하고", "공부"],
    ["언제나", "언제"],
    ["나무들", "나무"],
    ["이건", "이거"],
    // Words of their own.
    ["만화가", "만화"],
    ["정치가", "정치"],
    ["제주도", "제주"],
    ["경기도", "경기"],
    ["지하도", "지하"],
    ["만족도", "만족"],
    ["신뢰도", "신뢰"],
    ["수학과", "수학"],
    ["과학과", "과학"],
    ["고양이", "고양"],
    // One syllable.
    ["나이", "나"],
    ["사과", "사"],
    ["종이", "종"],
    ["물이", "물"],
    ["물", "물"],
    ["우산coffee", "우산"],
  ])("%s is not %s", (word, basicForm) => {
    expect(isSame(word, basicForm)).toBe(false);
  });

  it("is only for a noun, a name, a pronoun and a number", () => {
    const yes = (["noun", "name", "pronoun", "number"] as const).map((kind) => isSame("하나는", "하나", kind));
    const no = (["verb", "adjective", "determiner", "adverb", "particle", "exclamation"] as const).map((kind) => isSame("하나는", "하나", kind));
    expect([...yes, ...no]).toEqual([...yes.map(() => true), ...no.map(() => false)]);
    expect(isSame("먹다가", "먹다", "verb")).toBe(false);
  });

  it("needs a clear basic form", () => {
    expect(findOtherEnding("우산이 좋아요", null)).toBeNull();
    expect(findOtherEnding("coffee가 좋아요", { kind: "noun", basicForm: "coffee" })).toBeNull();
    expect(findOtherEnding("우산이 좋아요", { kind: "noun", basicForm: "" })).toBeNull();
  });
});

describe("its place in the sentence", () => {
  it.each([
    ["only the letters of the basic form", "노란 우산이 좋아요", "노란 [우산]이 좋아요"],
    ["behind longer words with the same start", "우산꽂이 옆에 새우산이 있고 우산도 있어요", "우산꽂이 옆에 새우산이 있고 [우산]도 있어요"],
    ["the first of two", "우산이 우산을 봐요", "[우산]이 우산을 봐요"],
    ["signs beside the word", "‘우산’이 (우산은)", "‘[우산]’이 (우산은)"],
    ["a full stop", "이것은 우산입니다.", "이것은 [우산]입니다."],
  ])("%s", (_name, sentence, expected) => {
    expect(show(sentence, "우산")).toBe(expected);
  });

  it("is right when the letters are saved in parts", () => {
    const inParts = "노란 우산이 좋아요".normalize("NFD");
    expect(show(inParts, "우산")?.normalize("NFC")).toBe("노란 [우산]이 좋아요");
  });
});
