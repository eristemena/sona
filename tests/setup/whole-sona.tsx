import { act, render, screen, waitFor, within } from "@testing-library/react";
import { expect } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "./address.js";
import { FIVE, roundToBuild } from "./build-page.js";
import { libraryLesson, libraryServer, pretendWindow } from "./library.js";
import { KOREAN, roundOf } from "./listen-page.js";
import { pretendMedia } from "./media.js";
import { reviewAnswers, reviewCard } from "./review-cards.js";
import { setupUser } from "./taps.js";
import { named } from "./text.js";

/** Today and the end of a round open "l". The lines of both exercises are of "lesson:1". */
export const SOME_LESSONS = [
  libraryLesson("l", "At the bakery"),
  libraryLesson("lesson:1", "In the park"),
  libraryLesson("made:2", "Rain in spring", { sourceType: "generated" }),
];

interface Options {
  isPhone?: boolean;
  /** How many cards are due. */
  cards?: number;
  change?: Record<string, (input: any) => unknown>;
  lessons?: typeof SOME_LESSONS;
}

/** The whole app with all its pages. Before the page `from`, the history has Settings. `null` stays at the page of now. */
export async function openWholeSona(from: string | null, { cards = 1, change = {}, isPhone = false, lessons = SOME_LESSONS }: Options = {}) {
  const review = reviewAnswers(["빵", "물"].slice(0, cards).map((word, index) => reviewCard(`c${index}`, word, `meaning ${index}`)), 1);
  const today = review.answers["shell/getHomeDashboard"]!;
  const server = libraryServer(lessons, {
    ...review.answers,
    "shell/getHomeDashboard": (input: any) => ({ ...(today(input) as object), hasLinesToBuild: true, hasMeaningsToBuild: true }),
    "content/getCardWords": () => ({ language: "en", nextRoundSize: 0, words: [] }),
    "content/getCardLesson": () => ({ status: "idle" }),
    "content/createArticleFromPaste": () => ({ ok: true, item: libraryLesson("new:9", "A new lesson"), blocks: [] }),
    "listen/getRound": () => roundOf(KOREAN),
    "build/getRound": () => roundToBuild(FIVE),
    "settings/getThemePreference": () => "system",
    ...change,
  });
  pretendMedia();
  pretendWindow({ isPhone });
  if (from !== null) {
    openAddress("/settings");
    openAddress(from);
  }
  const page = render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  const user = setupUser({ delay: null });
  return {
    ...page,
    ...server,
    user,
    review,
    /** A button or a link. */
    async press(name: string | RegExp, role: "button" | "link" = "button") {
      await user.click(await screen.findByRole(role, { name }));
      await settle();
    },
    async menu(name: string) {
      await user.click(within(await screen.findByRole("navigation", { name: "Main menu" })).getByRole("link", { name }));
      await settle();
    },
    async open(title: string) {
      await user.click(await screen.findByRole("link", { name: named(`Open ${title}`) }));
      await settle();
    },
  };
}
export type WholeSona = Awaited<ReturnType<typeof openWholeSona>>;

export const address = () => window.location.pathname + window.location.search;
export const isAt = (expected: string) => waitFor(() => expect(address()).toBe(expected));
/** Long enough for two steps in the history, and for a step that should not come. */
export const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)));
export const back = async () => {
  await act(async () => window.history.back());
  await settle();
};
export const forward = async () => {
  await act(async () => window.history.forward());
  await settle();
};
/** The way out at the top left. */
export const arrow = () => screen.findByRole("link", { name: /^Back to / });
export const arrowSays = async (name: string) => {
  const link = await arrow();
  expect(link).toHaveAccessibleName(`Back to ${name}`);
  expect(link).toHaveTextContent(name);
};
