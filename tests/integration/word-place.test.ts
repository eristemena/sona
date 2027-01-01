import { describe, expect, it } from "vitest";

import { findWordPlace } from "../../packages/domain/src/content/word-place.js";

/** The sentence with the found letters in [ ]. All lines are invented. */
const show = (sentence: string, ...words: string[]) => {
  const place = findWordPlace(sentence, words);
  return place ? `${sentence.slice(0, place.start)}[${sentence.slice(place.start, place.end)}]${sentence.slice(place.end)}` : null;
};

describe("the place of a word in a sentence", () => {
  it.each([
    ["a whole word, and not inside another one", "선물로 물 주세요", "물", "선물로 [물] 주세요"],
    ["a whole word before the start of a longer one", "우산을 샀어요. 우산 좋아요", "우산", "우산을 샀어요. [우산] 좋아요"],
    ["the same for one syllable", "물건은 물 옆에 있어요", "물", "물건은 [물] 옆에 있어요"],
    ["the start of a word, from two syllables", "새우산보다 우산을 사요", "우산", "새우산보다 [우산]을 사요"],
    ["the first of two right places", "빵 하나, 빵 둘", "빵", "[빵] 하나, 빵 둘"],
    ["more than one word", "어제 비가 와요?", "비가 와요", "어제 [비가 와요]?"],
    ["more than one word, with an ending", "오늘 비가 와요라고 했어요", "비가 와요", "오늘 [비가 와요]라고 했어요"],
    ["signs on both sides", "(물), 선물", "물", "([물]), 선물"],
    ["quotes, also directly before an ending", "선물 말고 ‘물’을 주세요", "물", "선물 말고 ‘[물]’을 주세요"],
    ["a dash between two Korean words", "선물-물", "물", "선물-[물]"],
    ["a sign in the word", "왜 그래...? 뭐", "그래...?", "왜 [그래...?] 뭐"],
    ["behind a number", "일월 말고 3월에 가요", "월에", "일월 말고 3[월에] 가요"],
    ["a number, and not a part of a longer one", "13월 아니고 3월", "3", "13월 아니고 [3]월"],
    ["an English word", "popcorn 말고 pop 좋아요", "pop", "popcorn 말고 [pop] 좋아요"],
    ["not a part of K-pop", "K-pop 말고 pop 좋아요", "pop", "K-pop 말고 [pop] 좋아요"],
    ["K-pop itself", "나는 K-pop을 들어요", "K-pop을", "나는 [K-pop을] 들어요"],
    ["an English word with an ending", "coffee를 마셔요", "coffee를", "[coffee를] 마셔요"],
  ])("%s", (_name, sentence, word, expected) => {
    expect(show(sentence, word)).toBe(expected);
  });

  it.each([
    ["one syllable only inside a word", "선물을 받았어요", "물"],
    ["one syllable only at the start of a word", "물건이 많아요", "물"],
    ["two syllables only inside a word", "새우산을 샀어요", "우산"],
    ["another form", "밥을 먹었어요", "먹다"],
    ["it is not there", "빵 주세요", "물"],
    ["an empty word", "빵 주세요", ""],
    ["an empty sentence", "", "빵"],
  ])("nothing: %s", (_name, sentence, word) => {
    expect(findWordPlace(sentence, [word])).toBeNull();
  });

  it("takes the basic form only when the word itself has no place", () => {
    expect(show("우산 있어요? 우산을 샀어요", "우산을", "우산")).toBe("우산 있어요? [우산을] 샀어요");
    expect(show("새우산을 말고 우산이 좋아요", "우산을", "우산")).toBe("새우산을 말고 [우산]이 좋아요");
    expect(show("선물이 좋아요", "물을", "물")).toBeNull();
  });

  it("gives the place in the sentence as it is, also when its letters are saved in parts", () => {
    const inParts = "선물로 우산을 샀어요".normalize("NFD");
    expect(show(inParts, "우산")?.normalize("NFC")).toBe("선물로 [우산]을 샀어요");
    expect(show(inParts, "물")).toBeNull();
    // 우사 is no start of 우산, also when 우산 is saved as ㅇㅜㅅㅏㄴ.
    expect(show(inParts, "우사")).toBeNull();
    expect(show("선물로 우산을 샀어요", "우산".normalize("NFD"))).toBe("선물로 [우산]을 샀어요");
  });
});
