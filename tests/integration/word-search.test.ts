import { describe, expect, it } from "vitest";

import {
  canBecome,
  findMarks,
  LineIndex,
  readSearch,
  searchLines,
  withoutOpenSyllable,
  type KnownWord,
} from "../../packages/domain/src/content/word-search.js";

/** Lessons as rows: "a: line / line". The numbers start at 1. */
const linesOf = (lessons: Record<string, string[]>) =>
  Object.entries(lessons).flatMap(([lessonId, lines]) =>
    lines.map((korean, index) => ({ lessonId, number: index + 1, korean, text: null })),
  );
const known = (word: string, basicForm: string, kind: KnownWord["kind"], lines: string[] = []): KnownWord => ({
  word,
  basicForm,
  kind,
  lines: lines.map((line) => ({ lessonId: line[0]!, number: Number(line.slice(1)) })),
});

function search(typed: string, lines: string[] | Record<string, string[]>, words: KnownWord[] = []) {
  const index = new LineIndex(linesOf(Array.isArray(lines) ? { a: lines } : lines), words);
  const found = readSearch(typed, index);
  const results = found ? searchLines(found, index) : [];
  return {
    names: found?.names ?? null,
    places: results.map(({ lessonId, number }) => `${lessonId}${number}`),
    marks: results.map(({ korean, marks }) => marks.map(({ end, start }) => korean.slice(start, end)).join(" ")),
    times: results.map(({ times }) => times),
  };
}

const UMBRELLA = ["우산이 있어요.", "우산을 사요.", "새우산이 좋아요.", "비가 와요."];
const EAT = ["밥을 먹어요.", "빵을 먹었어요!", "같이 먹을까요?", "먹이를 줘요.", "물을 마셔요."];

describe("a noun", () => {
  it.each(["우산", "우산이", "우산을", "우산이에요", " 우산! "])("%s finds it with each particle, and only the noun is marked", (typed) => {
    expect(search(typed, UMBRELLA)).toMatchObject({ names: ["우산"], places: ["a1", "a2"], marks: ["우산", "우산"] });
  });

  it("must have a particle that fits the sound", () => {
    expect(search("사과", ["사과를 먹어요.", "사과은 없어요."]).places).toEqual(["a1"]);
  });

  it("of one syllable is a word of its own", () => {
    expect(search("물", ["물을 마셔요.", "선물을 줘요.", "물론 좋아요.", "물 주세요."]).places).toEqual(["a1", "a4"]);
  });

  it("does not become shorter when it ends like a particle", () => {
    expect(search("고양이", ["고양이가 자요.", "고양이는 작아요.", "고양은 도시예요."])).toMatchObject({
      names: ["고양이"],
      places: ["a1", "a2"],
    });
  });

  it("can have ㄴ or ㄹ in its last syllable, when the lessons have the noun too", () => {
    expect(search("영화", ["영화를 봐요.", "영활 좋아해요."]).places).toEqual(["a1", "a2"]);
    expect(search("우사", UMBRELLA).places).toEqual([]);
  });

  it("can end in 다", () => {
    const sea = ["바다에서 놀아요.", "바다가 넓어요.", "발이 아파요.", "반은 비었어요."];
    expect(search("바다", sea)).toMatchObject({ names: ["바다"], places: ["a1", "a2"], marks: ["바다", "바다"] });
  });

  it("finds its verb with 하다, but the verb does not find the noun", () => {
    const study = ["공부를 해요.", "매일 공부해요.", "공부했어요."];
    expect(search("공부", study)).toMatchObject({ places: ["a1", "a2", "a3"], marks: ["공부", "공부", "공부"] });
    expect(search("공부하다", study)).toMatchObject({ names: ["공부하다"], places: ["a2", "a3"], marks: ["공부해요", "공부했어요"] });
    expect(search("공부", study, [known("공부해요", "공부하다", "verb")]).places).toEqual(["a1", "a2", "a3"]);
  });
});

describe("a verb", () => {
  it.each(["먹다", "먹었어요", "먹어요", "먹으면"])("%s finds all forms, each marked as a whole", (typed) => {
    expect(search(typed, EAT)).toMatchObject({
      names: ["먹다"],
      places: ["a1", "a2", "a3"],
      marks: ["먹어요", "먹었어요", "먹을까요"],
    });
  });

  it("gives two names when it can be two verbs", () => {
    const both = ["노래를 들어요.", "노래를 듣고 자요.", "가방을 들고 가요."];
    const { names, places } = search("들어요", both);
    expect(names!.sort()).toEqual(["듣다", "들다"]);
    expect(places).toEqual(["a1", "a2", "a3"]);
  });

  it("drops a guess that explains less than another one", () => {
    expect(search("사는", ["사는 곳이 좋아요.", "서울에 살아요.", "같이 살았어요."]).names).toEqual(["살다"]);
  });
});

describe("what Sona knows decides first", () => {
  it("one syllable with another word", () => {
    const bell = ["종이 울려요.", "종이를 접어요.", "종이 많아요."];
    expect(search("종", bell).places).toEqual(["a1", "a3"]);
    expect(search("종", bell, [known("종이", "종이", "noun", ["a3"])]).places).toEqual([]);
  });

  it("best in the same line", () => {
    const bell = ["종이 울려요.", "종이 많아요."];
    const words = [known("종이", "종", "noun", ["a1"]), known("종이", "종이", "noun", ["a2"])];
    expect(search("종", bell, words).places).toEqual(["a1"]);
    expect(search("종이", bell, words).names).toEqual(["종", "종이"]);
  });

  it("gives the name of a typed form", () => {
    expect(search("들어요", ["들어요.", "듣고 있어요.", "들고 있어요."], [known("들어요", "듣다", "verb")])).toMatchObject({
      names: ["듣다"],
      places: ["a1", "a2"],
    });
  });

  it("also for another form of the same word", () => {
    expect(search("들었어요", ["들었어요.", "들고 가요."], [known("듣고", "듣다", "verb")]).names).toEqual(["듣다"]);
  });

  it("the longer verb wins", () => {
    const hang = ["시간이 걸려요.", "그림을 걸어요."];
    expect(search("걸리다", hang, [known("걸려요", "걸리다", "verb")]).places).toEqual(["a1"]);
    expect(search("걸다", hang, [known("걸리고", "걸리다", "verb")]).places).toEqual(["a2"]);
    expect(search("듣다", ["들어가요.", "들어요."], [known("들어가고", "들어가다", "verb")]).places).toEqual(["a2"]);
  });
});

describe("other words", () => {
  const PARTY = ["Coffee를 마셔요.", "coffee 주세요.", "K-pop을 들어요.", "2027년에 만나요.", "coffeeshop"];

  it("finds a whole word in Latin letters, big or small, with its particle", () => {
    expect(search("coffee", PARTY)).toMatchObject({ names: ["coffee"], places: ["a1", "a2"], marks: ["Coffee", "coffee"] });
    expect(search("COFFEE를", PARTY)).toMatchObject({ names: ["COFFEE"], places: ["a1", "a2"] });
    expect(search("k-pop", PARTY).marks).toEqual(["K-pop"]);
    expect(search("pop", PARTY).places).toEqual([]);
  });

  it("finds a number", () => {
    expect(search("2027", PARTY)).toMatchObject({ places: ["a4"], marks: ["2027"] });
    expect(search("2027년", PARTY).places).toEqual(["a4"]);
    expect(search("202", PARTY).places).toEqual([]);
  });

  it("finds more words only next to each other, each in any form", () => {
    const rain = ["비가 와요.", "어제 비가 왔어요.", "비가 많이 와요.", "눈이 와요."];
    expect(search("비가  와요", rain)).toMatchObject({ names: ["비가 와요"], places: ["a1", "a2"], marks: ["비가 와요", "비가 왔어요"] });
  });

  it("has no word in signs alone", () => {
    expect(search("?!", UMBRELLA).names).toBeNull();
  });

  it("knows the same word in the other Unicode form, and marks the right letters", () => {
    const line = "우산을 사요.".normalize("NFD");
    expect(search("우산", [line]).marks).toEqual(["우산".normalize("NFD")]);
    expect(search("우산이".normalize("NFD"), ["우산을 사요."])).toMatchObject({ names: ["우산"], places: ["a1"] });
  });
});

describe("the name in the title, when Sona is not sure", () => {
  it("is the typed word, and only that word is searched", () => {
    expect(search("갑자기", ["갑자기 비가 와요.", "갑자를 세요."])).toMatchObject({ names: ["갑자기"], places: ["a1"] });
  });

  it("is the noun after a clear particle", () => {
    expect(search("학교에서", ["학교에서 만나요."]).names).toEqual(["학교"]);
  });

  it("is the verb with a clear ending", () => {
    expect(search("숨었어요", ["숨었어요."]).names).toEqual(["숨다"]);
  });
});

describe("the lines", () => {
  it("has the same line once in a lesson, and again in another lesson", () => {
    const song = { a: ["우산을 줘요", "비가 와요", "우산을  줘요 "], b: ["우산을 줘요"] };
    expect(search("우산", song)).toMatchObject({ places: ["a1", "b1"], times: [2, 1] });
  });

  it("marks a word each time that it stands in the line", () => {
    expect(search("우산", ["우산과 큰 우산"]).marks).toEqual(["우산 우산"]);
  });

  it("marks the name of a lesson", () => {
    const index = new LineIndex(linesOf({ a: UMBRELLA }), []);
    expect(findMarks("내 우산이 어디에?", readSearch("우산을", index)!, index)).toEqual([{ start: 2, end: 4 }]);
  });

  it("finds a word in 10,000 lines in less than 50 ms", () => {
    const many = Array.from({ length: 10_000 }, (_, place) => {
      const word = String.fromCharCode(0xac00 + ((place * 37) % 11_172)) + String.fromCharCode(0xac00 + ((place * 101) % 11_172));
      return `${word}이 ${EAT[place % EAT.length]} ${word}에서`;
    });
    const index = new LineIndex(linesOf({ a: many }), []);
    searchLines(readSearch("먹어요", index)!, index);
    const times = ["먹었어요", "물", "빵을", "마셔요", "들어요"].map((typed) => {
      const start = performance.now();
      searchLines(readSearch(typed, index)!, index);
      return performance.now() - start;
    });
    expect(times.sort((left, right) => left - right)[2]).toBeLessThan(50);
  });
});

describe("while a word is typed", () => {
  const index = new LineIndex(linesOf({ a: [...UMBRELLA, "너무 추워요.", ...EAT, "coffee 주세요.", "과일을 사요."] }), [
    known("기차가", "기차", "noun"),
  ]);
  const names = ["냉장고 속 수박", "K-pop"];

  it.each(["우", "우사", "새웃", "고", "추", "춥", "먹으", "먹었", "먹겠", "우산으", "기", "기차", "수바", "냉", "cof", "po", "비가 오", "비가 와"])(
    "%s can still become a word",
    (typed) => {
      expect(canBecome(typed, index, names)).toBe(true);
    },
  );

  it.each(["기린", "우박", "먹구", "비가 가", "tea", "K-rop"])("%s cannot", (typed) => {
    expect(canBecome(typed, index, names)).toBe(false);
  });

  it("leaves out a syllable that is not there yet", () => {
    expect(["ㅇ", "우산ㅇ", "우산", "비가 ㅇ"].map(withoutOpenSyllable)).toEqual(["", "우산", "우산", "비가 "]);
  });
});
