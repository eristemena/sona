import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { compareLines, findNextPiece } from "../../packages/domain/src/content/exercise-compare.js";
import { checkExercise } from "../../packages/domain/src/content/exercise-checks.js";
import { piecesOf, type BuiltLine, type Exercise, type LineToBuild } from "../../packages/domain/src/content/exercise.js";
import { openAddress } from "./address.js";
import { wait } from "./away.js";
import { exerciseCase, GOOD_EXERCISES, type ExerciseCase } from "./exercises.js";
import { libraryLesson, libraryServer, pretendWindow } from "./library.js";
import { clipOf } from "./listen-page.js";
import { endClip, pretendMedia } from "./media.js";
import { reviewAnswers, reviewCard } from "./review-cards.js";

export const UMBRELLA = GOOD_EXERCISES.umbrella;
/** "문을 닫았어요.", with another first word for each line of a round. */
const door = (word: string, name: string) =>
  exerciseCase(`${word} 문을 닫았어요.`, `Saya menutup pintu ${name}.`, {
    words: `${word} 문|을`,
    verb: ["닫다", "닫았어요", "past", "menutup"],
    others: [["닫고 싶어요", "want", "ingin menutup"], ["닫지 않아요", "not", "tidak menutup"]],
    extra: ["에서", "tempat melakukan sesuatu"],
  });
export const FIVE = [UMBRELLA, door("큰", "besar"), door("작은", "kecil"), door("빨간", "merah"), door("하얀", "putih")];

export function exerciseOf(one: ExerciseCase): Exercise {
  const result = checkExercise(one, one.answer);
  if (!("exercise" in result)) {
    throw new Error(`The line of the test is not good: ${JSON.stringify(result)}`);
  }
  return result.exercise;
}

/** The page may not see the line in it. */
const idOf = ({ korean }: ExerciseCase) => `x-${Array.from(korean, (letter) => letter.codePointAt(0)).join("")}`;

/** As the server gives it. The words stand from the last to the first, so the test knows their keys. */
export function lineToBuild(one: ExerciseCase): LineToBuild {
  const { basicForm, extra, others, right, words } = exerciseOf(one);
  return {
    id: idOf(one),
    meaning: one.meaning,
    words: words.map(({ text }) => text).reverse(),
    particles: [extra, ...words.flatMap(({ particles }) => particles)].map(({ text }) => text),
    basicForm,
    forms: [others[0]!, right, others[1]!].map(({ form }) => form),
  };
}

export const roundToBuild = (cases: ExerciseCase[], change: object = {}) => ({
  id: cases.length > 0 ? `round-${cases.map(idOf).join()}` : null,
  place: 0,
  answer: null,
  speed: "slow",
  language: "id",
  lines: cases.map(lineToBuild),
  more: 0,
  isNothingGood: false,
  ...change,
});

interface Options {
  isPhone?: boolean;
  isLow?: boolean;
  /** The rounds, one after the other. */
  rounds?: unknown[];
  /** All lines that a round can have. */
  cases?: ExerciseCase[];
  /** What "Check" also gives. */
  checked?: object;
  change?: Record<string, (input: any) => unknown>;
}

/** The whole app on the page of a round. The server compares with the real rules, and only Claude and the sound are made up. */
export async function openBuild({ cases = FIVE, change = {}, checked = {}, isLow = false, isPhone = false, rounds }: Options = {}) {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-25T12:00:00Z") });
  const review = reviewAnswers([reviewCard("c0", "빵", "bread")]);
  const allRounds = rounds ?? [roundToBuild(cases)];
  let next = 0;
  const find = (id: string) => cases.find((one) => id === idOf(one))!;
  const answers = {
    "build/getRound": () => allRounds[next++] ?? roundToBuild([]),
    "build/nextPiece": ({ form, id, pieces }: BuiltLine) => findNextPiece(exerciseOf(find(id)), pieces, form),
    "build/goTo": (): unknown => null,
    "build/check": ({ form, id, pieces }: BuiltLine) => {
      const one = find(id);
      return {
        kind: "line",
        ...compareLines(exerciseOf(one), one.korean, pieces, form),
        blockId: `b-${one.korean}`,
        contentItemId: "lesson:1",
        lessonTitle: "At the bakery",
        speed: "slow",
        clip: clipOf(one.korean),
        breakdown: null,
        ...checked,
      };
    },
  };
  const server = libraryServer([libraryLesson("lesson:1", "At the bakery")], {
    ...review.answers,
    "shell/getBootstrapState": () => ({ themePreference: "system" }),
    "settings/getThemePreference": () => "system",
    "settings/saveReadingPreferences": () => null,
    "listen/ensureClip": ({ korean, speed }: { korean: string; speed: string }) => clipOf(korean, speed),
    ...answers,
    ...change,
  });
  const media = pretendMedia();
  pretendWindow({ isPhone });
  if (isLow) {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: query.includes("max-width: 640px"),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
  }
  openAddress("/build");
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const page = render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await wait(50);

  const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
  const audio = () => document.querySelector("audio")!;
  const press = async (name: string | RegExp) => {
    await user.click(screen.getByRole("button", { name }));
    await wait(0);
  };
  const tray = () => all("button[data-tray]");
  const tap = async (...texts: string[]) => {
    for (const text of texts) {
      await user.click(tray().find((one) => one.dataset.word === text)!);
    }
  };
  const choose = async (form: string) => {
    await user.click(all("button[data-form]").find((one) => one.dataset.form === form)!);
  };
  const main = () => document.querySelector<HTMLButtonElement>("[data-part=main]")!;

  return {
    ...server,
    ...page,
    pretended: answers,
    audio,
    choose,
    main,
    media,
    press,
    review,
    tap,
    tray,
    user,
    placed: () => all("[data-place]").map((one) => one.dataset.place),
    forms: () => all("button[data-form]").map((one) => one.dataset.form),
    gaps: () => all("button[data-gap]"),
    voice: () => document.querySelector<HTMLButtonElement>("[data-part=voice]"),
    message: () => document.querySelector("[data-part=message]")?.textContent ?? null,
    /** The text of a line after "Check", and its marked parts. */
    line: (name: "yours" | "lesson") => {
      const line = document.querySelector<HTMLElement>(`[data-line=${name}]`);
      return line && [line.dataset.sentence, marksIn(line)];
    },
    yellow: () => all("[data-spoken]").map((square) => square.textContent).join(""),
    end: () => endClip(audio()),
    async build(one: ExerciseCase, form = exerciseOf(one).right.form) {
      await tap(...piecesOf(exerciseOf(one).words).map(({ text }) => text));
      await choose(form);
    },
    async check() {
      await user.click(main());
      await wait(0);
    },
    /** From the pieces of a line to the next line. */
    async showAndGoOn() {
      await press("Show the line");
      await wait(500);
      await user.click(main());
      await wait(0);
    },
    plays: (korean: string, speed = "slow") => audio().getAttribute("src") === clipOf(korean, speed).audioUrl,
    setFocus: (element: HTMLElement) => act(() => element.focus()),
  };
}

/** The marked squares that stand together are one part. */
function marksIn(line: HTMLElement): string[] {
  const parts: string[] = [];
  let last: Element | null = null;
  for (const square of line.querySelectorAll("[data-mark]")) {
    if (last && last === square.previousElementSibling) {
      parts[parts.length - 1] += square.textContent;
    } else {
      parts.push(square.textContent ?? "");
    }
    last = square;
  }
  return parts;
}

export type BuildPage = Awaited<ReturnType<typeof openBuild>>;
