import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";

/** What Claude writes, as data. A test changes one place of it. */
export interface WrittenAnswer {
  good: boolean;
  words: Array<{ text: string; pieces: Array<{ text: string; kind: string; fact: string }> }>;
  verbs: Array<{ kind: string; steps: Array<{ form: string; ending: string; fact: string }> }>;
  rows: Array<{
    meaning: string;
    inMeaning: boolean;
    korean: Array<{ kind: string; text: string }>;
    missing: string;
    reason: string;
  }>;
  note: string;
  exercise: boolean;
}

export interface BreakdownCase {
  korean: string;
  meaning: string;
  language: MeaningLanguage;
  answer: WrittenAnswer;
}

/** `"저|는/p:topic 가|요/e"`: the words, each with its pieces. A piece without a sign is the word itself. */
const wordsOf = (short: string): WrittenAnswer["words"] =>
  short.split(" ").map((word) => {
    const pieces = word.split("|").map((piece) => {
      const [, text, kind, fact] = piece.match(/^(.+?)(?:\/([pe]))?(?::([a-z-]+))?$/)!;
      return { text: text!, kind: kind === "p" ? "particle" : kind === "e" ? "ending" : "word", fact: fact ?? "none" };
    });
    return { text: pieces.map(({ text }) => text).join(""), pieces };
  });

/** `"가다>가>갔/았:past>갔어요/어요:polite"`. An adjective has `adjective ` before it. */
const verbOf = (short: string): WrittenAnswer["verbs"][number] => ({
  kind: short.startsWith("adjective ") ? "adjective" : "verb",
  steps: short
    .replace("adjective ", "")
    .split(">")
    .map((step) => {
      const [, form, ending, fact] = step.match(/^([^/]+)(?:\/([^:]+))?(?::([a-z-]+))?$/)!;
      return { form: form!, ending: ending ?? "", fact: fact ?? "none" };
    }),
});

/** `["(kamu)", "left-out", "..."]` or `["air", "word:물 + word:앞", "..."]`. Brackets: it is not in the meaning. */
const rowOf = ([meaning, korean, reason]: [string, string, string]): WrittenAnswer["rows"][number] => {
  const isMissing = korean === "left-out" || korean === "not-there";
  return {
    meaning: meaning.replace(/^\((.+)\)$/, "$1"),
    inMeaning: !meaning.startsWith("("),
    korean: isMissing
      ? []
      : korean.split(" + ").map((part) => {
          const [kind, text] = part.split(":");
          return { kind: kind!, text: text! };
        }),
    missing: isMissing ? korean : "no",
    reason,
  };
};

export const breakdownCase = (
  korean: string,
  meaning: string,
  parts: { words: string; verbs?: string[]; rows: Array<[string, string, string]>; note?: string },
  language: MeaningLanguage = "id",
): BreakdownCase => ({
  korean,
  meaning,
  language,
  answer: {
    good: true,
    words: wordsOf(parts.words),
    verbs: (parts.verbs ?? []).map(verbOf),
    rows: parts.rows.map(rowOf),
    note: parts.note ?? "",
    exercise: true,
  },
});

/** Invented lines, each with an answer that must pass. */
export const GOOD_BREAKDOWNS = {
  dinner: breakdownCase("저녁 먹었어요?", "Sudah makan malam?", {
    words: "저녁 먹|었/e:past|어요/e:polite",
    verbs: ["먹다>먹>먹었/었:past>먹었어요/어요:polite"],
    rows: [
      ["(Apakah)", "not-there", "Suara naik di akhir kalimat."],
      ["(kamu)", "left-out", "Sudah jelas dari keadaannya."],
      ["Sudah", "ending:었", "Masuk ke kata kerja, untuk bentuk lampau."],
      ["makan", "basic:먹다", "Kata kerja ada di akhir kalimat."],
      ["malam", "word:저녁", "Artinya malam dan juga makan malam."],
    ],
    note: "Dalam percakapan, 을 setelah 저녁 sering tidak diucapkan.",
  }),
  wentHome: breakdownCase("친구는 갔어요.", "Temannya sudah pergi.", {
    words: "친구|는/p:topic 갔|어요/e:polite",
    verbs: ["가다>가>갔/았:past>갔어요/어요:polite"],
    rows: [
      ["Temannya", "word:친구는", "는 menandai siapa yang dibicarakan."],
      ["sudah", "ending:았", "았 masuk ke 가 dan menjadi 갔."],
      ["pergi", "basic:가다", "Kata kerja ada di akhir."],
    ],
  }),
  warmRoom: breakdownCase("따뜻한 방이 좋아요.", "Kamar yang hangat itu enak.", {
    words: "따뜻한 방|이/p:subject 좋|아요/e:polite",
    verbs: ["adjective 좋다>좋>좋아요/아요:polite"],
    rows: [
      ["Kamar", "word:방이", "이 menandai apa yang enak."],
      ["yang hangat", "word:따뜻한", "Bentuk 따뜻하다 sebelum kata benda."],
      ["itu", "not-there", "Bahasa Korea tidak memakai kata ini di sini."],
      ["enak", "basic:좋다", "Kata sifat ada di akhir."],
    ],
  }),
  willDo: breakdownCase("내일 청소를 할 거예요.", "Besok saya akan bersih-bersih.", {
    words: "내일 청소|를/p:object 할 거|예요/e",
    verbs: ["하다>하>할/ㄹ>할 거예요/거예요:future"],
    rows: [
      ["Besok", "word:내일", "Waktu ada di awal."],
      ["saya", "left-out", "Sudah jelas siapa yang bicara."],
      ["akan", "ending:ㄹ + word:거예요", "Bentuk ini untuk rencana."],
      ["bersih-bersih", "word:청소를 + basic:하다", "를 menandai apa yang dilakukan."],
    ],
  }),
  student: breakdownCase("저는 학생이에요.", "Saya pelajar.", {
    words: "저|는/p:topic 학생|이에요/e:polite-is",
    verbs: ["이다>이>이에요/에요"],
    rows: [
      ["Saya", "word:저는", "는 menandai siapa yang dibicarakan."],
      ["(adalah)", "basic:이다", "Menempel pada kata benda."],
      ["pelajar", "word:학생", "Kata benda ada sebelum 이다."],
    ],
  }),
  hardToEat: breakdownCase("먹기가 힘들어요.", "Susah dimakan.", {
    words: "먹|기/e|가/p:subject 힘들|어요/e:polite",
    verbs: ["먹다>먹>먹기/기", "adjective 힘들다>힘들>힘들어요/어요:polite"],
    rows: [
      ["Susah", "basic:힘들다", "Kata sifat ada di akhir."],
      ["dimakan", "basic:먹다", "기 membuat kata kerja menjadi kata benda."],
    ],
  }),
  shortForm: breakdownCase("전 몰라요.", "Saya tidak tahu.", {
    words: "전 몰|라요/e",
    verbs: ["모르다>모르>몰라요/아요:polite"],
    rows: [
      ["Saya", "word:전", "Bentuk pendek dari 저는."],
      ["tidak tahu", "basic:모르다", "Satu kata Korea untuk dua kata ini."],
    ],
  }),
  price: breakdownCase("이건 1,000원이에요.", "Ini 1.000 won.", {
    words: "이건 1,000|원|이에요/e",
    verbs: ["이다>이>이에요/이에요"],
    rows: [
      ["Ini", "word:이건", "Bentuk pendek dari 이것은."],
      ["1.000 won", "word:1,000원", "원 adalah uang Korea."],
    ],
  }),
  onlyWater: breakdownCase("동생은 우유만 마셔요.", "Adik saya hanya minum susu.", {
    words: "동생|은/p:topic 우유|만/p:only 마셔요",
    verbs: ["마시다>마시>마셔요/어요:polite"],
    rows: [
      ["Adik", "word:동생은", "은 menandai siapa yang dibicarakan."],
      ["saya", "left-out", "Sudah jelas ini adik siapa."],
      ["hanya", "particle:만", "Menempel pada 우유: 우유만."],
      ["minum", "basic:마시다", "Kata kerja ada di akhir."],
      ["susu", "word:우유", "Apa yang diminum ada sebelum kata kerja."],
    ],
  }),
  twoSentences: breakdownCase("비가 와요. 우산이 있어요?", "Hujan turun. Ada payung?", {
    words: "비|가/p:subject 와요 우산|이/p:subject 있|어요/e:polite",
    verbs: ["오다>오>와요/아요:polite", "adjective 있다>있>있어요/어요:polite"],
    rows: [
      ["Hujan", "word:비가", "가 menandai apa yang turun."],
      ["turun", "basic:오다", "Orang Korea bilang hujan datang."],
      ["Ada", "basic:있다", "Kata ini ada di akhir."],
      ["payung", "word:우산이", "이 menandai apa yang ada."],
    ],
  }),
  twoWordForms: breakdownCase("할머니께서 안 오시면 가고 싶지 않아요.", "Kalau Nenek tidak datang, saya tidak mau pergi.", {
    words: "할머니|께서/p:subject-respect 안 오시|면/e:if 가|고/e 싶|지/e 않|아요/e:polite",
    verbs: ["오다>오>오시/시:respect>오시면/면:if", "가다>가>가고 싶/고 싶:wish>가고 싶지 않/지 않:not>가고 싶지 않아요/아요:polite"],
    rows: [
      ["Kalau", "ending:면", "Menempel pada kata kerja pertama."],
      ["Nenek", "word:할머니께서", "께서 menandai siapa yang datang, dengan hormat."],
      ["tidak", "word:안", "Ada tepat sebelum kata kerja."],
      ["datang", "basic:오다", "시 menunjukkan rasa hormat."],
      ["saya", "left-out", "Sudah jelas siapa yang bicara."],
      ["tidak", "ending:지 않", "Menempel setelah kata kerja."],
      ["mau", "ending:고 싶", "Untuk hal yang ingin dilakukan."],
      ["pergi", "basic:가다", "Kata kerja kedua ada di akhir."],
    ],
  }),
  /** Casual, and short: 을래 without 요, and 론 for 로는. */
  casual: breakdownCase("이 버스론 같이 갈래?", "Mau pergi bareng dengan bus ini?", {
    words: "이 버스|론/p:direction 같이 갈래",
    verbs: ["가다>가>갈래/ㄹ래:shall-we"],
    rows: [
      ["Mau", "ending:ㄹ래", "ㄹ래 menanyakan keinginan teman."],
      ["pergi", "basic:가다", "Kata kerja ada di akhir."],
      ["bareng", "word:같이", "Artinya bersama."],
      ["dengan bus", "word:버스론", "론 adalah bentuk pendek dari 로는."],
      ["ini", "word:이", "Ada sebelum kata benda."],
    ],
  }),
  /** No verb, and half of it is English. */
  halfEnglish: breakdownCase("언덕 너머 under the moon", "Di balik bukit, under the moon", {
    words: "언덕 너머 under the moon",
    rows: [
      ["Di balik", "word:너머", "Ada setelah kata benda."],
      ["bukit", "word:언덕", "Tempatnya disebut dulu."],
      ["under the moon", "word:under + word:the + word:moon", "Bagian ini memang bahasa Inggris."],
    ],
  }),
  english: breakdownCase(
    "문을 닫고 나왔어요.",
    "I closed the door and came out.",
    {
      words: "문|을/p:object 닫|고/e:and 나왔|어요/e:polite",
      verbs: ["닫다>닫>닫고/고:and", "나오다>나오>나왔/았:past>나왔어요/어요:polite"],
      rows: [
        ["I", "left-out", "It is clear who speaks."],
        ["closed", "basic:닫다", "The past is only in the last verb."],
        ["the door", "word:문을", "을 marks what is closed."],
        ["and", "ending:고", "It joins the two verbs."],
        ["came out", "basic:나오다", "The verb stands at the end."],
      ],
    },
    "en",
  ),
} satisfies Record<string, BreakdownCase>;

/** The case with one changed place. The good one stays as it is. */
export function changed(good: BreakdownCase, change: (answer: WrittenAnswer) => void): BreakdownCase {
  const answer = structuredClone(good.answer);
  change(answer);
  return { ...good, answer };
}
