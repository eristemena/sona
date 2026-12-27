import { describe, expect, it } from "vitest";

import {
  countKoreanWords,
  describeBreakdownPrice,
  isTooLongToBreakDown,
  splitStep,
  wordsOfLine,
} from "../../packages/domain/src/content/breakdown.js";
import { checkBreakdown } from "../../packages/domain/src/content/breakdown-checks.js";
import { FACTS } from "../../packages/domain/src/content/breakdown-facts.js";
import { BREAKDOWN_EXAMPLES } from "../../packages/domain/src/content/breakdown-prompts.js";
import { breakdownCase, changed, GOOD_BREAKDOWNS, type BreakdownCase, type WrittenAnswer } from "../setup/breakdowns.js";

const check = ({ answer, ...line }: BreakdownCase) => checkBreakdown(line, answer);
/** The number of the check that found something, or null when the answer is good. */
const failedCheck = (one: BreakdownCase) => {
  const result = check(one);
  return "failedCheck" in result ? result.failedCheck : null;
};
const after = (name: keyof typeof GOOD_BREAKDOWNS, change: (answer: WrittenAnswer) => void) =>
  failedCheck(changed(GOOD_BREAKDOWNS[name], change));

/** Autumn, cut into 가 and 을. */
const autumn = breakdownCase("가을 좋아요.", "Musim gugur enak.", {
  words: "가|을/p:object 좋|아요/e:polite",
  verbs: ["adjective 좋다>좋>좋아요/아요:polite"],
  rows: [["Musim gugur", "word:가을", "을 menandai apa yang enak."], ["enak", "basic:좋다", "Kata sifat ada di akhir."]],
});

describe("a good answer", () => {
  it.each(Object.entries(GOOD_BREAKDOWNS))("passes: %s", (_name, one) => {
    expect(failedCheck(one)).toBeNull();
  });

  it.each([...BREAKDOWN_EXAMPLES.id, ...BREAKDOWN_EXAMPLES.en])("passes when it is an example in the task: $korean", ({ answer, ...line }) => {
    expect(checkBreakdown(line, answer)).not.toHaveProperty("failedCheck");
  });

  it("becomes data that the page can show without any rule", () => {
    expect(check(GOOD_BREAKDOWNS.onlyWater)).toEqual({
      isGood: true,
      isForExercise: true,
      breakdown: {
        words: [
          { text: "동생은", pieces: [{ text: "동생", kind: "word", fact: null }, { text: "은", kind: "particle", fact: "topic" }] },
          { text: "우유만", pieces: [{ text: "우유", kind: "word", fact: null }, { text: "만", kind: "particle", fact: "only" }] },
          { text: "마셔요", pieces: [{ text: "마셔요", kind: "word", fact: null }] },
        ],
        rows: [
          {
            meaning: "Adik",
            isInMeaning: true,
            korean: [{ kind: "word", pieces: [{ text: "동생", kind: "word" }, { text: "은", kind: "particle" }] }],
            missing: null,
            reason: "은 menandai siapa yang dibicarakan.",
          },
          { meaning: "saya", isInMeaning: true, korean: [], missing: "left-out", reason: "Sudah jelas ini adik siapa." },
          {
            meaning: "hanya",
            isInMeaning: true,
            korean: [{ kind: "particle", pieces: [{ text: "만", kind: "particle" }] }],
            missing: null,
            reason: "Menempel pada 우유: 우유만.",
          },
          {
            meaning: "minum",
            isInMeaning: true,
            korean: [{ kind: "basic", pieces: [{ text: "마시다", kind: "word" }] }],
            missing: null,
            reason: "Kata kerja ada di akhir.",
          },
          {
            meaning: "susu",
            isInMeaning: true,
            korean: [{ kind: "word", pieces: [{ text: "우유", kind: "word" }] }],
            missing: null,
            reason: "Apa yang diminum ada sebelum kata kerja.",
          },
        ],
        verbs: [
          {
            kind: "verb",
            steps: [
              { form: "마시다", ending: null, fact: null },
              { form: "마시", ending: null, fact: null },
              { form: "마셔요", ending: "어요", fact: "polite" },
            ],
          },
        ],
        note: null,
      },
    });
  });

  it("can also say that there is nothing to break down", () => {
    const nothing = { good: false, words: [], verbs: [], rows: [], note: "", exercise: false };
    expect(checkBreakdown({ korean: "헐!", meaning: "Hah!", language: "id" }, nothing)).toEqual({ isGood: false });
  });

  it("is for an exercise only with a verb or an adjective", () => {
    const one = breakdownCase("새 가방!", "Tas baru!", {
      words: "새 가방",
      rows: [["Tas", "word:가방", "Kata benda ada di belakang."], ["baru", "word:새", "Kata ini ada sebelum kata benda."]],
    });
    expect(check(one)).toMatchObject({ isGood: true, isForExercise: false });
  });
});

describe("each check finds its mistake", () => {
  it.each<[number, string, number | null]>([
    [1, "a changed letter in a word", after("dinner", ({ words }) => (words[0]!.text = "저넉"))],
    [1, "a word is lost", after("dinner", ({ words }) => words.shift())],
    [1, "the pieces have another letter", after("wentHome", ({ words }) => (words[1]!.pieces[0]!.text = "가"))],
    [1, "a word starts with a particle", after("dinner", ({ words }) => (words[0]!.pieces[0]!.kind = "particle"))],
    [2, "a particle does not fit the sound before it", failedCheck(autumn)],
    [3, "a Korean word that is not in the line", after("dinner", ({ rows }) => (rows[4]!.korean[0]!.text = "아침"))],
    [3, "a basic form without steps", after("dinner", ({ rows }) => (rows[3]!.korean[0]!.text = "마시다"))],
    [3, "an ending that is nowhere", after("dinner", ({ rows }) => (rows[2]!.korean[0]!.text = "겠"))],
    [3, "a particle that is nowhere", after("onlyWater", ({ rows }) => (rows[2]!.korean[0]!.text = "도"))],
    [4, "the first step is no basic form", after("dinner", ({ verbs }) => (verbs[0]!.steps[0]!.form = "먹어"))],
    [4, "the second step is not the first without 다", after("dinner", ({ verbs }) => (verbs[0]!.steps[1]!.form = "먹어"))],
    [4, "a step is shorter", after("willDo", ({ verbs }) => verbs[0]!.steps.push({ form: "할", ending: "ㄹ", fact: "none" }))],
    [4, "the steps end with another form", after("dinner", ({ verbs }) => (verbs[0]!.steps[3] = { form: "먹었습니다", ending: "습니다", fact: "formal" }))],
    [4, "only one step", after("shortForm", ({ verbs }) => verbs[0]!.steps.splice(1))],
    [5, "another ending than the one in the step", after("wentHome", ({ verbs, rows }) => {
      verbs[0]!.steps[2]!.ending = "었";
      rows[1]!.korean[0]!.text = "었";
    })],
    [5, "a step without its ending", after("dinner", ({ verbs }) => (verbs[0]!.steps[3]!.ending = ""))],
    [6, "a word that nobody explains", after("dinner", ({ rows }) => rows[4]!.korean.splice(0, 1, { kind: "basic", text: "먹다" }))],
    [6, "a particle that nobody explains", after("onlyWater", ({ rows }) => (rows[2]!.korean = [{ kind: "basic", text: "마시다" }]))],
    [6, "a particle alone in two rows, when the line has it once", after("onlyWater", ({ rows }) =>
      rows[4]!.korean.push({ kind: "particle", text: "만" }))],
    [7, "a word of the meaning is lost", after("dinner", ({ rows }) => (rows[2]!.meaning = ""))],
    [7, "the words stand in another order", after("dinner", ({ rows }) => rows.reverse())],
    [7, "a word has no brackets, but it is not in the meaning", after("dinner", ({ rows }) => (rows[1]!.inMeaning = true))],
    [7, "a word has brackets, but it is in the meaning", after("dinner", ({ rows }) => (rows[1]!.meaning = "makan"))],
    [8, "no reason", after("dinner", ({ rows }) => (rows[3]!.reason = " "))],
    [8, "Korean and also left out", after("dinner", ({ rows }) => (rows[3]!.missing = "left-out"))],
    [8, "neither Korean nor a word for it", after("dinner", ({ rows }) => (rows[1]!.missing = "no"))],
    [9, "the fact of another particle", after("wentHome", ({ words }) => (words[0]!.pieces[1]!.fact = "object"))],
    [9, "the fact of another ending in a step", after("dinner", ({ verbs }) => (verbs[0]!.steps[2]!.fact = "polite"))],
    [9, "the fact of 고 싶다 at a 고 without 싶", after("english", ({ words }) => (words[1]!.pieces[1]!.fact = "wish"))],
    [9, "the fact of a particle on an ending of the list", after("dinner", ({ words }) => (words[1]!.pieces[2]!.fact = "topic"))],
    [10, "one reason is English", after("dinner", ({ rows }) => (rows[3]!.reason = "The verb is at the end."))],
    [10, "the note is English", after("dinner", (answer) => (answer.note = "It is not said in speech."))],
    [10, "short English reasons, only seen together", after("dinner", (answer) => {
      answer.rows.forEach((row) => (row.reason = "Verb is last"));
      answer.note = "";
    })],
    [10, "Indonesian in the place of English", after("english", ({ rows }) => (rows[1]!.reason = "Bentuk ini ada di akhir dan sudah lampau."))],
    [10, "a meaning in Korean", after("dinner", ({ rows }) => (rows[1]!.meaning = "너"))],
  ])("check %i: %s", (number, _what, found) => {
    expect(found).toBe(number);
  });

  it.each([
    ["nothing", undefined],
    ["a text", "good"],
    ["no words", { ...GOOD_BREAKDOWNS.dinner.answer, words: "저녁" }],
    ["a piece of a new kind", changed(GOOD_BREAKDOWNS.dinner, ({ words }) => (words[0]!.pieces[0]!.kind = "noun")).answer],
    ["a fact that is not on the list", changed(GOOD_BREAKDOWNS.dinner, ({ words }) => (words[1]!.pieces[1]!.fact = "magic")).answer],
    ["a row with another word for missing", changed(GOOD_BREAKDOWNS.dinner, ({ rows }) => (rows[1]!.missing = "gone")).answer],
  ])("a wrong form is 0: %s", (_what, answer) => {
    const { korean, language, meaning } = GOOD_BREAKDOWNS.dinner;
    expect(checkBreakdown({ korean, language, meaning }, answer)).toEqual({ failedCheck: 0 });
  });
});

describe("the hard places", () => {
  it("저 and 는 are not 전", () => {
    expect(after("shortForm", ({ words }) => (words[0] = { text: "전", pieces: [
      { text: "저", kind: "word", fact: "none" },
      { text: "는", kind: "particle", fact: "topic" },
    ] }))).toBe(1);
  });

  it("the end of a melted form has the same letters, and its vowel fits", () => {
    const passes = (steps: string) => {
      const [form] = steps.split(">").at(-1)!.split("/");
      const words = form!.split(" ").join(" ");
      return failedCheck(breakdownCase(`${form}.`, "Begitu.", {
        words,
        verbs: [steps],
        rows: [["Begitu", `basic:${steps.split(">")[0]!.replace("adjective ", "")}`, "Kata ini ada di akhir."]],
      }));
    };
    for (const steps of [
      "춥다>춥>추워요/어요", "모르다>모르>몰랐/았>몰랐어/어", "돕다>돕>도와요/아요", "크다>크>커요/어요", "듣다>듣>들었/었>들었어요/어요",
      "마시다>마시>마셨/었>마셨어요/어요", "주다>주>줬/었>줬어요/어요", "되다>되>됐/었>됐어요/어요", "좋아하다>좋아하>좋아해요/여요",
      "합격하다>합격하>합격합니다/ㅂ니다", "만들다>만들>만든/ㄴ", "드시다>드시>드세요/세요", "가르치다>가르치>가르쳐 주세요/어 주세요",
      "있다>있>있고/고>있고 싶어요/싶어요", "오다>오>오지/지>오지 않아요/않아요", "낫다>낫>나아요/아요", "그렇다>그렇>그래요/어요", "가다>가",
    ]) {
      expect(passes(steps), steps).toBeNull();
    }
    for (const steps of ["마시다>마시>마셨/았>마셨어요/어요", "먹다>먹>먹었/았>먹었어요/어요", "가다>가>갈/ㄴ>갈 거예요/거예요", "오다>오>왔/었>왔어요/어요"]) {
      expect(passes(steps), steps).toBe(5);
    }
  });

  it("the steps can stop before a particle, but not before an ending", () => {
    const line = (verb: string, words: string) =>
      failedCheck(breakdownCase(words.replace(/\/[pe]|\|/g, ""), "Pergi.", {
        words,
        verbs: [verb],
        rows: [["Pergi", "basic:가다", "Kata kerja ada di sini."]],
      }));
    expect(line("가다>가>가서/서", "가|서/e|는/p")).toBeNull();
    expect(line("가다>가", "가|서/e")).toBe(4);
  });

  it("the same word two times in a line", () => {
    const twice = (second: string) =>
      failedCheck(breakdownCase("친구는 친구예요.", "Teman ya teman.", {
        words: "친구|는/p:topic 친구|예요/e",
        verbs: ["이다>이>예요/예요"],
        rows: [["Teman", "word:친구는", "는 menandai topiknya."], ["ya", "not-there", "Hanya untuk nada bicara."], ["teman", second, "Kata benda ada di akhir."]],
      }));
    expect(twice("word:친구")).toBeNull();
    expect(twice("basic:이다")).toBe(6);
  });

  it("a noun before 이다 needs a row of its own", () => {
    expect(after("student", ({ rows }) => (rows[2]!.korean = [{ kind: "basic", text: "이다" }]))).toBe(6);
  });

  it.each([
    ["TV를 켰어요.", "TV|를/p:object 켰|어요/e:polite", "TV를"],
    ["3은 켰어요.", "3|은/p:topic 켰|어요/e:polite", "3은"],
    ["서울로 켰어요.", "서울|로/p:direction 켰|어요/e:polite", "서울로"],
  ])("Sona cannot hear the last sound, or it is ㄹ: %s", (korean, words, first) => {
    const one = breakdownCase(korean, "Itu saya nyalakan.", {
      words,
      verbs: ["켜다>켜>켰/었:past>켰어요/어요:polite"],
      rows: [["Itu", `word:${first}`, "Kata ini ada di awal."], ["saya", "left-out", "Sudah jelas."], ["nyalakan", "basic:켜다", "Kata kerja ada di akhir."]],
    });
    expect(failedCheck(one)).toBeNull();
  });

  it("signs, spaces and large letters do not count", () => {
    expect(after("dinner", ({ rows, words }) => {
      rows[2]!.meaning = "sudah";
      rows[4]!.meaning = "malam?";
      words[1]!.text = "먹었어요?";
    })).toBeNull();
  });

  it("the first half of a form of two words can have its fact: 고 before 싶지, and 지 before 않아요", () => {
    const { answer, ...line } = changed(GOOD_BREAKDOWNS.twoWordForms, ({ words }) => {
      words[3]!.pieces[1]!.fact = "wish";
      words[4]!.pieces[1]!.fact = "not";
    });
    expect(checkBreakdown(line, answer)).toMatchObject({ isGood: true });
  });

  it("the last part of a form can have its fact: 예요 after 거, but not 예요 after a noun", () => {
    const named = changed(GOOD_BREAKDOWNS.willDo, ({ words }) => (words.at(-1)!.pieces[1]!.fact = "future"));
    const result = check(named);
    expect(result).toMatchObject({ isGood: true });
    expect("breakdown" in result && result.breakdown.words.at(-1)!.pieces[1]).toMatchObject({ text: "예요", fact: "future" });
    expect(after("student", ({ words }) => (words[1]!.pieces[1]!.fact = "future"))).toBe(9);
  });

  it("a particle beside its word and also alone is only double, not wrong", () => {
    expect(after("onlyWater", ({ rows }) => (rows[4]!.korean[0]!.text = "우유만"))).toBeNull();
  });

  it("로 can say what somebody works as, and 아 or 어 can end a casual line", () => {
    const teacher = breakdownCase("저는 교사로 일했어.", "Aku bekerja sebagai guru.", {
      words: "저|는/p:topic 교사|로/p:as 일했|어/e:casual",
      verbs: ["일하다>일하>일했/였:past>일했어/어:casual"],
      rows: [
        ["Aku", "word:저는", "는 menandai siapa yang dibicarakan."],
        ["bekerja", "basic:일하다", "Kata kerja ada di akhir kalimat."],
        ["sebagai", "particle:로", "Menempel pada 교사: 교사로."],
        ["guru", "word:교사", "Ini pekerjaannya."],
      ],
    });
    expect(check(teacher)).toMatchObject({ isGood: true });
  });

  it.each<[string, BreakdownCase]>([
    ["자", breakdownCase("내일도 만나자.", "Besok ketemu lagi.", {
      words: "내일|도/p:also 만나|자/e:shall-we",
      verbs: ["만나다>만나>만나자/자:shall-we"],
      rows: [
        ["Besok", "word:내일", "Waktu ada di awal."],
        ["ketemu", "basic:만나다", "자 dipakai untuk mengajak."],
        ["lagi", "particle:도", "Menempel pada 내일: 내일도."],
      ],
    })],
    ["처럼", breakdownCase("눈처럼 와요.", "Datang seperti salju.", {
      words: "눈|처럼/p:also 와요",
      verbs: ["오다>오>와요/아요:polite"],
      rows: [
        ["Datang", "basic:오다", "Kata kerja ada di akhir."],
        ["seperti", "particle:처럼", "Menempel pada 눈: 눈처럼."],
        ["salju", "word:눈", "Kata benda ada di depan."],
      ],
    })],
    ["전", changed(GOOD_BREAKDOWNS.shortForm, ({ words }) => (words[0]!.pieces[0]!.fact = "topic"))],
  ])("a form that no fact has loses only the name: %s", (form, one) => {
    const result = check(one);
    if (!("breakdown" in result)) {
      throw new Error("It must be good.");
    }
    const { rows, verbs, words } = result.breakdown;
    const parts = [
      ...words.flatMap(({ pieces }) => pieces),
      ...verbs.flatMap(({ steps }) => steps.map(({ ending, fact }) => ({ text: ending, fact }))),
    ].filter(({ text }) => text === form);
    expect(parts.length).toBeGreaterThan(0);
    expect(parts.every(({ fact }) => fact === null)).toBe(true);
    expect(rows.map(({ reason }) => reason)).toEqual(one.answer.rows.map(({ reason }) => reason));
  });

  it("a refused name goes along with the number, and never a text", () => {
    expect(check(changed(GOOD_BREAKDOWNS.wentHome, ({ words }) => (words[0]!.pieces[1]!.fact = "object")))).toEqual({
      failedCheck: 9,
      refusedFact: "object",
    });
  });

  it("no name of a fact is allowed", () => {
    expect(after("wentHome", ({ verbs, words }) => {
      words[0]!.pieces[1]!.fact = "none";
      verbs[0]!.steps.forEach((step) => (step.fact = "none"));
    })).toBeNull();
  });

  it("a letter that a computer writes in two parts is the same letter", () => {
    expect(after("dinner", ({ words }) => (words[0]!.text = "저녁".normalize("NFD")))).toBeNull();
  });

  it("each fact has its own name and at least one form", () => {
    for (const [name, { forms, text }] of Object.entries(FACTS)) {
      expect(name).toMatch(/^[a-z-]+$/);
      expect(forms.length).toBeGreaterThan(0);
      expect(text).toMatch(/\.$/);
    }
  });
});

describe("the small functions", () => {
  it("the words of a line have no signs around them", () => {
    expect(wordsOfLine('"너, 1,000원 있어?" - 응...')).toEqual(["너", "1,000원", "있어", "응"]);
    expect(wordsOfLine("...!")).toEqual([]);
  });

  it("the new part of a step is all after the same syllables", () => {
    expect(splitStep("먹", "먹었")).toEqual(["먹", "었"]);
    expect(splitStep("가", "갔")).toEqual(["", "갔"]);
    expect(splitStep("하", "할")).toEqual(["", "할"]);
    expect(splitStep("할", "할 거예요")).toEqual(["할", " 거예요"]);
    expect(splitStep("먹다", "먹")).toEqual(["먹", ""]);
    expect(splitStep(null, "먹다")).toEqual(["먹다", ""]);
  });

  it("30 Korean words are not too long, 31 are", () => {
    const line = (count: number) => `${Array.from({ length: count }, () => "물").join(" ")} OK 100`;
    expect(countKoreanWords(line(30))).toBe(30);
    expect(isTooLongToBreakDown(line(30))).toBe(false);
    expect(isTooLongToBreakDown(line(31))).toBe(true);
  });

  it("the price is the one of the first line after a pause, as measured in the paid test", () => {
    const line = (count: number) => Array.from({ length: count }, () => "물").join(" ");
    const prices = [1, 4, 6, 13, 30].map((count) => describeBreakdownPrice(line(count)));
    expect(prices).toEqual(["about $0.02", "about $0.03", "about $0.03", "about $0.04", "about $0.07"]);
  });
});
