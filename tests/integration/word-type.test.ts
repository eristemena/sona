import { describe, expect, it } from "vitest";

import { buildWordUserPrompt } from "../../packages/domain/src/content/word-prompts.js";
import {
  buildWordTypeSystemPrompt,
  buildWordTypeUserPrompt,
  canHaveWordType,
  checkWordType,
  KIND_NAMES,
  toWordTypeLine,
  WORD_KINDS,
  WORD_TYPE_ANSWER,
  type WordKind,
} from "../../packages/domain/src/content/word-type.js";

const check = (token: string, wordKind: string, basicForm: string, basicMeaning = "arti") =>
  checkWordType(token, { wordKind, basicForm, basicMeaning }, "id");

/** The word, the kind, the basic form. All rows of "Special words", and more of the same. */
const GOOD: Array<[token: string, kind: WordKind, basicForm: string]> = [
  ["바빠요", "adjective", "바쁘다"],
  ["먹을까요", "verb", "먹다"],
  ["보러", "verb", "보다"],
  ["김치를", "noun", "김치"],
  ["크게", "adjective", "크다"],
  ["빨리", "adverb", "빨리"],
  ["네", "exclamation", "네"],
  ["와", "exclamation", "와"],
  ["학생이에요", "noun", "학생"],
  ["커피요", "noun", "커피"],
  ["저는", "pronoun", "저"],
  ["제가", "pronoun", "저"],
  ["전", "pronoun", "저"],
  ["지민이가", "name", "지민"],
  ["서울에서", "noun", "서울"],
  ["두", "number", "두"],
  ["두시에", "number", "두시"],
  ["시에", "noun", "시"],
  ["할", "verb", "하다"],
  ["거예요", "noun", "거"],
  ["할거예요", "verb", "하다"],
  ["예쁜", "adjective", "예쁘다"],
  ["새", "determiner", "새"],
  ["날", "pronoun", "나"],
  ["넌", "pronoun", "너"],
  ["네가", "pronoun", "너"],
  ["영활", "noun", "영화"],
  ["있어요", "verb", "있다"],
  ["없어요", "adjective", "없다"],
  ["싶어요", "adjective", "싶다"],
  ["는", "particle", "는"],
  ["드세요", "verb", "들다"],
  // Only ㄴ or ㄹ comes under the last syllable.
  ...(["난", "널", "절", "뭘", "여긴", "이건"] as const).map(
    (token, index): [string, WordKind, string] => [token, "pronoun", ["나", "너", "저", "뭐", "여기", "이거"][index]!],
  ),
  // The fixed list.
  ...(
    [
      ["나", "내", "내가"],
      ["너", "네", "네가", "니가"],
      ["저", "제", "제가"],
      ["누구", "누가"],
      ["거", "게"],
      ["이거", "이게"],
      ["그거", "그게"],
      ["저거", "저게"],
      ["이것", "이거예요", "이건", "이걸로", "이게"],
      ["그것", "그거", "그건", "그걸", "그게"],
      ["저것", "저거", "저건", "저걸", "저게"],
      ["것", "거예요", "건", "걸", "게"],
      ["무엇", "뭐예요", "뭘", "뭔가"],
    ] as const
  ).flatMap(([basicForm, ...tokens]) => tokens.map((token): [string, WordKind, string] => [token, "pronoun", basicForm])),
];

describe("the checks of the kind and the basic form", () => {
  it.each(GOOD)("%s is %s, from %s", (token, kind, basicForm) => {
    expect(check(token, kind, basicForm)).toEqual({ kind, basicForm, meaning: "arti" });
  });

  it.each([
    ["another verb", "드세요", "verb", "먹다"],
    ["a verb without 다", "먹어요", "verb", "먹"],
    ["only 다", "다", "verb", "다"],
    ["물을 is not 무", "물을", "noun", "무"],
    ["산이 is not 사", "산이", "noun", "사"],
    ["말은 is not 마", "말은", "noun", "마"],
    ["밥 is not 바", "밥", "noun", "바"],
    ["강 is not 가", "강", "noun", "가"],
    ["another noun", "김치를", "noun", "배추"],
    ["the list is only for its words", "내일", "noun", "나"],
    ["a kind that Sona does not know", "비가", "counter", "비"],
    ["unclear", "비가", "unclear", "비"],
    ["nothing", "비가", "noun", ""],
    ["Latin letters", "비가", "noun", "bi"],
    ["a space", "공부해요", "verb", "공부 하다"],
    ["only letters", "비가", "noun", "ㅂ"],
  ])("no line for %s", (_why, token, kind, basicForm) => {
    expect(check(token, kind, basicForm)).toBeNull();
  });

  it.each(["coffee", "coffee를", "ㅋㅋ", "3시에", "", "어 아"])("no line and no question for %s", (token) => {
    expect(canHaveWordType(token)).toBe(false);
    expect(check(token, "noun", token)).toBeNull();
  });

  it("있다 is always a verb and 없다 always an adjective, also when Claude says another kind", () => {
    for (const kind of ["adjective", "verb", "unclear"]) {
      expect(check("있어요", kind, "있다")?.kind).toBe("verb");
      expect(check("없는", kind, "없다")?.kind).toBe("adjective");
    }
    expect(check("재미있어요", "adjective", "재미있다")?.kind).toBe("adjective");
  });

  it.each([
    ["is empty", " "],
    ["is longer than 4 words", "satu dua tiga empat lima"],
    ["is in the wrong language", "to be busy"],
    ["is Korean", "바쁘다"],
    ["has brackets in it", "sibuk (orang)"],
  ])("the line stays without brackets when the meaning %s", (_why, basicMeaning) => {
    expect(check("바빠요", "adjective", "바쁘다", basicMeaning)).toEqual({ kind: "adjective", basicForm: "바쁘다", meaning: null });
  });

  it("takes no answer that is no text", () => {
    expect(checkWordType("비가", { wordKind: 1, basicForm: null, basicMeaning: undefined }, "id")).toBeNull();
  });
});

describe("the text of the line", () => {
  const line = (token: string, kind: WordKind, basicForm: string, meaning: string | null, language: "en" | "id", above: string | null = null) => {
    const { from, kindName, meaning: shown } = toWordTypeLine({ kind, basicForm, meaning }, { token, meaning: above, language });
    return [kindName, from && `${from.word} ${from.basicForm}`, shown && `(${shown})`].filter(Boolean).join(" ");
  };

  it("has a name for each kind in both languages", () => {
    expect(WORD_KINDS.map((kind) => [KIND_NAMES.en[kind], KIND_NAMES.id[kind]])).toEqual([
      ["noun", "kata benda"],
      ["name", "nama"],
      ["pronoun", "kata ganti"],
      ["number", "kata bilangan"],
      ["verb", "kata kerja"],
      ["adjective", "kata sifat"],
      ["determiner", "kata penentu"],
      ["adverb", "kata keterangan"],
      ["particle", "partikel"],
      ["exclamation", "kata seru"],
    ]);
  });

  it("says where the word comes from", () => {
    expect(line("바빠요", "adjective", "바쁘다", "sibuk", "id", "sibuk?")).toBe("kata sifat dari 바쁘다 (sibuk)");
    expect(line("바빠요", "adjective", "바쁘다", "to be busy", "en")).toBe("adjective from 바쁘다 (to be busy)");
  });

  it("is only the kind when the word is its basic form", () => {
    expect(line("빨리", "adverb", "빨리", "cepat", "id")).toBe("kata keterangan");
  });

  it("does not say the meaning above again", () => {
    expect(line("김치를", "noun", "김치", "Kimchi", "id", "kimchi ")).toBe("kata benda dari 김치");
    expect(line("김치를", "noun", "김치", null, "id")).toBe("kata benda dari 김치");
  });
});

describe("the question to Claude", () => {
  const word = { token: "바빠요", sentenceContext: "요즘 바빠요?", canonicalForm: "바빠요" };

  it("asks for the three new fields at the end, also after the grammar", () => {
    expect(buildWordUserPrompt({ ...word, language: "id" }, false)).toContain("sentence_translation, wordKind, basicForm, basicMeaning.");
    expect(buildWordUserPrompt({ ...word, language: "id" }, true)).toContain("grammarExplanation, wordKind, basicForm, basicMeaning.");
  });

  it.each(["en", "id"] as const)("the small one has the same rules and all kinds, in %s", (language) => {
    const small = buildWordTypeUserPrompt({ ...word, language, meaning: "sibuk?" });
    expect(small).toContain("요즘 바빠요?");
    expect(small).toContain("Tapped token: 바빠요");
    expect(small).toContain("sibuk?");
    const rules = small.slice(small.indexOf("wordKind, basicForm and basicMeaning are"));
    expect(rules.length).toBeGreaterThan(300);
    expect(buildWordUserPrompt({ ...word, language }, false)).toContain(rules);
    for (const kind of WORD_KINDS) {
      expect(rules).toContain(kind);
    }
    expect(`${buildWordTypeSystemPrompt(language)} ${small}`.includes("Indonesian")).toBe(language === "id");
    expect(WORD_TYPE_ANSWER.wordKind.enum).toEqual([...WORD_KINDS, "unclear"]);
    expect(Object.keys(WORD_TYPE_ANSWER)).toEqual(["wordKind", "basicForm", "basicMeaning"]);
  });
});
