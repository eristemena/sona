import type { ExerciseLine } from "../../packages/domain/src/content/exercise.js";

/** `without` and `newMeaning` are not there in an answer from before 034. */
export interface WrittenParticle {
  text: string;
  does: string;
  without?: string;
  newMeaning?: string;
}

/** One line of an answer, as Claude writes it. */
export interface WrittenExercise {
  number: number;
  firstWord: string;
  fits: boolean;
  words: Array<{ word: string; particles: WrittenParticle[] }>;
  verb: { basicForm: string; isAdjective: boolean; form: string; kind: string; means: string };
  others: Array<{ form: string; kind: string; means: string }>;
  extra: { text: string; does: string };
  alsoRight: string[];
}

export interface ExerciseCase extends ExerciseLine {
  answer: WrittenExercise;
}

interface Short {
  /** "어제 역|에서 우산|을". Claude writes the whole word, and its particles beside it. */
  words: string;
  /** "사다 샀어요" can have spaces in the form, so it is a pair. */
  verb: [basicForm: string, form: string, kind: string, means: string];
  isAdjective?: boolean;
  others: Array<[form: string, kind: string, means: string]>;
  extra: [text: string, does: string];
  also?: string[];
}

/** Invented texts for the particles. */
const DOES = { id: "menandai bagian ini", en: "marks this part" };

export function exerciseCase(korean: string, meaning: string, short: Short, language: "en" | "id" = "id"): ExerciseCase {
  const [basicForm, form, kind, means] = short.verb;
  const words = short.words.split(" ").map((word) => {
    const [, ...particles] = word.split("|");
    return { word: word.replaceAll("|", ""), particles: particles.map((one) => ({ text: one, does: DOES[language] })) };
  });
  return {
    korean,
    meaning,
    language,
    answer: {
      number: 1,
      firstWord: korean.split(" ")[0]!,
      fits: true,
      words,
      verb: { basicForm, isAdjective: short.isAdjective ?? false, form, kind, means },
      others: short.others.map(([form, kind, means]) => ({ form, kind, means })),
      extra: { text: short.extra[0], does: short.extra[1] },
      alsoRight: short.also ?? [],
    },
  };
}

/** A copy with one mistake. */
export function changedExercise(one: ExerciseCase, change: (answer: WrittenExercise) => void): ExerciseCase {
  const copy = structuredClone(one);
  change(copy.answer);
  return copy;
}

/** The same answer with the part of 034: for each particle in its order "same", or "changes" with the new meaning. */
export function withoutParticles(one: ExerciseCase, ...kinds: Array<string | [kind: string, newMeaning: string]>): ExerciseCase {
  return changedExercise(one, ({ words }) => {
    words.flatMap(({ particles }) => particles).forEach((particle, index) => {
      const kind = kinds[index]!;
      [particle.without, particle.newMeaning] = typeof kind === "string" ? [kind, ""] : kind;
    });
  });
}

/** The same answer as before 034. */
export const beforeParticles = (one: ExerciseCase): ExerciseCase =>
  changedExercise(one, ({ words }) => {
    words.flatMap(({ particles }) => particles).forEach((particle) => {
      delete particle.without;
      delete particle.newMeaning;
    });
  });

/** Invented lines with good answers. */
export const GOOD_EXERCISES = {
  umbrella: exerciseCase("어제 역에서 우산을 샀어요.", "Kemarin saya membeli payung di stasiun.", {
    words: "어제 역|에서 우산|을",
    verb: ["사다", "샀어요", "past", "sudah membeli"],
    others: [
      ["살 거예요", "future", "akan membeli"],
      ["사고 싶어요", "want", "ingin membeli"],
    ],
    extra: ["에", "menandai tujuan"],
    also: ["역에서 어제 우산을 샀어요.", "어제 역에서 우산 샀어요."],
  }),
  /** No word for the time, so no other form for the time. */
  noTime: exerciseCase("모자를 샀어요.", "Saya membeli topi.", {
    words: "모자|를",
    verb: ["사다", "샀어요", "past", "membeli"],
    others: [
      ["사고 싶어요", "want", "ingin membeli"],
      ["사지 않아요", "not", "tidak membeli"],
    ],
    extra: ["에서", "tempat melakukan sesuatu"],
  }),
  /** The particle is left out, and a verb of three words. */
  noParticle: exerciseCase("내일 편지 쓸 수 있어요.", "Besok saya bisa menulis surat.", {
    words: "내일 편지",
    verb: ["쓰다", "쓸 수 있어요", "can", "bisa menulis"],
    others: [
      ["썼어요", "past", "sudah menulis"],
      ["써야 해요", "must", "harus menulis"],
    ],
    extra: ["에서", "tempat melakukan sesuatu"],
  }),
  /** Two particles at one word, a number with its counter, and the same particle two times. */
  twoPlaces: exerciseCase("3시에 도서관에서는 친구에 대해 말해요.", "Jam 3 di perpustakaan kami bicara tentang teman.", {
    words: "3시|에 도서관|에서|는 친구|에 대해",
    verb: ["말하다", "말해요", "now", "bicara"],
    others: [
      ["말하고 싶어요", "want", "ingin bicara"],
      ["말해야 해요", "must", "harus bicara"],
    ],
    extra: ["하고", "bersama siapa"],
  }),
  coffee: exerciseCase("커피는 안 마셔요.", "Saya tidak minum kopi.", {
    words: "커피|는 안",
    verb: ["마시다", "마셔요", "now", "minum"],
    others: [
      ["마시고 싶어요", "want", "ingin minum"],
      ["마셔야 해요", "must", "harus minum"],
    ],
    extra: ["에서", "tempat melakukan sesuatu"],
  }),
  /** Without 에서 it is good Korean, but another friend. */
  school: exerciseCase("어제 학교에서 친구를 만났어요.", "Kemarin saya bertemu teman di sekolah.", {
    words: "어제 학교|에서 친구|를",
    verb: ["만나다", "만났어요", "past", "sudah bertemu"],
    others: [
      ["만날 거예요", "future", "akan bertemu"],
      ["만나고 싶어요", "want", "ingin bertemu"],
    ],
    extra: ["에", "menandai tujuan"],
  }),
  onlyBread: exerciseCase(
    "빵만 먹었어요.",
    "I only ate bread.",
    {
      words: "빵|만",
      verb: ["먹다", "먹었어요", "past", "ate"],
      others: [
        ["먹을 거예요", "future", "will eat"],
        ["먹어야 해요", "must", "have to eat"],
      ],
      extra: ["에서", "where it happens"],
    },
    "en",
  ),
} satisfies Record<string, ExerciseCase>;
