import { act, render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "./address.js";
import { libraryLesson, libraryServer, pretendWindow } from "./library.js";
import { pretendMedia } from "./media.js";
import { reviewAnswers, reviewCard } from "./review-cards.js";

export const MINUTE = 60_000;

const WORDS = ["빵", "물", "집", "문", "책", "밥"];
export const dueCards = (count: number) => WORDS.slice(0, count).map((word, index) => reviewCard(`c${index}`, word, `meaning ${index}`));

function show(state: "hidden" | "visible") {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  document.dispatchEvent(new Event("visibilitychange"));
}

export const goAway = () => act(async () => show("hidden"));

/** A phone says it in more than one way, at the same moment. */
export const comeBack = () =>
  act(async () => {
    show("visible");
    window.dispatchEvent(new Event("pageshow"));
    await vi.advanceTimersByTimeAsync(50);
  });

/** Another app is open, or the phone is locked. */
export async function away(ms: number) {
  await goAway();
  // On a sleeping phone the timers stand still, but the clock does not.
  vi.setSystemTime(Date.now() + ms);
  await comeBack();
}

export const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

/** The whole app at noon, on this page, with a server that can change. */
export async function openApp(address: string, { cards = 3, change = {} as Record<string, (input: any) => unknown> } = {}) {
  vi.useFakeTimers({ shouldAdvanceTime: true, now: new Date("2026-12-25T12:00:00Z") });
  const review = reviewAnswers(dueCards(cards));
  const server = libraryServer([libraryLesson("lesson:1", "At the bakery"), libraryLesson("lesson:2", "After school")], {
    ...review.answers,
    "shell/getBootstrapState": () => ({ themePreference: "system" }),
    "settings/getThemePreference": () => "system",
    "content/getCardLesson": () => ({ status: "none" }),
    "content/getCardWords": () => ({ words: [] }),
    ...change,
  });
  pretendMedia();
  pretendWindow({ isPhone: false });
  openAddress(address);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  const page = render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await wait(50);
  return { ...server, ...page, review, user };
}

export function endAway() {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
  vi.useRealTimers();
}
