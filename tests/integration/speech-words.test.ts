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

  it("is the time between its neighbours, when the service forgets one word before another voice", () => {
    const { timings, missing } = time("바람이 불면, 좋아, baby", ["바람이", "불면", "좋아", "baby"], [
      word("바람이", 50, 900), word("불면", 900, 1800), sign(",", 1800), word("baby", 2700, 3200),
    ]);
    expect(missing).toBe(0);
    expect(timings[2]).toEqual({ tokenIndex: 2, surface: "좋아", startMs: 1800, endMs: 2700 });
    expect(timings.map(({ tokenIndex }) => tokenIndex)).toEqual([0, 1, 2, 3]);
  });

  it.each([
    ["the first word", [word("둘", 500, 900), word("셋", 900, 1300), word("넷", 1300, 1700)], 1],
    ["the last word", [word("하나", 0, 500), word("둘", 500, 900), word("셋", 900, 1300)], 1],
    ["two words together", [word("하나", 0, 500), word("넷", 1300, 1700)], 2],
    ["a word without room for it", [word("하나", 0, 500), word("셋", 550, 900), word("넷", 900, 1300)], 1],
  ])("is not guessed for %s", (_, events, count) => {
    const { timings, missing } = time("하나 둘 셋 넷", ["하나", "둘", "셋", "넷"], events);
    expect(missing).toBe(count);
    expect(timings).toHaveLength(4 - count);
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
