import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { splitWords, type BuildLine } from "../../packages/domain/src/content/build-line.js";
import { openAddress } from "./address.js";
import { wait } from "./away.js";
import { libraryLesson, libraryServer, pretendWindow } from "./library.js";
import { endClip, pretendMedia } from "./media.js";
import { reviewAnswers, reviewCard } from "./review-cards.js";

export const KOREAN = [
  "바람이 많이 불어요.",
  "우산이 “문 옆에” 있어요!",
  "저는 아침마다 차를 마셔요.",
  "그 책은 정말 재미있어요, 네.",
  "오늘 저녁은 우리 집에서 먹어요.",
];

export const clipOf = (korean: string, speed = "slow") => ({
  blockId: "x",
  state: "ready",
  audioUrl: `/audio/${speed}-${korean.length}.mp3`,
  durationMs: 4000,
  modelId: "azure",
  voice: "Hyunsu",
  timings: splitWords(korean).map(({ text }, index) => ({
    tokenIndex: index,
    surface: text,
    startMs: index * 500,
    endMs: (index + 1) * 500,
  })),
  fromCache: true,
});

/** All lines are of the lesson "At the bakery". */
export const buildLine = (korean: string, change: Partial<BuildLine> = {}): BuildLine => ({
  blockId: `b-${korean}`,
  contentItemId: "lesson:1",
  lessonTitle: "At the bakery",
  korean,
  translation: null,
  clip: clipOf(korean) as unknown as BuildLine["clip"],
  ...change,
});

export const roundOf = (lines: Array<string | BuildLine>, more = 0, speed = "slow") => ({
  speed,
  more,
  language: "en",
  lines: lines.map((line) => (typeof line === "string" ? buildLine(line) : line)),
});

interface Options {
  address?: string;
  isPhone?: boolean;
  /** The rounds, one after the other. */
  rounds?: unknown[];
  change?: Record<string, (input: any) => unknown>;
}

/** The whole app on the page of a round. Only the server and the sound are made up. */
export async function openListen({ address = "/listen", change = {}, isPhone = false, rounds = [roundOf(KOREAN)] }: Options = {}) {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-25T12:00:00Z") });
  const review = reviewAnswers([reviewCard("c0", "빵", "bread")]);
  let next = 0;
  const server = libraryServer([libraryLesson("lesson:1", "At the bakery")], {
    ...review.answers,
    "shell/getBootstrapState": () => ({ themePreference: "system" }),
    "settings/getThemePreference": () => "system",
    "settings/saveReadingPreferences": () => null,
    "listen/getRound": () => rounds[next++] ?? roundOf([]),
    "listen/ensureClip": ({ korean, speed }: { korean: string; speed: string }) => clipOf(korean, speed),
    ...change,
  });
  const media = pretendMedia();
  pretendWindow({ isPhone });
  openAddress(address);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const page = render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await wait(50);

  const audio = () => document.querySelector("audio")!;
  const press = async (name: string | RegExp) => {
    await user.click(screen.getByRole("button", { name }));
    await wait(0);
  };
  const tray = () => [...document.querySelectorAll<HTMLElement>("button[data-tray]")];
  const placed = () => [...document.querySelectorAll<HTMLElement>("[data-place]")].map((one) => one.dataset.place);
  const wordButton = (text: string) => tray().find((one) => one.dataset.word === text)!;

  return {
    ...server,
    ...page,
    audio,
    media,
    placed,
    press,
    review,
    tray,
    user,
    wordButton,
    main: () => document.querySelector<HTMLButtonElement>("[data-part=main]")!,
    voice: () => document.querySelector<HTMLButtonElement>("[data-part=voice]")!,
    message: () => document.querySelector("[data-part=message]")!.textContent,
    /** The voice said the line to its end. */
    end: () => endClip(audio()),
    /** Hears the first line, so that its words are there. */
    async hearFirst() {
      await press("Play the line");
      await endClip(audio());
    },
    async build(korean: string) {
      for (const { text } of splitWords(korean)) {
        await user.click(wordButton(text));
      }
    },
    /** From the words of a line to the next line, without building it. */
    async showAndGoOn(button: string | RegExp = "Next line") {
      await press("Show the line");
      await wait(500);
      await press(button);
    },
    /** The clip in the player, by the text of its line. */
    plays: (korean: string, speed = "slow") => audio().getAttribute("src") === clipOf(korean, speed).audioUrl,
  };
}

export type ListenPage = Awaited<ReturnType<typeof openListen>>;
