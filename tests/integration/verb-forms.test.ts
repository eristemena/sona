import { describe, expect, it } from "vitest";

import { canBeStem, guessVerbs, isFormOf } from "../../packages/domain/src/content/verb-forms.js";

/** Common words of every beginner book. "basic form: forms" */
const COMMON = `
먹다: 먹었어요 먹을까요 먹으면 먹습니다
가다: 가요 갔어요 갈게요
마시다: 마셔요 마시고 마셨어요
춥다: 추워요 추우면
덥다: 더운
돕다: 도와주세요
듣다: 들어요 들으면
들다: 들고 드세요
모르다: 몰라요 모르는
부르다: 불러요
하다: 해요 했어요 하세요 할게요
사다: 사세요
살다: 사는 살아요 삽니다
만들다: 만들어요 만드는
보다: 봐요 봤어요 볼까요
주다: 줘요 주세요
쓰다: 써요 썼어요
크다: 커요
예쁘다: 예뻐요
바쁘다: 바빠요
아프다: 아파요
좋다: 좋아요 좋은
좋아하다: 좋아해요
그렇다: 그래요 그런
빨갛다: 빨개요
짓다: 지었어요
낫다: 나아요
웃다: 웃어요
앉다: 앉아요
읽다: 읽어요
없다: 없어요
있다: 있어요 있었어요 있으면
서다: 서요
켜다: 켜요
보내다: 보내요
기다리다: 기다려요 기다리고
배우다: 배워요 배우는
가르치다: 가르쳐요
되다: 돼요 됐어요 되면
걷다: 걸어요
걸리다: 걸려요
묻다: 물어봐요
열다: 열어요 열고
놀다: 놀아요 노는
알다: 알아요 아세요 압니다
오다: 와요 왔어요 올까요
울다: 울어요 울고 웁니다
쉬다: 쉬어요
쉽다: 쉬워요
맵다: 매워요 매운
어렵다: 어려워요 어려운
가볍다: 가벼워요
무겁다: 무거운
모으다: 모아요
잠그다: 잠가요
따르다: 따라요
고르다: 골라요
빠르다: 빨라요
자다: 자요 잤어요 자고
일어나다: 일어나요 일어났어요
공부하다: 공부해요 공부하고
피곤하다: 피곤해요
찍다: 찍어요
입다: 입어요 입고
잡다: 잡아요
받다: 받았어요 받고
닫다: 닫아요
넣다: 넣었어요
놓다: 놓고
끝나다: 끝나요
시작하다: 시작해요
지내다: 지내요
내리다: 내려요
타다: 타요 탔어요
만나다: 만나요 만나서
건너다: 건너요
뛰다: 뛰어요
외우다: 외워요
키우다: 키워요
싶다: 싶어요
싫다: 싫어요
많다: 많아요 많은
괜찮다: 괜찮아요
않다: 않아요
잃어버리다: 잃어버렸어요
젖다: 젖은
접다: 접어요
`;
const pairs = COMMON.trim()
  .split("\n")
  .flatMap((row) => {
    const [basicForm, forms] = row.split(": ") as [string, string];
    return forms.split(" ").map((form) => [form, basicForm] as const);
  });

/** The rule gives its first part, 잃다. */
const KNOWN_MISSES = ["잃어버렸어요"];

describe("the forms of a verb", () => {
  it("has enough words to hold the rule", () => {
    expect(pairs.length).toBeGreaterThanOrEqual(130);
  });

  it.each(pairs)("%s is a form of %s", (form, basicForm) => {
    expect(isFormOf(basicForm, form)).toBe(true);
  });

  it("finds the basic form of each of them, except the known ones", () => {
    const missed = pairs.filter(([form, basicForm]) => !guessVerbs(form).includes(basicForm)).map(([form]) => form);
    expect(missed).toEqual(KNOWN_MISSES);
  });

  it("gives one name for at least 9 of 10", () => {
    const unsure = pairs.filter(([form]) => guessVerbs(form).length !== 1);
    expect(unsure.length).toBeLessThanOrEqual(pairs.length / 10);
  });

  it.each([
    ["들어요", ["듣다", "들다"]],
    ["걸어요", ["걷다", "걸다"]],
    ["사는", ["사다", "살다"]],
  ])("%s can be two verbs", (form, verbs) => {
    expect(guessVerbs(form).sort()).toEqual(verbs.sort());
  });

  it.each([
    ["먹다", "먹어봤어요"],
    ["먹다", "먹고있어요"],
    ["먹다", "먹지않아요"],
    ["먹다", "먹어야해요"],
    ["먹다", "먹어주세요"],
    ["먹다", "먹겠습니다"],
    ["살다", "사세요"],
    ["기다리다", "기다리셨어요"],
    ["공부하다", "공부했지만"],
    ["푸르다", "푸르러요"],
    ["묻다", "묻어요"],
  ])("%s has %s", (basicForm, form) => {
    expect(isFormOf(basicForm, form)).toBe(true);
  });

  it.each([
    ["먹다", "먹이"],
    ["먹다", "먹"],
    ["가다", "가방"],
    ["가다", "갈아요"],
    ["열다", "열니"],
    ["공부하다", "공부를"],
    ["물", "물고"],
    ["eat다", "eat고"],
    ["먹다", "eat"],
  ])("%s has no %s", (basicForm, form) => {
    expect(isFormOf(basicForm, form)).toBe(false);
  });

  it.each(["먹어", "들으", "마셔", "먹었", "추우", "먹겠"])("%s다 is no verb", (stem) => {
    expect(canBeStem(stem)).toBe(false);
  });
});
