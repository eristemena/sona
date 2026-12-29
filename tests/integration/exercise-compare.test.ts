import { describe, expect, it } from "vitest";

import { checkExercise } from "../../packages/domain/src/content/exercise-checks.js";
import { compareLines, findNextPiece } from "../../packages/domain/src/content/exercise-compare.js";
import type { Exercise, ExercisePiece, MarkedLine } from "../../packages/domain/src/content/exercise.js";
import { exerciseCase, GOOD_EXERCISES, withoutParticles, type ExerciseCase } from "../setup/exercises.js";

const PARTICLES = ["을", "를", "에서", "에", "는", "이", "하고", "에게"];
/** "어제 역 에서": a particle is known by its text. */
const pieces = (short: string): ExercisePiece[] =>
  short.split(" ").filter(Boolean).map((text) => ({ kind: PARTICLES.includes(text) ? "particle" : "word", text }));

function use(one: ExerciseCase) {
  const result = checkExercise(one, one.answer);
  if (!("exercise" in result)) throw new Error(JSON.stringify(result));
  const { exercise } = result;
  return {
    exercise,
    compare: (short: string, form: string | null) => compareLines(exercise, one.korean, pieces(short), form),
    next: (short: string, form: string | null = null) => findNextPiece(exercise as Exercise, pieces(short), form),
  };
}
const marked = (line: MarkedLine | null) => line && [line.text, ...line.marks.map(({ end, start }) => line.text.slice(start, end))];

const umbrella = use(GOOD_EXERCISES.umbrella);
const RIGHT = "어제 역 에서 우산 을";

describe("the line of the learner beside the line of the lesson", () => {
  it("is the same: one line, with the signs of the lesson", () => {
    expect(umbrella.compare(RIGHT, "샀어요")).toEqual({
      result: "same", mayBeRight: false, yours: null, lesson: { text: "어제 역에서 우산을 샀어요.", marks: [], formAt: 11 }, forms: [], particles: [], missing: null,
    });
  });

  it("is only shown, without a word about the learner", () => {
    expect(umbrella.compare("", null)).toMatchObject({ result: "shown", yours: null, mayBeRight: false, lesson: { marks: [] } });
  });

  it("is right too: another order, with the words that stand in another place", () => {
    const { lesson, result, mayBeRight, yours } = umbrella.compare("역 에서 어제 우산 을", "샀어요");
    expect([result, mayBeRight]).toEqual(["right-too", false]);
    expect(marked(yours)).toEqual(["역에서 어제 우산을 샀어요.", "역에서", "어제"]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "어제", "역에서"]);
  });

  it("is right too: a particle that is left out marks the word in both lines", () => {
    const { lesson, result, yours } = umbrella.compare("어제 역 에서 우산", "샀어요");
    expect(result).toBe("right-too");
    expect(marked(yours)).toEqual(["어제 역에서 우산 샀어요.", "우산"]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "우산을"]);
  });

  it("has another form: only the form is marked, with what both mean", () => {
    const { forms, lesson, mayBeRight, particles, result, yours } = umbrella.compare(RIGHT, "살 거예요");
    expect([result, mayBeRight, particles]).toEqual(["other", false, []]);
    expect(marked(yours)).toEqual(["어제 역에서 우산을 살 거예요.", "살 거예요"]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "샀어요"]);
    expect(forms).toEqual([{ form: "살 거예요", means: "akan membeli" }, { form: "샀어요", means: "sudah membeli" }]);
  });

  it("has the extra particle: only the particles are marked, and the one of the learner is explained first", () => {
    const { forms, lesson, mayBeRight, particles, result, yours } = umbrella.compare("어제 역 에 우산 을", "샀어요");
    expect([result, mayBeRight, forms]).toEqual(["other", false, []]);
    expect(marked(yours)).toEqual(["어제 역에 우산을 샀어요.", "에"]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "에서"]);
    expect(particles).toEqual([{ text: "에", does: "menandai tujuan" }, { text: "에서", does: "menandai bagian ini" }]);
  });

  it("has the extra particle where the lesson has none: only this one is explained, and the word is marked", () => {
    const { lesson, particles, yours } = umbrella.compare("어제 에 역 에서 우산 을", "샀어요");
    expect(marked(yours)).toEqual(["어제에 역에서 우산을 샀어요.", "어제에"]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "어제"]);
    expect(particles.map(({ text }) => text)).toEqual(["에"]);
  });

  it("has another form and the extra particle: both are explained", () => {
    const { forms, particles } = umbrella.compare("어제 역 에 우산 을", "사고 싶어요");
    expect([forms.length, particles.length]).toEqual([2, 2]);
  });

  it("may be right too, when Sona knows no reason", () => {
    expect(umbrella.compare("우산 을 어제 역 에서", "샀어요")).toMatchObject({ result: "other", mayBeRight: true });
  });

  it.each([
    ["a word is missing", "역 에서 우산 을", "샀어요"],
    ["another form", RIGHT, "살 거예요"],
    ["the extra particle", "어제 역 에 우산 을", "샀어요"],
    ["the sound does not fit", "어제 을 역 에서 우산", "샀어요"],
    ["a particle at the start", "에서 어제 역 우산 을", "샀어요"],
  ])("Sona knows a reason: %s", (_name, short, form) => {
    expect(umbrella.compare(short, form)).toMatchObject({ result: "other", mayBeRight: false });
  });

  it("a missing word is marked only in the line of the lesson", () => {
    const { lesson, yours } = umbrella.compare("역 에서 우산 을", "샀어요");
    expect(marked(yours)).toEqual(["역에서 우산을 샀어요."]);
    expect(marked(lesson)).toEqual(["어제 역에서 우산을 샀어요.", "어제"]);
  });

  it("a particle at the start stands alone and is marked", () => {
    expect(marked(umbrella.compare("에서 어제 역 우산 을", "샀어요").yours)).toEqual(["에서 어제 역 우산을 샀어요.", "에서", "역"]);
  });

  it("a word that is there two times is compared by its place", () => {
    const twice = use(
      exerciseCase("아주 큰 모자를 아주 싸게 샀어요.", "Saya membeli topi besar dengan murah.", {
        words: "아주 큰 모자|를 아주 싸게",
        verb: ["사다", "샀어요", "past", "beli"],
        others: [["사고 싶어요", "want", "ingin beli"], ["사지 않아요", "not", "tidak beli"]],
        extra: ["에서", "tempat melakukan sesuatu"],
      }),
    );
    expect(twice.compare("아주 큰 모자 를 아주 싸게", "샀어요").result).toBe("same");
    const { lesson, yours } = twice.compare("아주 싸게 모자 를 아주 큰", "샀어요");
    expect(marked(yours)!.slice(1)).toEqual(["싸게", "큰"]);
    expect(marked(lesson)!.slice(1)).toEqual(["큰", "싸게"]);
  });

  it("the signs and the spaces of the lesson stay, and the marks are at the right letters", () => {
    const line = { ...GOOD_EXERCISES.umbrella, korean: "“어제,  역에서 우산을 샀어요!”" };
    const { lesson, yours } = compareLines(umbrella.exercise, line.korean, pieces("어제 역 에 우산 을"), "살 거예요");
    expect(marked(lesson)).toEqual([line.korean, "에서", "샀어요"]);
    expect(marked(yours)).toEqual(["어제 역에 우산을 살 거예요!", "에", "살 거예요"]);
  });

  it("two particles at one word", () => {
    const places = use(GOOD_EXERCISES.twoPlaces);
    const { lesson, yours } = places.compare("3시 에 도서관 에서 친구 에 대해", "말해요");
    expect(marked(yours)).toContain("에서");
    expect(marked(lesson)).toEqual([GOOD_EXERCISES.twoPlaces.korean, "에서는"]);
  });
});

describe("a missing particle", () => {
  const { school } = GOOD_EXERCISES;
  const NEW = "Kemarin saya bertemu teman sekolah.";
  type Kinds = Parameters<typeof withoutParticles>[1][];
  /** What Sona says. The kinds are the ones of 에서 and 를. */
  const say = (short: string, kinds: Kinds, { also = [], form = "만났어요" }: { also?: string[]; form?: string } = {}) => {
    const one = kinds.length > 0 ? withoutParticles(school, ...kinds) : structuredClone(school);
    one.answer.alsoRight = also;
    const { mayBeRight, missing, result } = use(one).compare(short, form);
    return [result, mayBeRight, missing];
  };
  const CHANGES: Kinds = [["changes", NEW], "same"];
  const WITHOUT_ESEO = "어제 학교 친구 를";
  const MAY_CHANGE = { text: "에서", kind: "unclear" };
  const NEEDED = { text: "에서", kind: "needed" };
  const DIFFER = ["other", false, null];
  const MAY_BE_RIGHT = ["other", true, null];

  it("case 1: a line that Claude listed is right too", () => {
    expect(say(WITHOUT_ESEO, ["unclear", "same"], { also: ["어제 학교 친구를 만났어요."] })).toEqual(["right-too", false, null]);
  });

  it.each([
    ["at the wrong words", "어제 학교 를 친구 에서"],
    ["one moved to a word without one", "어제 에서 학교 친구 를"],
    ["one moved, and another one is missing", "어제 에서 학교 친구"],
    ["one moved, in another order", "친구 에서 어제 학교 를"],
  ])("case 2: particles behind other words, %s: only that the parts differ", (_name, short) => {
    expect(say(short, CHANGES)).toEqual(DIFFER);
    expect(say(short, ["same", "same"])).toEqual(DIFFER);
  });

  it("case 3: one is missing, and its kind says what", () => {
    expect(say(WITHOUT_ESEO, CHANGES)).toEqual(["other", false, { text: "에서", kind: "changes", newMeaning: NEW }]);
    expect(say(WITHOUT_ESEO, ["needed", "same"])).toEqual(["other", false, NEEDED]);
    expect(say(WITHOUT_ESEO, ["unclear", "same"])).toEqual(["other", false, MAY_CHANGE]);
    expect(say("어제 학교 에서 친구", CHANGES)).toEqual(["right-too", false, null]);
  });

  it("case 3: an answer from before does not know it", () => {
    expect(say(WITHOUT_ESEO, [])).toEqual(["other", false, MAY_CHANGE]);
  });

  it.each<[string, string, Kinds, unknown[]]>([
    ["two missing, one is needed", "어제 학교 친구", [["changes", NEW], "needed"], ["other", false, { text: "를", kind: "needed" }]],
    ["two missing, one changes the meaning", "어제 학교 친구", ["unclear", ["changes", NEW]], ["other", false, { text: "를", kind: "unclear" }]],
    ["two missing, both unclear: the first one", "어제 학교 친구", ["unclear", "unclear"], ["other", false, MAY_CHANGE]],
    ["two missing, both needed: the first one", "어제 학교 친구", ["needed", "needed"], ["other", false, NEEDED]],
    ["two missing, both the same", "어제 학교 친구", ["same", "same"], MAY_BE_RIGHT],
    ["one missing in another order, needed", "친구 를 어제 학교", ["needed", "same"], ["other", false, NEEDED]],
    ["one missing in another order, changes: never the sentence", "친구 를 어제 학교", CHANGES, ["other", false, MAY_CHANGE]],
    ["one missing in another order, the same", "학교 에서 어제 친구", CHANGES, MAY_BE_RIGHT],
  ])("case 4: %s", (_name, short, kinds, said) => {
    expect(say(short, kinds)).toEqual(said);
  });

  it("case 5: only another order", () => {
    expect(say("친구 를 어제 학교 에서", CHANGES)).toEqual(MAY_BE_RIGHT);
  });

  it.each([
    ["another form", WITHOUT_ESEO, "만날 거예요"],
    ["the extra particle", "어제 에 학교 친구 를", "만났어요"],
    ["a missing word", "학교 친구 를", "만났어요"],
    ["a sound that does not fit", "어제 학교 을 친구 를", "만났어요"],
  ])("stays as before with %s, also when a particle is missing", (_name, short, form) => {
    expect(say(short, CHANGES, { form })).toEqual(DIFFER);
  });

  it("two particles behind one word have their own kinds", () => {
    const places = use(withoutParticles(GOOD_EXERCISES.twoPlaces, "same", "changes", "needed", "same"));
    expect(places.compare("3시 에 도서관 에서 친구 에 대해", "말해요").missing).toEqual({ text: "는", kind: "needed" });
    expect(places.compare("3시 에 도서관 친구 에 대해", "말해요").missing).toEqual({ text: "는", kind: "needed" });
  });

  it("the same particle two times: the place decides, and when it cannot, it is unclear", () => {
    const line = (words: string) =>
      exerciseCase(`${words.replaceAll("|", "")} 샀어요.`, "Kemarin saya beli.", {
        ...{ words, verb: ["사다", "샀어요", "past", "membeli"], extra: ["하고", "bersama"] },
        others: [["살 거예요", "future", "akan membeli"], ["사고 싶어요", "want", "ingin membeli"]],
      });
    const two = use(withoutParticles(line("모자|를 구두|를"), "same", "needed"));
    expect(two.compare("모자 구두 를", "샀어요").result).toBe("right-too");
    expect(two.compare("모자 를 구두", "샀어요").missing).toEqual({ text: "를", kind: "needed" });
    // The same word two times, in another order: nobody knows which 를 it is.
    const twice = use(withoutParticles(line("모자|를 또 모자|를"), "needed", "same"));
    expect(twice.compare("모자 를 모자 또", "샀어요").missing).toEqual({ text: "를", kind: "unclear" });
  });

  it("does not change the marks", () => {
    const { lesson, yours } = use(withoutParticles(school, ...CHANGES)).compare(WITHOUT_ESEO, "만났어요");
    expect([marked(yours), marked(lesson)]).toEqual([["어제 학교 친구를 만났어요.", "학교"], [school.korean, "학교에서"]]);
  });

  it("the explained particles have nothing new in them", () => {
    const { particles } = use(withoutParticles(school, ...CHANGES)).compare("어제 학교 에 친구 를", "만났어요");
    expect(particles).toEqual([{ text: "에", does: "menandai tujuan" }, { text: "에서", does: "menandai bagian ini" }]);
  });
});

describe("Next piece", () => {
  const shorts = (answer: ReturnType<typeof umbrella.next>) =>
    answer.kind === "piece" ? [answer.pieces.map(({ text }) => text).join(" "), answer.place] : answer;

  it.each<[string, string, string, number]>([
    ["starts with the first word", "", "어제", 0],
    ["puts a word between, and the others move on", "어제 우산", "어제 역 우산", 1],
    ["puts a particle behind its word", "어제 역 우산", "어제 역 에서 우산", 2],
    ["takes a right piece from a later place", "어제 우산 을 역 에서", "어제 역 우산 을 에서", 1],
    ["sends the extra one back from its place", "어제 역 에 우산 을", "어제 역 에서 우산 을", 2],
    ["leaves the extra one at a later place", "역 에", "어제 역 에", 0],
  ])("%s", (_name, before, after, place) => {
    expect(shorts(umbrella.next(before))).toEqual([after, place]);
  });

  it("sends back what is too much at the end, then gives the form, then nothing", () => {
    expect(shorts(umbrella.next(`${RIGHT} 에`))).toEqual([RIGHT, 4]);
    expect(umbrella.next(RIGHT)).toEqual({ kind: "form", form: "샀어요" });
    expect(umbrella.next(RIGHT, "살 거예요")).toEqual({ kind: "form", form: "샀어요" });
    expect(umbrella.next(RIGHT, "샀어요")).toEqual({ kind: "done" });
  });

  it.each(["", "을 에 에서 우산 역 어제", "에 어제", "우산 을 역 에서 어제 에"])("comes to the line from %j, each time with one tap", (start) => {
    let now = start;
    for (let taps = 0; taps < 7; taps += 1) {
      const answer = umbrella.next(now);
      if (answer.kind !== "piece") break;
      now = answer.pieces.map(({ text }) => text).join(" ");
    }
    expect(now).toBe(RIGHT);
  });
});
