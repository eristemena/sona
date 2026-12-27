import { describe, expect, it } from "vitest";

import { hasEnglish, splitLanguages } from "../../packages/domain/src/content/english-parts.js";

/** The parts of a line, with the English ones in [ ]. */
const draw = (text: string) => splitLanguages(text).map((part) => (part.isEnglish ? `[${part.text}]` : part.text)).join("|");

describe("what is English in a line", () => {
  it.each([
    // Words with small letters, names and short sounds.
    ["우리 coffee 마시자", "우리 |[coffee ]|마시자"],
    ["mm, 정말 좋아", "[mm, ]|정말 좋아"],
    ["K-pop 좋아해", "[K-pop ]|좋아해"],
    ["내 친구 Tom", "내 친구 |[Tom]"],
    ["I will wait for you.", "[I will wait for you.]"],
    ["너와 함께 don't worry, my friend", "너와 함께 |[don't worry, my friend]"],
    // One word alone with 1 to 3 capitals is spoken the Korean way.
    ["TV 보면서 OK라고 말했어", "TV 보면서 OK라고 말했어"],
    ["R&B 좋아해", "R&B 좋아해"],
    ["OK!", "OK!"],
    ["OK, see you 내일", "[OK, see you ]|내일"],
    ["정말 OH MY GOD", "정말 |[OH MY GOD]"],
    ["너의 LOVE", "너의 |[LOVE]"],
    // A digit at the start, or only capitals and digits.
    ["5km 걸었어", "5km 걸었어"],
    ["3D 영화와 MP3", "3D 영화와 MP3"],
    // Numbers beside English.
    ["see you at 7 tonight 우리", "[see you at 7 tonight ]|우리"],
    ["사랑해 I love you 3000", "사랑해 |[I love you 3000]"],
    ["7 days left", "[7 days left]"],
    ["party 7시에 시작해", "[party ]|7시에 시작해"],
    ["제7 party", "제7 |[party]"],
    ["2026년 8월", "2026년 8월"],
    // A Korean particle.
    ["저는 coffee를 마셔요", "저는 |[coffee]|를 마셔요"],
    // Signs stay with the word before, an opening quote or bracket goes with the word after.
    ['그는 "good morning"이라고 했어', '그는 |["good morning"]|이라고 했어'],
    ["노래 (my song) 좋아", "노래 |[(my song) ]|좋아"],
    ["my love “안녕” 했어", "[my love ]|“안녕” 했어"],
    ["나 & you < me", "나 & |[you < me]"],
    ["안녕하세요.", "안녕하세요."],
    ["...", "..."],
    ["", ""],
  ])("%s", (text, parts) => {
    expect(draw(text)).toBe(parts);
    expect(splitLanguages(text).map((part) => part.text).join("")).toBe(text);
    expect(hasEnglish(text)).toBe(parts.includes("["));
  });
});
