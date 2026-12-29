import { vi } from "vitest";

import type { MeaningLanguage } from "../../packages/domain/src/content/meaning-language.js";
import { claudeAnswer } from "./claude.js";
import { exerciseCase, GOOD_EXERCISES, withoutParticles, type ExerciseCase, type WrittenExercise } from "./exercises.js";
import { createListenServer } from "./listen.js";

const OTHERS: Array<[string, string, string]> = [
  ["사고 싶어요", "want", "ingin beli"],
  ["사지 않아요", "not", "tidak beli"],
];

/** "우산을 샀어요." An invented line with two pieces, and one more with `before`. */
const bought = (word: string, particle: string, name: string, before = "") =>
  withoutParticles(
    exerciseCase(`${before && `${before} `}${word}${particle} 샀어요.`, `Saya membeli ${name}.`, {
      words: `${before && `${before} `}${word}|${particle}`,
      verb: ["사다", "샀어요", "past", "beli"],
      others: OTHERS,
      extra: ["에서", "tempat melakukan sesuatu"],
    }),
    "same",
  );

export const BOUGHT = [
  bought("우산", "을", "payung", "오늘"),
  bought("모자", "를", "topi"),
  bought("가방", "을", "tas", "빨간"),
  bought("신발", "을", "sepatu"),
  bought("사과", "를", "apel"),
  bought("의자", "를", "kursi", "큰"),
  bought("연필", "을", "pensil"),
  bought("그림", "을", "gambar"),
  bought("시계", "를", "jam tangan"),
  bought("꽃", "을", "bunga"),
  bought("양말", "을", "kaus kaki"),
  bought("냄비", "를", "panci"),
];

type Answer = (one: ExerciseCase, time: number) => WrittenExercise | null;

/** The real server with a pretend Claude, and lines that the voice said and that have a meaning. */
export async function createExerciseServer({ hasKey = true } = {}) {
  const known = new Map<string, ExerciseCase>();
  const times = new Map<string, number>();
  /** The Korean of each request. */
  const asked: string[][] = [];
  const pretend = {
    /** A mistake, or a line that is missing. */
    write: ((one) => one.answer) as Answer,
    /** Something else than an answer, or a wait before it. */
    before: async (): Promise<Response | void> => undefined,
  };
  const send = vi.fn(async (_url: unknown, init?: RequestInit) => {
    const question = JSON.parse(String(init!.body)).messages[0].content as string;
    const lines = [...question.matchAll(/^(\d+)\. (.+)$/gm)].map(([, number, korean]) => ({ number: Number(number), korean: korean! }));
    asked.push(lines.map(({ korean }) => korean));
    const other = await pretend.before();
    return (
      other ??
      claudeAnswer({
        lines: lines.flatMap(({ korean, number }) => {
          const time = (times.get(korean) ?? 0) + 1;
          times.set(korean, time);
          const answer = pretend.write(structuredClone(known.get(korean)!), time);
          return answer ? [{ ...answer, number }] : [];
        }),
      })
    );
  });
  const server = await createListenServer({
    services: { getTextKey: () => (hasKey ? "test" : null), claude: { fetch: send as unknown as typeof fetch } },
  });

  const mean = (blockId: string, { korean, language, meaning }: ExerciseCase, asLanguage: MeaningLanguage = language) =>
    server.database
      .prepare(
        asLanguage === "id"
          ? "INSERT OR REPLACE INTO line_indonesian (block_id, korean, indonesian, model_id, created_at) VALUES (?, ?, ?, 'm', 1)"
          : "INSERT OR REPLACE INTO line_english (block_id, korean, english, model_id, created_at) VALUES (?, ?, ?, 'm', 1)",
      )
      .run(blockId, korean, meaning);

  /** Lines that can be used. */
  function heardLines(cases: ExerciseCase[]) {
    cases.forEach((one) => known.set(one.korean, one));
    const ids = server.lesson(cases.map(({ korean }) => korean));
    ids.forEach((id, index) => {
      server.hear(id);
      mean(id, cases[index]!);
    });
    return ids;
  }

  const call = async (method: string, input: unknown) => server.post(method, input);
  const result = async (method: string, input: unknown) => (await call(method, input)).json().result;
  const round = (without: string[] = [], language: MeaningLanguage = "id") => result("build/getRound", { without, language });

  /** Rows as after a round, without a request. */
  async function readyLines(cases: ExerciseCase[]) {
    const ids = heardLines(cases);
    for (let done = 0; done < cases.length; done += 5) {
      await round([], cases[0]!.language);
    }
    asked.length = 0;
    send.mockClear();
    return ids;
  }

  return {
    ...server,
    asked,
    pretend,
    known,
    mean,
    heardLines,
    readyLines,
    call,
    round,
    rows: () => server.database.prepare("SELECT * FROM line_exercises ORDER BY korean").all() as Array<Record<string, any>>,
    next: (input: object) => result("build/nextPiece", input),
    check: (input: object) => result("build/check", input),
    show: (id: string) => result("build/check", { id, pieces: [], form: null }),
    hasMeanings: async (language: MeaningLanguage = "id") =>
      (await result("shell/getHomeDashboard", { language })).hasMeaningsToBuild as boolean,
  };
}

export { GOOD_EXERCISES };
