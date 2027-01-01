// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { roundToBuild, FIVE } from "../setup/build-page.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { KOREAN, roundOf } from "../setup/listen-page.js";
import { pretendMedia } from "../setup/media.js";
import { endPretendServer, loginEnded, Refusal } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCard } from "../setup/review-cards.js";
import { setupUser } from "../setup/taps.js";
import { roleOf } from "../setup/links.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const WORDS = ["빵", "물", "집"];
const WAITING = { line: 2, lineCount: 5 };

/** Settings, then the page `from`. So the history has something before Sona's practice. */
async function openSona(from = "/", { count = 3, roundSize = 1, change = {} as Record<string, (input: any) => unknown> } = {}) {
  const review = reviewAnswers(WORDS.slice(0, count).map((word, index) => reviewCard(`c${index}`, word, `meaning ${index}`)), roundSize);
  const today = review.answers["shell/getHomeDashboard"]!;
  const server = libraryServer([libraryLesson("l", "At the bakery")], {
    ...review.answers,
    "shell/getHomeDashboard": (input: any) => ({
      ...(today(input) as object),
      hasLinesToBuild: true,
      hasMeaningsToBuild: true,
      waitingListenRound: WAITING,
      waitingRound: WAITING,
    }),
    "content/getCardWords": () => ({ language: "en", nextRoundSize: 3, words: [] }),
    "content/getCardLesson": () => ({ status: "idle" }),
    "listen/getRound": () => roundOf(KOREAN),
    "build/getRound": () => roundToBuild(FIVE),
    "settings/getThemePreference": () => "system",
    ...change,
  });
  pretendMedia();
  pretendWindow({ isPhone: false });
  openAddress("/settings");
  openAddress(from);
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  return { ...review, ...server, user: setupUser({ delay: null }) };
}
type User = ReturnType<typeof setupUser>;

const at = (address: string) => waitFor(() => expect(window.location.pathname).toBe(address));
/** Long enough for a step that should not come. */
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 60)));
const back = async () => {
  await act(async () => window.history.back());
  await settle();
};
const press = async (user: User, name: string | RegExp) => user.click(await screen.findByRole(roleOf(name), { name }));

const ROUNDS = [
  ["/review", "Cards", async (user: User) => press(user, /^Show the meaning/)],
  ["/listen", "Listen and build", async (user: User) => openExercise(user, 0)],
  ["/build", "Build from meaning", async (user: User) => openExercise(user, 1)],
] as const;
/** Both wait, so both have "Continue", after the one of the lesson. */
async function openExercise(user: User, index: number) {
  await screen.findByText("Build from meaning");
  const buttons = screen.getAllByRole("button", { name: /^Continue/ });
  await user.click(buttons[buttons.length - 2 + index]!);
}

describe.each(ROUNDS)("%s", (address, _name, open) => {
  it("from Today: 'Stop for now' is one step back, so Back does not open the round", async () => {
    const { user } = await openSona();
    const before = window.history.length;
    await open(user);
    await at(address);
    await press(user, "Stop for now");
    await at("/");
    expect(await screen.findByRole("button", { name: /^Show the meaning/ })).toBeVisible();
    expect(window.history.length).toBe(before + 1);
    await back();
    expect(window.location.pathname).toBe("/settings");
  });

  it("from Today, with two quick taps on 'Stop for now': still Today", async () => {
    const { user } = await openSona();
    await open(user);
    await at(address);
    const stop = await screen.findByRole("button", { name: "Stop for now" });
    act(() => {
      stop.click();
      stop.click();
    });
    await settle();
    expect(window.location.pathname).toBe("/");
  });

  it("from its address: Today takes its place", async () => {
    const { user } = await openSona(address);
    // The button before the round is loaded is another one.
    await settle();
    await press(user, "Stop for now");
    await at("/");
    await back();
    expect(window.location.pathname).toBe("/settings");
  });
});

describe("Cards", () => {
  it("from 'From your cards': Today takes its place, and Back opens that page", async () => {
    const { user } = await openSona("/library/add/cards");
    await press(user, "Review 3 words");
    await at("/review");
    await press(user, "Stop for now");
    await at("/");
    await back();
    expect(window.location.pathname).toBe("/library/add/cards");
  });

  async function toTheEnd() {
    const app = await openSona();
    await press(app.user, /^Show the meaning/);
    await at("/review");
    await screen.findByText("meaning 0");
    await app.user.keyboard("3");
    await screen.findByText("One word done.");
    return app;
  }

  it("'Done for today' is one step back", async () => {
    const { user } = await toTheEnd();
    await press(user, "Done for today");
    await at("/");
    await back();
    expect(window.location.pathname).toBe("/settings");
  });

  it.each([
    ["Read from sentence 7", "/lessons/l"],
    ["Library", "/library"],
    ["Settings", "/settings"],
    ["Today", "/"],
  ])("from the end page to %s, and Back opens no round", async (name, address) => {
    const { asked, user } = await toTheEnd();
    await press(user, name);
    await at(address);
    const rounds = asked("review/getQueue").length;
    await back();
    expect(window.location.pathname).toBe(address === "/" ? "/settings" : "/");
    expect(asked("review/getQueue")).toHaveLength(rounds);
  });

  it("'1 more word' and then 'Stop for now' is still one step back", async () => {
    const { user } = await toTheEnd();
    await press(user, "1 more word");
    await screen.findByRole("heading", { name: "물" });
    await press(user, "Stop for now");
    await at("/");
    await back();
    expect(window.location.pathname).toBe("/settings");
  });
});

describe("Edit card is a step of its own", () => {
  const field = () => screen.getByLabelText("Meaning");
  const formIsOpen = () => screen.queryByLabelText("Meaning") !== null;
  const question = () => screen.findByRole("dialog", { name: "Leave without saving?" });
  // Only on a phone, so it is hidden here. The other "Edit card" is disabled now.
  const arrow = async (user: User) => user.click(screen.getAllByRole("button", { name: "Edit card", hidden: true })[0]!);
  const cancel = async (user: User) => user.click(screen.getByRole("button", { name: "Cancel" }));
  const byBack = async () => back();

  async function openForm({ text = "", ...options }: Parameters<typeof openSona>[1] & { text?: string } = {}) {
    const app = await openSona("/", options);
    await press(app.user, /^Show the meaning/);
    await at("/review");
    await press(app.user, "Edit card");
    await waitFor(() => expect(formIsOpen()).toBe(true));
    if (text) {
      await app.user.type(field(), text);
    }
    return app;
  }

  /** The round is open at the same card, and one Back leaves it. */
  async function isBackInTheRound() {
    await waitFor(() => expect(formIsOpen()).toBe(false));
    await settle();
    expect(window.location.pathname).toBe("/review");
    expect(screen.getByRole("heading", { name: "빵" })).toBeVisible();
    expect(screen.getByRole("button", { name: /^Good/ })).toBeEnabled();
    expect(screen.queryByRole("dialog")).toBeNull();
    await back();
    expect(window.location.pathname).toBe("/");
  }

  const ways = [["Back", byBack, "Leave"], ["the arrow", arrow, "Discard changes"], ["Cancel", cancel, "Discard changes"]] as const;

  it.each(ways)("%s closes it at once without new text", async (_, close) => {
    const { user } = await openForm();
    await close(user);
    await isBackInTheRound();
  });

  it.each(ways)("%s asks when there is new text", async (_, close, yes) => {
    const { asked, user } = await openForm({ text: " more" });
    await close(user);
    await question();
    await settle();
    await press(user, "Keep editing");
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(field()).toHaveValue("meaning 0 more");

    await close(user);
    await question();
    await settle();
    await press(user, yes);
    await isBackInTheRound();
    expect(asked("review/updateCardDetails")).toEqual([]);
  });

  it("opens again after it was closed, without a question and without the old text", async () => {
    const { user } = await openForm({ text: " more" });
    await cancel(user);
    await press(user, "Discard changes");
    await waitFor(() => expect(formIsOpen()).toBe(false));
    await press(user, "Edit card");
    await settle();
    expect(field()).toHaveValue("meaning 0");
    expect(screen.queryByRole("dialog")).toBeNull();
    await back();
    await isBackInTheRound();
  });

  it("'Save card' leaves no empty step", async () => {
    const { user } = await openForm({ text: " more" });
    await press(user, "Save card");
    await screen.findByText("meaning 0 more");
    await isBackInTheRound();
  });

  it("two quick taps on the arrow close only the form", async () => {
    await openForm();
    const button = screen.getAllByRole("button", { name: "Edit card", hidden: true })[0]!;
    act(() => {
      button.click();
      button.click();
    });
    await isBackInTheRound();
  });

  it("Forward to a closed form changes nothing", async () => {
    await openForm();
    await back();
    await act(async () => window.history.forward());
    await settle();
    expect(formIsOpen()).toBe(false);
    await isBackInTheRound();
  });

  it("a card that is gone: Back asks, and then the next card opens", async () => {
    const { take, user } = await openForm({ text: " more", roundSize: 3, change: { "review/updateCardDetails": () => new Refusal(404, "This card is not there any more.") } });
    take("c0");
    await press(user, "Save card");
    await screen.findByText("This card is not there any more.");
    await settle();
    expect(field()).toHaveValue("meaning 0 more");
    await back();
    await question();
    await press(user, "Leave");
    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    await settle();
    expect(window.location.pathname).toBe("/review");
  });

  it("a login that ended: the form stays, and the login page opens after 'Discard changes'", async () => {
    const { openedPages, user } = await openForm({ text: " more", change: { "review/updateCardDetails": () => loginEnded } });
    await press(user, "Save card");
    await screen.findByText(/Your login ended/);
    await cancel(user);
    await question();
    expect(openedPages).toEqual([]);
    await press(user, "Discard changes");
    await waitFor(() => expect(openedPages).toEqual(["/login?to=%2Freview"]));
  });

  it("'Stop for now' above the form asks once, and opens Today", async () => {
    const { user } = await openForm({ text: " more" });
    await press(user, "Stop for now");
    await question();
    await press(user, "Discard changes");
    await at("/");
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    await back();
    expect(window.location.pathname).toBe("/settings");
  });

  it("'Stop for now' above the form, when the round was opened by its address", async () => {
    const { user } = await openSona("/review");
    await press(user, /^Show the meaning/);
    await press(user, "Edit card");
    await user.type(field(), " more");
    await press(user, "Stop for now");
    await press(user, "Discard changes");
    await at("/");
    await settle();
    expect(screen.queryByRole("dialog")).toBeNull();
    await back();
    expect(window.location.pathname).toBe("/settings");
  });
});
