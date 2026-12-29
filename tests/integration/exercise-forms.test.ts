import { describe, expect, it } from "vitest";

import {
  canTellApart,
  isBuiltAs,
  politenessOf,
  type FormKind,
  type OtherKind,
} from "../../packages/domain/src/content/exercise-forms.js";

const KINDS = ["now", "past", "future", "want", "not", "can", "must"] as const satisfies readonly OtherKind[];

/** now, past, future, want, not, can, must. The first ones are regular. */
const VERBS = `
사다: 사요 샀어요 살거예요 사고싶어요 사지않아요 살수있어요 사야해요
가다: 가요 갔어요 갈거예요 가고싶어요 가지않아요 갈수있어요 가야해요
오다: 와요 왔어요 올거예요 오고싶어요 오지않아요 올수있어요 와야해요
보다: 봐요 봤어요 볼거예요 보고싶어요 보지않아요 볼수있어요 봐야해요
먹다: 먹어요 먹었어요 먹을거예요 먹고싶어요 먹지않아요 먹을수있어요 먹어야해요
읽다: 읽어요 읽었어요 읽을거예요 읽고싶어요 읽지않아요 읽을수있어요 읽어야해요
앉다: 앉아요 앉았어요 앉을거예요 앉고싶어요 앉지않아요 앉을수있어요 앉아야해요
마시다: 마셔요 마셨어요 마실거예요 마시고싶어요 마시지않아요 마실수있어요 마셔야해요
배우다: 배워요 배웠어요 배울거예요 배우고싶어요 배우지않아요 배울수있어요 배워야해요
쉬다: 쉬어요 쉬었어요 쉴거예요 쉬고싶어요 쉬지않아요 쉴수있어요 쉬어야해요
기다리다: 기다려요 기다렸어요 기다릴거예요 기다리고싶어요 기다리지않아요 기다릴수있어요 기다려야해요
하다: 해요 했어요 할거예요 하고싶어요 하지않아요 할수있어요 해야해요
공부하다: 공부해요 공부했어요 공부할거예요 공부하고싶어요 공부하지않아요 공부할수있어요 공부해야해요
되다: 돼요 됐어요 될거예요 되고싶어요 되지않아요 될수있어요 돼야해요
보내다: 보내요 보냈어요 보낼거예요 보내고싶어요 보내지않아요 보낼수있어요 보내야해요
쓰다: 써요 썼어요 쓸거예요 쓰고싶어요 쓰지않아요 쓸수있어요 써야해요
모으다: 모아요 모았어요 모을거예요 모으고싶어요 모으지않아요 모을수있어요 모아야해요
살다: 살아요 살았어요 살거예요 살고싶어요 살지않아요 살수있어요 살아야해요
만들다: 만들어요 만들었어요 만들거예요 만들고싶어요 만들지않아요 만들수있어요 만들어야해요
듣다: 들어요 들었어요 들을거예요 듣고싶어요 듣지않아요 들을수있어요 들어야해요
걷다: 걸어요 걸었어요 걸을거예요 걷고싶어요 걷지않아요 걸을수있어요 걸어야해요
닫다: 닫아요 닫았어요 닫을거예요 닫고싶어요 닫지않아요 닫을수있어요 닫아야해요
돕다: 도와요 도왔어요 도울거예요 돕고싶어요 돕지않아요 도울수있어요 도와야해요
눕다: 누워요 누웠어요 누울거예요 눕고싶어요 눕지않아요 누울수있어요 누워야해요
입다: 입어요 입었어요 입을거예요 입고싶어요 입지않아요 입을수있어요 입어야해요
짓다: 지어요 지었어요 지을거예요 짓고싶어요 짓지않아요 지을수있어요 지어야해요
씻다: 씻어요 씻었어요 씻을거예요 씻고싶어요 씻지않아요 씻을수있어요 씻어야해요
부르다: 불러요 불렀어요 부를거예요 부르고싶어요 부르지않아요 부를수있어요 불러야해요
고르다: 골라요 골랐어요 고를거예요 고르고싶어요 고르지않아요 고를수있어요 골라야해요
있다: 있어요 있었어요 있을거예요 있고싶어요 있지않아요 있을수있어요 있어야해요
`;

/** now, past, future, not, must. Nobody wants or can "cold". */
const ADJECTIVES = `
춥다: 추워요 추웠어요 추울거예요 춥지않아요 추워야해요
좋다: 좋아요 좋았어요 좋을거예요 좋지않아요 좋아야해요
크다: 커요 컸어요 클거예요 크지않아요 커야해요
비싸다: 비싸요 비쌌어요 비쌀거예요 비싸지않아요 비싸야해요
바쁘다: 바빠요 바빴어요 바쁠거예요 바쁘지않아요 바빠야해요
멀다: 멀어요 멀었어요 멀거예요 멀지않아요 멀어야해요
그렇다: 그래요 그랬어요 그럴거예요 그렇지않아요 그래야해요
빨갛다: 빨개요 빨갰어요 빨갈거예요 빨갛지않아요 빨개야해요
다르다: 달라요 달랐어요 다를거예요 다르지않아요 달라야해요
없다: 없어요 없었어요 없을거예요 없지않아요 없어야해요
맛있다: 맛있어요 맛있었어요 맛있을거예요 맛있지않아요 맛있어야해요
피곤하다: 피곤해요 피곤했어요 피곤할거예요 피곤하지않아요 피곤해야해요
`;

const read = (table: string, kinds: readonly OtherKind[]) =>
  table
    .trim()
    .split("\n")
    .flatMap((row) => {
      const [basic = "", forms = ""] = row.split(": ");
      return forms.split(" ").map((form, index) => ({ basic, form, kind: kinds[index]! }));
    });

const FORMS = [
  ...read(VERBS, KINDS),
  ...read(ADJECTIVES, ["now", "past", "future", "not", "must"]),
];

describe("how a form is built", () => {
  it("knows the forms of 42 verbs and adjectives", () => {
    expect(new Set(FORMS.map(({ basic }) => basic)).size).toBe(42);
    expect(FORMS.filter(({ basic, form, kind }) => !isBuiltAs(kind, basic, form))).toEqual([]);
  });

  it("does not take a form for another kind", () => {
    const wrong = FORMS.flatMap(({ basic, form, kind }) =>
      KINDS.filter((other) => other !== kind && isBuiltAs(other, basic, form)).map((other) => `${form} as ${other}`),
    );
    expect(wrong).toEqual([]);
  });

  it("does not take the form of a verb that starts with another letter", () => {
    const wrong = FORMS.filter(({ form, kind }) => isBuiltAs(kind, "뛰다", form));
    expect(wrong).toEqual([]);
    expect(isBuiltAs("past", "마시다", "먹었어요")).toBe(false);
    expect(isBuiltAs("past", "가다", "가르쳤어요")).toBe(false);
  });

  it("does not care about the spaces", () => {
    expect(isBuiltAs("future", "사다", "살 거예요")).toBe(true);
    expect(isBuiltAs("can", "먹다", "먹을 수 있어요")).toBe(true);
    expect(isBuiltAs("must", "가다", "가야 돼요")).toBe(true);
  });

  it.each<[FormKind, string, string]>([
    ["now", "사다", "삽니다"],
    ["now", "먹다", "먹습니다"],
    ["now", "살다", "삽니다"],
    ["now", "먹다", "먹습니까"],
    ["past", "사다", "샀습니다"],
    ["future", "사다", "살 겁니다"],
    ["future", "먹다", "먹을 것입니다"],
    ["want", "사다", "사고 싶습니다"],
    ["not", "사다", "사지 않습니다"],
    ["can", "사다", "살 수 있습니다"],
    ["must", "사다", "사야 합니다"],
    ["now", "먹다", "먹어"],
    ["past", "먹다", "먹었어"],
    ["future", "먹다", "먹을 거야"],
    ["want", "먹다", "먹고 싶어"],
    ["not", "먹다", "먹지 않아"],
    ["can", "먹다", "먹을 수 있어"],
    ["must", "먹다", "먹어야 돼"],
  ])("knows the formal and the casual one: %s, %s, %s", (kind, basic, form) => {
    expect(isBuiltAs(kind, basic, form)).toBe(true);
  });

  it.each(["사세요", "살래요", "살게요", "살까요", "사네요", "사죠", "사고 있어요", "사 봤어요", "사고 싶었어요", "사겠어요"])(
    "%s has no name of its own, so it is another kind",
    (form) => {
      expect(KINDS.filter((kind) => isBuiltAs(kind, "사다", form))).toEqual([]);
      expect(isBuiltAs("other", "사다", form)).toBe(true);
      expect(isBuiltAs("other", "마시다", form)).toBe(false);
    },
  );

  it("wants a basic form that ends with 다", () => {
    expect(isBuiltAs("now", "사", "사요")).toBe(false);
    expect(isBuiltAs("now", "다", "다요")).toBe(false);
    expect(isBuiltAs("now", "buy다", "buy요")).toBe(false);
  });

  it("knows how polite a form is", () => {
    expect(["사요", "사죠", "삽니다", "샀습니까", "샀다", "샀어"].map(politenessOf)).toEqual([
      "polite",
      "polite",
      "formal",
      "formal question",
      "plain",
      "casual",
    ]);
  });
});

describe("if the meaning tells two forms apart", () => {
  const apart = (
    meaning: string,
    right: FormKind,
    other: OtherKind,
    more: { korean?: string; form?: string; basicForm?: string; isAdjective?: boolean; language?: "en" | "id" } = {},
  ) =>
    canTellApart({
      meaning,
      language: more.language ?? "id",
      korean: more.korean ?? "우산을 샀어요",
      right: { kind: right, form: more.form ?? "샀어요" },
      other,
      basicForm: more.basicForm ?? "사다",
      isAdjective: more.isAdjective ?? false,
    });

  it("needs a word for the time, for another time", () => {
    expect(apart("Saya membeli payung.", "past", "future")).toBe(false);
    expect(apart("Saya membeli payung.", "past", "now")).toBe(false);
    expect(apart("Kemarin saya membeli payung.", "past", "future")).toBe(true);
    expect(apart("Besok saya akan membeli payung.", "future", "past")).toBe(true);
    expect(apart("Sekarang saya membeli payung.", "now", "past")).toBe(true);
  });

  it("the plan for tomorrow can be said with the form for now, and then the past is another time", () => {
    expect(apart("Besok saya bertemu teman.", "now", "past")).toBe(true);
    expect(apart("Besok saya bertemu teman.", "now", "future")).toBe(false);
  });

  it("each day says nothing about the time", () => {
    expect(apart("Saya pergi ke sekolah setiap hari.", "now", "past")).toBe(false);
    expect(apart("Biasanya saya pergi naik bus.", "now", "past")).toBe(false);
  });

  it("never has now beside the future", () => {
    expect(apart("Besok saya akan membeli payung.", "future", "now")).toBe(false);
    expect(apart("I will buy an umbrella tomorrow.", "future", "now", { language: "en" })).toBe(false);
  });

  it("does not take a kind that the meaning has a word for", () => {
    expect(apart("Saya mau minum kopi.", "want", "future")).toBe(false);
    expect(apart("Saya mau minum kopi.", "future", "want")).toBe(false);
    expect(apart("Saya sudah tidak minum kopi.", "now", "past")).toBe(false);
    expect(apart("Aku belum makan.", "past", "not")).toBe(false);
    expect(apart("Kamu boleh makan.", "now", "can")).toBe(false);
    expect(apart("Saya perlu payung.", "now", "must")).toBe(false);
  });

  it.each<OtherKind>(["want", "not", "can", "must"])("%s is fine when the meaning does not say it", (other) => {
    expect(apart("Saya membeli payung.", "past", other)).toBe(true);
    expect(apart("I bought an umbrella.", "past", other, { language: "en" })).toBe(true);
  });

  it("reads whole words only", () => {
    // bisa in bisakah counts, but not mau in kemauan, akan in makan, or lalu alone, which is also "then".
    expect(apart("Bisakah Anda datang?", "now", "can")).toBe(false);
    expect(apart("Kami makan roti.", "past", "future")).toBe(false);
    expect(apart("Kemauan saya kuat.", "now", "want")).toBe(true);
    expect(apart("Lalu saya pulang.", "past", "future")).toBe(false);
    expect(apart("Minggu lalu saya pulang.", "past", "future")).toBe(true);
    expect(apart("Dua hari yang lalu saya pulang.", "past", "future")).toBe(true);
    expect(apart("Saya menunggu di depan.", "now", "past")).toBe(false);
    expect(apart("Minggu depan saya pulang.", "future", "past")).toBe(true);
  });

  it("an English meaning says the time with its verb, so there Claude is trusted", () => {
    expect(apart("I bought an umbrella.", "past", "future", { language: "en" })).toBe(true);
    expect(apart("I will buy an umbrella.", "now", "future", { language: "en" })).toBe(false);
    expect(apart("I'll buy an umbrella.", "past", "future", { language: "en" })).toBe(false);
    expect(apart("I don't buy umbrellas.", "now", "not", { language: "en" })).toBe(false);
    expect(apart("I can’t buy it.", "now", "can", { language: "en" })).toBe(false);
    expect(apart("I'd like an umbrella.", "now", "want", { language: "en" })).toBe(false);
  });

  it("with another kind of form, the time cannot be told apart", () => {
    const reading = { korean: "책을 읽고 있어요", form: "읽고 있어요" };
    expect(apart("Sekarang saya membaca buku.", "other", "past", reading)).toBe(false);
    expect(apart("Sekarang saya membaca buku.", "other", "want", reading)).toBe(true);
    expect(apart("I am reading a book.", "other", "now", { ...reading, language: "en" })).toBe(false);
  });

  it("with 안 or 못 there is no second not", () => {
    for (const korean of ["우산을 안 샀어요", "우산을 못 샀어요"]) {
      expect(apart("Payungnya nggak jadi.", "past", "can", { korean })).toBe(false);
      expect(apart("Payungnya batal.", "past", "not", { korean })).toBe(false);
      expect(apart("Payungnya batal.", "past", "must", { korean })).toBe(true);
    }
    expect(apart("Payungnya batal.", "other", "not", { korean: "우산을 사지 못했어요", form: "사지 못했어요" })).toBe(false);
    // 안 as a part of a word is no "not".
    expect(apart("Saya membeli kacamata.", "past", "not", { korean: "안경을 샀어요" })).toBe(true);
  });

  it("nobody wants or can an adjective", () => {
    const cold = { korean: "오늘 추워요", form: "추워요", isAdjective: true };
    expect(apart("Dingin.", "now", "want", cold)).toBe(false);
    expect(apart("Dingin.", "now", "can", cold)).toBe(false);
    expect(apart("Dingin.", "now", "not", cold)).toBe(true);
  });

  it("a verb with its own opposite has no other not: 없어요 for 있어요, and 몰라요 for 알아요", () => {
    for (const basicForm of ["있다", "없다", "알다", "모르다"]) {
      expect(apart("Saya di rumah saja.", "past", "not", { basicForm })).toBe(false);
      expect(apart("Saya di rumah saja.", "past", "must", { basicForm })).toBe(true);
    }
    expect(apart("Rotinya enak.", "now", "not", { basicForm: "맛있다", isAdjective: true })).toBe(true);
  });

  it.each<[OtherKind, string]>([
    ["want", "사고 싶었어요"],
    ["not", "사지 않았어요"],
    ["can", "살 수 있었어요"],
    ["can", "살 수 없어요"],
    ["must", "사야 했어요"],
  ])("does not have %s two times: %s", (other, form) => {
    expect(apart("Payung.", "other", other, { korean: `우산을 ${form}`, form })).toBe(false);
  });
});
