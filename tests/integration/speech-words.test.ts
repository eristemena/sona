import { describe, expect, it } from "vitest";

import {
  locateSpokenWords,
  normalizeSpeechText,
  timeWords,
  type SpokenEvent,
} from "../../packages/domain/src/content/speech-words.js";

const word = (text: string, startMs: number, endMs: number): SpokenEvent => ({ text, startMs, endMs, isPunctuation: false });
const sign = (text: string, startMs: number): SpokenEvent => ({ text, startMs, endMs: startMs + 50, isPunctuation: true });
const tokens = (...surfaces: string[]) => surfaces.map((surface, index) => ({ index, surface }));
const time = (sentence: string, parts: string[], events: SpokenEvent[]) =>
  timeWords(sentence, tokens(...parts), locateSpokenWords(normalizeSpeechText(sentence), events));

describe("the time of each word", () => {
  it("is what the voice service says, also when it pauses", () => {
    const { timings, missing } = time("네, 고양이가 자요.", ["네", ",", "고양이가", "자요", "."], [
      word("네", 50, 300), sign(",", 300), word("고양이가", 890, 1500), word("자요", 1500, 2000), sign(".", 2000),
    ]);
    expect(missing).toBe(0);
    expect(timings.map(({ surface, startMs, endMs }) => [surface, startMs, endMs])).toEqual([
      ["네", 50, 300], ["고양이가", 890, 1500], ["자요", 1500, 2000],
    ]);
  });

  it("is right for a word that comes twice, and with other spaces", () => {
    const { timings } = time("정말   좋아요 정말", ["정말", "좋아요", "정말"], [
      word("정말", 0, 100), word("좋아요", 100, 200), word("정말", 200, 300),
    ]);
    expect(timings.map(({ tokenIndex, startMs }) => [tokenIndex, startMs])).toEqual([[0, 0], [1, 100], [2, 200]]);
  });

  it("divides one time over two words, and joins two times in one word", () => {
    expect(time("고양이가 자요", ["고양이", "가", "자요"], [word("고양이가", 0, 400), word("자요", 400, 700)]).timings).toMatchObject([
      { startMs: 0, endMs: 300 }, { startMs: 300, endMs: 400 }, { startMs: 400, endMs: 700 },
    ]);
    expect(time("서울역", ["서울역"], [word("서울", 0, 200), word("역", 200, 300)]).timings).toMatchObject([{ startMs: 0, endMs: 300 }]);
  });

  it("counts a word without a time, and does not guess one", () => {
    const { timings, missing } = time("하나 둘 셋", ["하나", "둘", "셋"], [word("하나", 0, 100), word("셋", 200, 300)]);
    expect(timings.map(({ surface }) => surface)).toEqual(["하나", "셋"]);
    expect(missing).toBe(1);
  });

  it("knows the signs that XML writes in another way", () => {
    expect(time("A&B 팀", ["A&B", "팀"], [word("A&amp;B", 0, 100), word("팀", 100, 200)]).missing).toBe(0);
  });
});
