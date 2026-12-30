import { describe, expect, it } from "vitest";

import { findRefusedWords } from "../../packages/domain/src/content/line-tone.js";

/** All lines here are invented. */
const CASUAL = "Aku nggak ngapain, ngantuk banget.";
const ALL = ["nggak", "banget", "ngapain", "ngantuk", "aku"];

describe("the casual words", () => {
  it.each([
    ["polite", "저는 안 가요."],
    ["polite, with 죠", "오늘 춥죠?"],
    ["formal", "저는 가지 않습니다."],
    ["a formal question", "지금 갑니까?"],
    ["a formal request", "여기 앉으십시오."],
    ["a formal plan", "같이 갑시다."],
    ["two polite sentences", "비가 와요. 그래서 안 나가요."],
    ["polite and formal", "안녕하세요. 저는 의사입니다."],
    ["a sound before it", "네! 저는 안 가요."],
    ["a call before it", "여러분! 지금 뭐 해요?"],
    ["a call after it", "지금 뭐 해요, 여러분?"],
    ["a name after it", "어디 가요, 민수 씨?"],
    ["no full stop, as in a song", "나는 오늘도 기다려요"],
    ["English after it, as in a song", "나는 기다려요 oh baby"],
    ["a long sound at the end", "안녕하세요~"],
    ["a bracket after it", "안 가요 (웃음)"],
    ["dots", "음... 저는 안 가요."],
    ["니까 inside a polite one", "비가 오니까 안 가요."],
    ["a number with a dot", "키가 1.5미터예요."],
  ])("are refused: %s", (_, korean) => {
    expect(findRefusedWords(korean, CASUAL)).toEqual(ALL);
  });

  it.each([
    ["casual", "나 안 가."],
    ["plain", "나는 가지 않는다."],
    ["polite, then casual", "저는 가요. 너는 안 가?"],
    ["casual, then polite", "야, 너 뭐 해? 저는 가요."],
    ["(으)니까 is no formal question", "비가 오니까."],
    ["가니까 is not 갑니까", "지금 가니까"],
    ["마시다 is no formal plan", "커피를 마시다"],
    ["a sentence that is not finished", "나의 작은 방에서"],
    ["only a call", "여러분!"],
    ["only a sound", "와!"],
    ["no Korean", "Oh, what a day!"],
  ])("are fine: %s", (_, korean) => {
    expect(findRefusedWords(korean, CASUAL)).toEqual([]);
  });

  it.each([
    "nggak", "banget", "ngapain", "ngantuk", "aku", "gimana", "gitu", "gini", "gak", "ga", "enggak", "udah", "aja", "pengen", "kalo",
    "emang", "kayak", "makasih", "ngomong", "deh", "dong",
  ])("each of them is refused in a polite line, and fine in a casual one: %s", (word) => {
    const indonesian = `Wah, ${word}?`;
    expect(findRefusedWords("이 노래 어때요?", indonesian)).toEqual([word]);
    expect(findRefusedWords("이 노래 어때?", indonesian)).toEqual([]);
  });

  it("a question with 어때요 or 어떻게", () => {
    expect(findRefusedWords("맛이 어때요? 조금 매워요?", "Gimana rasanya? Agak pedas?")).toEqual(["gimana"]);
    expect(findRefusedWords("맛이 어때요? 조금 매워요?", "Bagaimana rasanya? Agak pedas?")).toEqual([]);
  });

  it("spoken words that are polite too, or that have a second meaning, are fine", () => {
    expect(findRefusedWords("왜 또 왔어요?", "Kenapa datang lagi? Cuma sebentar, ya, kok bisa?")).toEqual([]);
  });

  it("a part of a name is no casual word", () => {
    expect(findRefusedWords("인사동에 가요.", "Saya pergi ke Insa-dong.")).toEqual([]);
  });

  it("count only as whole words, with small and large letters", () => {
    expect(findRefusedWords("저는 안 가요.", "Dia mengaku sudah kaku.")).toEqual([]);
    expect(findRefusedWords("저는 안 가요.", "AKU tidak pergi, Aku di rumah.")).toEqual(["aku"]);
    expect(findRefusedWords("저는 안 가요.", "Saya tidak pergi.")).toEqual([]);
  });
});

describe("a group", () => {
  const GROUP = "Kakak-kakak, Bapak-bapak dan ibu - ibu, silakan masuk.";

  it.each([
    ["polite", "여러분, 들어오세요."],
    ["casual", "여러분, 들어와."],
    ["with an ending", "여러분은 어디에 있어요?"],
    ["passengers", "승객 여러분, 문이 열립니다."],
    ["words that only look like a person", "여러분, 인형 형태가 다르네요."],
  ])("is no kakak-kakak, bapak-bapak or ibu-ibu: %s", (_, korean) => {
    expect(findRefusedWords(korean, GROUP)).toEqual(["kakak-kakak", "bapak-bapak", "ibu-ibu"]);
  });

  it.each(["언니 오빠 여러분, 안녕하세요.", "형들, 여러분도 와요.", "신사 숙녀 여러분, 환영합니다.", "학부모 여러분, 들어오세요.", "선배님과 여러분을 만났어요.", "들어오세요."])(
    "can be one when the Korean says so, or has no 여러분: %s",
    (korean) => {
      expect(findRefusedWords(korean, GROUP)).toEqual([]);
    },
  );

  it("one kakak, and the brothers of somebody, are fine", () => {
    expect(findRefusedWords("여러분, 들어오세요.", "Kakak, silakan masuk. Kakak-kakaknya juga.")).toEqual([]);
  });

  it("both faults together", () => {
    expect(findRefusedWords("여러분, 지금 뭐 하세요?", "Kakak-kakak lagi ngapain?")).toEqual(["ngapain", "kakak-kakak"]);
  });
});

describe("words in quotation marks", () => {
  it.each([
    ["\"나 안 가.\" 하고 말했어요.", "\"Aku nggak pergi,\" katanya."],
    ["“나 안 가.” 하고 말했어요.", "“Aku nggak pergi,” katanya."],
    ["'나 안 가.'라고 했어요.", "'Aku nggak pergi,' katanya."],
    ["‘나 안 가’라고 했어요.", "\"Aku nggak pergi,\" katanya."],
    ["「나 안 가」라고 했어요.", "\"Aku nggak pergi,\" katanya."],
  ])("do not count: %s", (korean, indonesian) => {
    expect(findRefusedWords(korean, indonesian)).toEqual([]);
  });

  it("the sentence around them counts", () => {
    expect(findRefusedWords("\"나 안 가.\" 하고 말했어요.", "\"Aku nggak pergi,\" kata aku.")).toEqual(["aku"]);
    expect(findRefusedWords("동생이 \"여러분!\" 하고 말했어요.", "Adik berkata, \"Kakak-kakak!\" sambil ngantuk.")).toEqual(["ngantuk"]);
  });

  it.each([
    ["not in the Indonesian", "\"나 안 가.\" 하고 말했어요.", "Katanya, aku nggak pergi."],
    ["not closed in the Korean", "\"지금 뭐 하세요?", "\"Lagi ngapain?"],
    ["not closed in the Indonesian", "\"나 안 가.\" 하고 말했어요.", "\"Aku nggak pergi, katanya."],
  ])("nothing is refused when it is not clear who says what: %s", (_, korean, indonesian) => {
    expect(findRefusedWords(korean, indonesian)).toEqual([]);
  });

  it("around the whole line, it is checked as without them", () => {
    expect(findRefusedWords("\"지금 뭐 하세요?\"", "\"Lagi ngapain?\"")).toEqual(["ngapain"]);
    expect(findRefusedWords("“지금 뭐 하세요?”", "Lagi ngapain?")).toEqual(["ngapain"]);
    expect(findRefusedWords("\"너 지금 뭐 해?\"", "\"Kamu lagi ngapain?\"")).toEqual([]);
    expect(findRefusedWords("\"여러분, 들어와.\"", "\"Kakak-kakak, masuk.\"")).toEqual(["kakak-kakak"]);
  });

  it("an apostrophe is no quotation mark", () => {
    expect(findRefusedWords("금요일에 안 가요.", "Aku tidak pergi hari Jum'at, ma'af.")).toEqual(["aku"]);
  });
});
