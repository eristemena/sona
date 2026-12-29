import { describe, expect, it } from "vitest";

import { canBeExercise } from "../../packages/domain/src/content/exercise.js";
import { checkExercise, findExerciseAnswers } from "../../packages/domain/src/content/exercise-checks.js";
import { EXERCISE_EXAMPLES } from "../../packages/domain/src/content/exercise-prompts.js";
import {
  changedExercise,
  exerciseCase,
  GOOD_EXERCISES,
  withoutParticles,
  type ExerciseCase,
  type WrittenExercise,
} from "../setup/exercises.js";

const check = ({ answer, ...line }: ExerciseCase) => checkExercise(line, answer);
const failedCheck = (one: ExerciseCase) => {
  const result = check(one);
  return "failedCheck" in result ? result.failedCheck : null;
};
const after = (name: keyof typeof GOOD_EXERCISES, change: (answer: WrittenExercise) => void) =>
  failedCheck(changedExercise(GOOD_EXERCISES[name], change));

describe("which line can be used", () => {
  it.each([
    "우산을 샀어요.",
    "내일 갈 거예요.",
    "저는 학생이 아니에요.",
    "내일 비가 올 것입니다.",
    "네, 지금 가요!",
    "하나 둘 셋 넷 다섯 여섯 일곱 가요.",
    "“지금 가요.”",
    "3.5 점을 받았어요.",
  ])("yes: %s", (korean) => {
    expect(canBeExercise(korean)).toBe(true);
  });

  it.each([
    ["one word", "샀어요."],
    ["nine words", "하나 둘 셋 넷 다섯 여섯 일곱 여덟 가요."],
    ["a Latin letter", "TV를 봤어요."],
    ["two sentences", "비가 와요. 우산이 있어요."],
    ["two sentences with other signs", "정말요? 저도 가요."],
    ["a noun with 이에요", "저는 학생이에요."],
    ["a noun with 예요", "이거 사과예요."],
    ["a noun with 입니다", "저는 의사입니다."],
    ["a noun with 이야", "내 동생이야."],
    ["no Korean", "1 2 3"],
  ])("no: %s", (_name, korean) => {
    expect(canBeExercise(korean)).toBe(false);
  });
});

describe("a good answer", () => {
  it.each(Object.entries(GOOD_EXERCISES))("passes: %s", (_name, one) => {
    expect(failedCheck(one)).toBeNull();
  });

  it.each([...EXERCISE_EXAMPLES.id, ...EXERCISE_EXAMPLES.en])("passes when it is an example in the task: $korean", ({ answer, ...line }) => {
    expect(checkExercise(line, answer)).toHaveProperty("exercise");
    expect(canBeExercise(line.korean)).toBe(true);
  });

  it("becomes data without any rule left", () => {
    expect(check(GOOD_EXERCISES.umbrella)).toEqual({
      exercise: {
        words: [
          { text: "어제", particles: [] },
          { text: "역", particles: [{ text: "에서", does: "menandai bagian ini", without: null }] },
          { text: "우산", particles: [{ text: "을", does: "menandai bagian ini", without: null }] },
        ],
        basicForm: "사다",
        right: { form: "샀어요", kind: "past", means: "sudah membeli" },
        others: [
          { form: "살 거예요", kind: "future", means: "akan membeli" },
          { form: "사고 싶어요", kind: "want", means: "ingin membeli" },
        ],
        extra: { text: "에", does: "menandai tujuan" },
        alsoRight: [
          [
            { kind: "word", text: "역" },
            { kind: "particle", text: "에서" },
            { kind: "word", text: "어제" },
            { kind: "word", text: "우산" },
            { kind: "particle", text: "을" },
          ],
          [
            { kind: "word", text: "어제" },
            { kind: "word", text: "역" },
            { kind: "particle", text: "에서" },
            { kind: "word", text: "우산" },
          ],
        ],
      },
    });
  });

  it("can say that the line does not fit, and then all else is empty", () => {
    const answer = { ...GOOD_EXERCISES.umbrella.answer, fits: false, words: [], others: [] };
    expect(check({ ...GOOD_EXERCISES.umbrella, answer })).toEqual({ fits: false });
  });
});

describe("check 0: the form of the answer", () => {
  it.each([null, "text", [], {}, { fits: "yes" }, { fits: true }, { fits: true, words: "어제" }])("%j", (answer) => {
    const { korean, language, meaning } = GOOD_EXERCISES.umbrella;
    expect(checkExercise({ korean, language, meaning }, answer)).toEqual({ failedCheck: 0 });
  });

  it("a kind that is not in the list", () => {
    expect(after("umbrella", (answer) => (answer.others[0]!.kind = "other"))).toBe(0);
    expect(after("umbrella", (answer) => (answer.verb.kind = "request"))).toBe(0);
  });
});

describe("check 1: the pieces are the line", () => {
  it.each<[string, (answer: WrittenExercise) => void]>([
    ["a word is lost", ({ words }) => words.shift()],
    ["a letter is changed", ({ words }) => (words[2]!.word = "우신을")],
    ["a word is added", ({ words }) => words.push({ word: "빨리", particles: [] })],
    ["a word is empty", ({ words }) => (words[0] = { word: "어제", particles: [{ text: "어제", does: "x" }] })],
    ["a particle is empty", ({ words }) => words[0]!.particles.push({ text: " ", does: "x" })],
    ["two words are one", ({ words }) => words.splice(0, 2, { word: "어제 역에서", particles: [{ text: "에서", does: "x" }] })],
    ["the order is another one", ({ words }) => words.reverse()],
    ["the form is not the one of the line", ({ verb }) => (verb.form = "샀어")],
  ])("%s", (_name, change) => {
    expect(after("umbrella", change)).toBe(1);
  });

  it("takes the word without its particle too: the line says which one Claude wrote", () => {
    const one = changedExercise(GOOD_EXERCISES.umbrella, ({ words }) => (words[1]!.word = "역"));
    expect(check(one)).toEqual(check(GOOD_EXERCISES.umbrella));
  });

  it("a particle that the word does not end with is a mistake", () => {
    expect(after("umbrella", ({ words }) => (words[1]!.particles[0]!.text = "에"))).toBe(1);
  });

  it("does not take a verb in the middle of the line", () => {
    const one = exerciseCase("우산을 샀어요 어제.", "Saya membeli payung kemarin.", {
      ...{ words: "우산|을 어제", verb: ["사다", "샀어요", "past", "membeli"], extra: ["에", "tujuan"] },
      others: [["살 거예요", "future", "akan membeli"], ["사고 싶어요", "want", "ingin membeli"]],
    });
    expect(failedCheck(one)).toBe(1);
  });
});

describe("check 2: a particle fits the sound before it", () => {
  it("가을 is not 가 and 을", () => {
    const autumn = exerciseCase("가을 좋아해요.", "Saya suka musim gugur.", {
      ...{ words: "가|을", verb: ["좋아하다", "좋아해요", "now", "suka"], extra: ["에서", "tempat"] },
      others: [["좋아하지 않아요", "not", "tidak suka"], ["좋아해야 해요", "must", "harus suka"]],
    });
    expect(failedCheck(autumn)).toBe(2);
    expect(failedCheck(changedExercise(autumn, ({ words }) => (words[0] = { word: "가을", particles: [] })))).toBeNull();
  });
});

describe("check 3: 1 to 9 pieces", () => {
  const long = (words: string) =>
    exerciseCase(`${words.replaceAll("|", "")} 샀어요.`, "Kemarin.", {
      ...{ words, verb: ["사다", "샀어요", "past", "membeli"], extra: ["하고", "bersama siapa"] },
      others: [["살 거예요", "future", "akan membeli"], ["사고 싶어요", "want", "ingin membeli"]],
    });

  it("counts words and particles, without the extra one", () => {
    expect(failedCheck(long("역|에서|는 집|에 책|을 옷|도"))).toBeNull();
    expect(failedCheck(long("역|에서|는 집|에 책|을 옷|도 또"))).toBe(3);
  });

  it("a line that is only a verb has none", () => {
    const only = exerciseCase("사고 싶어요.", "Saya ingin membeli.", {
      ...{ words: "x", verb: ["사다", "사고 싶어요", "want", "ingin membeli"], extra: ["에", "tujuan"] },
      others: [["샀어요", "past", "sudah membeli"], ["사지 않아요", "not", "tidak membeli"]],
    });
    expect(failedCheck(changedExercise(only, (answer) => (answer.words = [])))).toBe(3);
  });
});

describe("check 4: the three forms", () => {
  it.each<[string, (answer: WrittenExercise) => void]>([
    ["two are the same", ({ others }) => (others[1] = { ...others[0]! })],
    ["two are the same without the spaces", ({ others }) => (others[1] = { ...others[0]!, form: "살거예요" })],
    ["one is the right one", ({ others, verb }) => (others[1] = { form: verb.form, kind: "past", means: "x" })],
    ["there is only one other", ({ others }) => others.pop()],
    ["there are three others", ({ others }) => others.push({ form: "사지 않아요", kind: "not", means: "tidak membeli" })],
    ["one has another politeness", ({ others }) => (others[0]!.form = "살 거야")],
    ["one is of another verb", ({ others }) => (others[1]!.form = "보고 싶어요")],
    ["one has a wrong name", ({ others }) => (others[1]!.kind = "must")],
    ["the right one has a wrong name", ({ verb }) => (verb.kind = "now")],
    ["the basic form is of another verb", ({ verb }) => (verb.basicForm = "보다")],
  ])("%s", (_name, change) => {
    expect(after("umbrella", change)).toBe(4);
  });
});

describe("check 5: the meaning tells the forms apart", () => {
  it("no word for the time, and another time", () => {
    expect(after("noTime", ({ others }) => (others[0] = { form: "사요", kind: "now", means: "membeli" }))).toBe(5);
    expect(after("noTime", ({ others }) => (others[1] = { form: "살 거예요", kind: "future", means: "akan membeli" }))).toBe(5);
  });

  it("안 with a second not", () => {
    expect(after("coffee", ({ others }) => (others[0] = { form: "마시지 않아요", kind: "not", means: "tidak minum" }))).toBe(5);
  });
});

describe("check 6: the extra particle", () => {
  const withExtra = (name: keyof typeof GOOD_EXERCISES, text: string) => after(name, ({ extra }) => (extra.text = text));

  it.each(["은", "는", "도", "만", "까지", "의", "이에요", ""])("%s is never one", (text) => {
    expect(withExtra("umbrella", text)).toBe(6);
  });

  it("is not in the line", () => {
    expect(withExtra("umbrella", "에서")).toBe(6);
    expect(withExtra("umbrella", "을")).toBe(6);
  });

  it("fits the sound of one word at least", () => {
    const door = exerciseCase("동생하고 창문에서 웃었어요.", "Kemarin saya tertawa dengan adik di jendela.", {
      ...{ words: "동생|하고 창문|에서", verb: ["웃다", "웃었어요", "past", "tertawa"], extra: ["을", "yang dikenai"] },
      others: [["웃을 거예요", "future", "akan tertawa"], ["웃고 싶어요", "want", "ingin tertawa"]],
    });
    expect(failedCheck(door)).toBeNull();
    expect(failedCheck(changedExercise(door, ({ extra }) => (extra.text = "를")))).toBe(6);
  });

  /** The particle of the line, and an extra one that is right there too. */
  it.each([
    ["은", "이"], ["는", "가"], ["이", "가"], ["께서", "가"],
    ["은", "을"], ["는", "를"], ["을", "를"], ["를", "을"],
    ["만", "을"], ["만", "이"],
    ["와", "하고"], ["과", "와"], ["하고", "과"], ["랑", "와"], ["이랑", "과"],
    ["에게", "한테"], ["한테", "에게"], ["께", "한테"], ["에게서", "한테"], ["한테서", "에게"],
    ["에", "로"], ["로", "에"], ["으로", "에"], ["에", "으로"],
  ])("%s and %s are too near", (inLine, extra) => {
    // A word before the particle with a sound that fits, and one of each sound, so only "too near" can fail.
    const word = ["은", "이", "을", "과", "이랑", "으로"].includes(inLine) ? "형" : "누나";
    const one = exerciseCase(`책 나무 ${word}${inLine} 샀어요.`, "Kemarin.", {
      ...{ words: `책 나무 ${word}|${inLine}`, verb: ["사다", "샀어요", "past", "membeli"], extra: [extra, "tujuan"] },
      others: [["살 거예요", "future", "akan membeli"], ["사고 싶어요", "want", "ingin membeli"]],
    });
    expect(failedCheck(one)).toBe(6);
  });

  it("커피는 안 마셔요 never has 를, and 빵만 먹었어요 never has 을", () => {
    expect(withExtra("coffee", "를")).toBe(6);
    expect(withExtra("onlyBread", "을")).toBe(6);
  });

  it("커피를 마시고 싶어요 never has 가, because 커피가 마시고 싶어요 is right too", () => {
    const one = exerciseCase("커피를 마시고 싶어요.", "Saya ingin minum kopi.", {
      ...{ words: "커피|를", verb: ["마시다", "마시고 싶어요", "want", "ingin minum"], extra: ["에", "tujuan"] },
      others: [["마셨어요", "past", "sudah minum"], ["마시지 않아요", "not", "tidak minum"]],
    });
    expect(failedCheck(one)).toBeNull();
    expect(failedCheck(changedExercise(one, ({ extra }) => (extra.text = "가")))).toBe(6);
  });

  /** The word before the verb, the verb, and an extra particle that is right with this verb too. */
  it.each([
    ["서울|에", "살다", "살아요", "에서"], ["서울|에서", "살다", "살아요", "에"],
    ["호텔|에", "머무르다", "머물러요", "에서"],
    ["학교|에", "가다", "가요", "를"], ["학교|를", "가다", "가요", "에"], ["학교|로", "가다", "가요", "를"],
    ["학교|에", "가다", "가요", "로"], ["학교|로", "가다", "가요", "에"], ["학교|를", "가다", "가요", "로"],
    ["학교|에", "오다", "와요", "를"], ["학교|에", "다니다", "다녀요", "를"], ["나무|에", "올라가다", "올라가요", "를"],
    ["학교|에서", "나가다", "나가요", "를"], ["학교|를", "떠나다", "떠나요", "에서"],
    ["버스|를", "타다", "타요", "에"], ["버스|에", "타다", "타요", "를"],
    ["학교|에서", "내리다", "내려요", "에"], ["학교|에", "내리다", "내려요", "에서"],
    ["친구|를", "만나다", "만나요", "하고"], ["친구|와", "만나다", "만나요", "를"],
  ])("%s %s: %s never has %s", (word, basicForm, form, extra) => {
    const stem = basicForm.slice(0, -1);
    const one = (extra: string) =>
      exerciseCase(`${word.replace("|", "")} ${form}.`, "Begitu.", {
        ...{ words: word, verb: [basicForm, form, "now", "begitu"], extra: [extra, "tujuan"] },
        others: [[`${stem}고 싶어요`, "want", "ingin begitu"], [`${stem}지 않아요`, "not", "tidak begitu"]],
      });
    expect(failedCheck(one(extra))).toBe(6);
    expect(failedCheck(one("에게"))).toBeNull();
  });

  it("을 is never right with an adjective, so it is fine beside 은", () => {
    const bag = (basicForm: string, form: string, past: string, isAdjective: boolean) =>
      failedCheck(
        exerciseCase(`이 가방은 ${form}.`, "This bag is small.", {
          ...{ words: "이 가방|은", verb: [basicForm, form, "now", "is small"], isAdjective, extra: ["을", "what it is done to"] },
          others: [[`${basicForm.slice(0, -1)}지 않아요`, "not", "is not small"], [past, "past", "was small"]],
        }, "en"),
      );
    expect(bag("작다", "작아요", "작았어요", true)).toBeNull();
    expect(bag("작다", "작아요", "작았어요", false)).toBe(6);
    // 좋아하다 takes 을, also when Claude calls it an adjective.
    expect(bag("좋아하다", "좋아해요", "좋아했어요", true)).toBe(6);
  });

  it("the same pair is fine with a verb that has only one way", () => {
    expect(withExtra("umbrella", "에")).toBeNull();
    const friend = exerciseCase("친구가 와요.", "Teman saya datang.", {
      ...{ words: "친구|가", verb: ["오다", "와요", "now", "datang"], extra: ["를", "yang dikenai"] },
      others: [["와야 해요", "must", "harus datang"], ["오지 않아요", "not", "tidak datang"]],
    });
    expect(failedCheck(friend)).toBeNull();
  });

  it("the one for a place is fine beside the one for a goal: that is the exercise", () => {
    expect(withExtra("umbrella", "에")).toBeNull();
  });
});

describe("check 7: the lines that are right too", () => {
  const withAlso = (...lines: string[]) => {
    const one = changedExercise(GOOD_EXERCISES.umbrella, (answer) => (answer.alsoRight = lines));
    const result = check(one);
    return "exercise" in result
      ? result.exercise.alsoRight.map((pieces) => pieces.map(({ text }) => text).join(" "))
      : result;
  };

  it("one with the extra particle leaves the line out, also when it cannot be built", () => {
    expect(withAlso("어제 역에 우산을 샀어요.")).toEqual({ failedCheck: 7 });
    expect(withAlso("지난주 역에 우산을 샀어요.")).toEqual({ failedCheck: 7 });
  });

  it("one with another form of the page leaves the line out", () => {
    expect(withAlso("어제 역에서 우산을 살 거예요.")).toEqual({ failedCheck: 7 });
  });

  it("one that cannot be built is only taken out", () => {
    expect(
      withAlso("어제 역에서 우산은 샀어요.", "어제 우산을 구입했어요.", "어제 어제 우산을 샀어요.", "", "우산을 어제 역에서 샀어요!"),
    ).toEqual(["우산 을 어제 역 에서"]);
  });

  it("the line of the lesson and a double one are taken out, and 6 stay", () => {
    expect(withAlso("어제 역에서 우산을 샀어요.", "역에서 우산을 샀어요.", "역에서 우산을 샀어요")).toEqual(["역 에서 우산 을"]);
    const seven = ["역에서 우산을", "어제 우산을", "우산을", "우산", "역에서 우산", "어제 우산", "우산을 역에서"];
    expect(withAlso(...seven.map((words) => `${words} 샀어요.`))).toHaveLength(6);
  });
});

describe("check 8: the short texts", () => {
  it.each<[string, (answer: WrittenExercise) => void]>([
    ["is missing", ({ verb }) => (verb.means = " ")],
    ["is too long", ({ others }) => (others[0]!.means = "a".repeat(41))],
    ["is English", ({ extra }) => (extra.does = "where it is, or what it is for")],
    ["has only Korean", ({ words }) => (words[1]!.particles[0]!.does = "장소")],
  ])("%s", (_name, change) => {
    expect(after("umbrella", change)).toBe(8);
  });

  it("all are English, but each one is too short to see it", () => {
    expect(
      after("umbrella", (answer) => {
        [answer.verb.means, answer.others[0]!.means, answer.others[1]!.means] = ["bought it", "will buy", "to buy"];
        answer.extra.does = "for goals";
        answer.words.forEach(({ particles }) => particles.forEach((one) => (one.does = "marks")));
      }),
    ).toBe(8);
  });
});

describe("what a line says without one of its particles", () => {
  const SCHOOL = "Kemarin saya bertemu teman sekolah.";
  const good = withoutParticles(GOOD_EXERCISES.school, ["changes", SCHOOL], "same");
  const read = (one: ExerciseCase) => {
    const result = check(one);
    if (!("exercise" in result)) throw new Error(JSON.stringify(result));
    const { alsoRight, words } = result.exercise;
    return {
      without: words.flatMap(({ particles }) => particles.map(({ without }) => without)),
      alsoRight: alsoRight.map((pieces) => pieces.map(({ text }) => text).join(" ")),
    };
  };
  const SAME = { kind: "same" };
  const UNCLEAR = { kind: "unclear" };
  const CHANGES = { kind: "changes", newMeaning: SCHOOL };

  it("is there for each particle", () => {
    expect(read(good).without).toEqual([CHANGES, SAME]);
    expect(read(withoutParticles(GOOD_EXERCISES.school, "needed", "unclear")).without).toEqual([{ kind: "needed" }, UNCLEAR]);
  });

  it("is not known in an answer from before, and the line stays usable", () => {
    expect(read(GOOD_EXERCISES.school).without).toEqual([null, null]);
  });

  it("all else of the exercise is the same as without this part", () => {
    const strip = (one: ExerciseCase) =>
      JSON.parse(JSON.stringify(check(one), (key, value) => (key === "without" ? undefined : value)));
    expect(strip(good)).toEqual(strip(GOOD_EXERCISES.school));
  });

  it.each<[string, string, unknown]>([
    ["a kind that is not in the list", "perhaps", ""],
    ["no text", "changes", " "],
    ["a text that is no text", "changes", 3],
    ["the wrong language", "changes", "Yesterday I met a friend from the school."],
    ["Korean in the text", "changes", "Kemarin saya bertemu 학교 친구."],
    ["a text of 91 letters", "changes", "a".repeat(91)],
    ["the meaning of the line", "changes", "kemarin saya bertemu teman di sekolah"],
  ])("one mistake makes only this particle unclear: %s", (_name, kind, newMeaning) => {
    const one = changedExercise(good, ({ words }) => Object.assign(words[1]!.particles[0]!, { without: kind, newMeaning }));
    expect(read(one).without).toEqual([UNCLEAR, SAME]);
  });

  it("a text of 90 letters is fine, and one beside another kind does not count", () => {
    expect(read(withoutParticles(GOOD_EXERCISES.school, ["changes", "a".repeat(90)], ["same", SCHOOL])).without).toEqual([
      { kind: "changes", newMeaning: "a".repeat(90) },
      SAME,
    ]);
  });

  const withAlso = (one: ExerciseCase, ...lines: string[]) => read(changedExercise(one, (answer) => (answer.alsoRight = lines)));

  it.each(["changes", "needed"])("believes neither when the line without it is right too, but the kind is %s", (kind) => {
    const one = withoutParticles(GOOD_EXERCISES.school, [kind, SCHOOL], "same");
    expect(withAlso(one, "어제 학교 친구를 만났어요.", "학교에서 어제 친구를 만났어요.")).toEqual({
      without: [UNCLEAR, SAME],
      alsoRight: ["학교 에서 어제 친구 를"],
    });
  });

  it("another line that leaves out such a particle is only taken out", () => {
    expect(withAlso(good, "친구를 어제 학교 만났어요.", "어제 학교 친구 만났어요.")).toEqual({ without: [CHANGES, SAME], alsoRight: [] });
  });

  it("a line without the whole word, or without another particle, stays", () => {
    expect(withAlso(good, "어제 친구를 만났어요.", "친구 학교에서 어제 만났어요.")).toEqual({
      without: [CHANGES, SAME],
      alsoRight: ["어제 친구 를", "친구 학교 에서 어제"],
    });
  });

  it("lines without a particle stay when the kind is same, unclear or not known", () => {
    for (const one of [GOOD_EXERCISES.school, withoutParticles(GOOD_EXERCISES.school, "same", "same"), withoutParticles(GOOD_EXERCISES.school, "unclear", "same")]) {
      expect(withAlso(one, "어제 학교 친구를 만났어요.").alsoRight).toEqual(["어제 학교 친구 를"]);
    }
  });
});

describe("which answer belongs to which line", () => {
  const lines = ["어제 역에서 우산을 샀어요.", "“모자를 샀어요.”", "커피는 안 마셔요."];
  const answer = (number: unknown, firstWord: unknown) => ({ number, firstWord, fits: false });

  it("finds each one, in the order of the lines", () => {
    const all = [answer(3, "커피는"), answer(1, "어제"), answer(2, "모자를")];
    expect(findExerciseAnswers(lines, { lines: all })).toEqual([all[1], all[2], all[0]]);
  });

  it("a missing one, a double one and one that moved are none", () => {
    expect(
      findExerciseAnswers(lines, { lines: [answer(1, "어제"), answer(1, "어제"), answer(2, "커피는")] }),
    ).toEqual([null, null, null]);
    expect(findExerciseAnswers(lines, { lines: "no" })).toEqual([null, null, null]);
    expect(findExerciseAnswers(lines, { lines: [null, 3] })).toEqual([null, null, null]);
  });
});
