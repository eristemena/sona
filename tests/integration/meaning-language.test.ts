import { describe, expect, it } from "vitest";

import {
  COMMON_WORDS,
  isWrongLanguage,
  keepRightLanguage,
} from "../../packages/domain/src/content/meaning-language.js";

const ENGLISH = "I left my umbrella at home and ran to the bus stop.";
const INDONESIAN = "Payungnya ketinggalan di rumah, jadi aku lari ke halte.";

describe("the language of a text", () => {
  it.each([
    ["the other language", ENGLISH, true],
    ["its own language", INDONESIAN, false],
    ["Korean letters only", "우산을 두고 왔어요.", true],
    ["signs only", "...!", true],
    ["nothing", " ", true],
    ["one short word, in any language", "payung", false],
    ["one English word: nobody can see it", "umbrella", false],
    ["names and one small English word", "The Seoul Station", false],
    ["Korean parts in it", "-(으)ㄹ 거예요 dipakai untuk rencana yang belum pasti.", false],
    ["English with Korean parts", "을 marks the object of the verb 먹다.", true],
    ["half and half has words of its own", `${INDONESIAN} ${ENGLISH}`, false],
    ["one word of the other language in quotes", 'Artinya "the" tidak ada di bahasa Korea.', false],
    ["capital letters", "THIS IS THE LAST TRAIN.", true],
    ["a short form with a sign", "It’s not the one that you’re looking for.", true],
  ])("Indonesian is asked: %s", (_name, text, isWrong) => {
    expect(isWrongLanguage(text, "id")).toBe(isWrong);
  });

  it.each([
    ["the other language", INDONESIAN, true],
    ["its own language", ENGLISH, false],
    ["one short word", "payung", false],
    ["Korean letters only", "우산", true],
    ["with an Indonesian word in it", "I ate rendang and it was not spicy.", false],
  ])("English is asked: %s", (_name, text, isWrong) => {
    expect(isWrongLanguage(text, "en")).toBe(isWrong);
  });

  it("no small word is in both lists", () => {
    expect(COMMON_WORDS.en.filter((word) => COMMON_WORDS.id.includes(word))).toEqual([]);
    for (const words of Object.values(COMMON_WORDS)) {
      expect(new Set(words).size).toBe(words.length);
    }
  });
});

describe("the answers for a group", () => {
  const good = { texts: [INDONESIAN] };
  const wrong = { texts: [INDONESIAN, ENGLISH] };
  const keep = (answers: Array<{ texts: string[] } | null>) => keepRightLanguage(answers, "id", ({ texts }) => texts);

  it("leaves out only the wrong ones", () => {
    expect(keep([good, wrong, good, null])).toEqual([good, null, good, null]);
    expect(keep([good, wrong])).toEqual([good, null]);
  });

  it("keeps nothing when more than half are wrong, because the short ones are then wrong too", () => {
    expect(keep([good, wrong, wrong])).toEqual([null, null, null]);
  });

  it("a missing answer is not a wrong language", () => {
    expect(keep([good, null, null, null])).toEqual([good, null, null, null]);
  });
});
