// @vitest-environment jsdom

import { act, cleanup, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCard } from "../setup/review-cards.js";
import { roleOf } from "../setup/links.js";

const WORDS = ["빵", "물", "집", "문"];

/** Milliseconds that pass at once. */
let later = 0;
beforeEach(() => {
  later = 0;
  const real = performance.now.bind(performance);
  vi.spyOn(performance, "now").mockImplementation(() => real() + later);
});
afterEach(() => {
  cleanup();
  endPretendServer();
});

async function openRound(count: number, roundSize = 5) {
  const review = reviewAnswers(WORDS.slice(0, count).map((word, index) => reviewCard(`c${index}`, word, `meaning ${index}`)), roundSize);
  const server = libraryServer([libraryLesson("lesson:1", "At the bakery")], review.answers);
  pretendWindow({ isPhone: true });
  openAddress("/review");
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await screen.findByRole("heading", { name: "빵" });
  const known = () => server.asked("review/markKnownWord").length;
  return { ...review, ...server, known };
}

const button = (name: string | RegExp) => screen.getAllByRole(roleOf(name), { name })[0]!;
/** The buttons stand at the same place of a phone, so a double tap hits both. */
const tap = (name: string | RegExp, clientX = 200, clientY = 780) => fireEvent.click(button(name), { detail: 1, clientX, clientY });
const word = (name: string) => screen.findByRole("heading", { name });
const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

describe("the second tap of a double tap", () => {
  it.each([0, 90, 300, 650])("on 'Show the meaning' does not rate the card, %i ms later", async (gap) => {
    const { saved } = await openRound(3);
    tap(/^Show the meaning/);
    later += gap;
    tap(/^Good/, 212, 771);
    await settle();
    expect(saved).toEqual([]);
    expect(screen.getByText("meaning 0")).toBeVisible();
    expect(button(/^Good/)).toBeEnabled();
  });

  it("counts again after 0.7 seconds, and a tap in between does not start the time again", async () => {
    const { saved } = await openRound(3);
    tap(/^Show the meaning/);
    later += 600;
    tap(/^Good/);
    await settle();
    expect(saved).toEqual([]);
    later += 110;
    tap(/^Good/);
    await word("물");
    expect(saved).toHaveLength(1);
  });

  it("on a rating does not open the next answer", async () => {
    await openRound(3);
    tap(/^Show the meaning/);
    later += 1000;
    tap(/^Good/);
    await word("물");
    tap(/^Show the meaning/);
    expect(screen.queryByText("meaning 1")).toBeNull();
    later += 710;
    tap(/^Show the meaning/);
    expect(screen.getByText("meaning 1")).toBeVisible();
  });

  it("starts its time when the new card is there, also when the server is slow", async () => {
    const { answers } = await openRound(3);
    const rate = answers["review/submitRating"]!;
    let finish = () => {};
    answers["review/submitRating"] = (input) => new Promise((resolve) => (finish = () => resolve(rate(input))));
    tap(/^Show the meaning/);
    later += 1000;
    tap(/^Good/);
    await waitFor(() => expect(button(/^Good/)).toBeDisabled());
    later += 2000;
    finish();
    await word("물");
    tap(/^Show the meaning/);
    expect(screen.queryByText("meaning 1")).toBeNull();
  });

  it("on 'I know this word' does not mark the next card", async () => {
    const { known } = await openRound(3);
    tap("I know this word", 330, 690);
    await word("물");
    tap("I know this word", 330, 690);
    await settle();
    expect(known()).toBe(1);
    expect(screen.getByRole("heading", { name: "물" })).toBeVisible();
  });

  it("on the last rating presses nothing on the end page, and nothing in the menu", async () => {
    await openRound(3, 1);
    tap(/^Show the meaning/);
    later += 1000;
    tap(/^Good/);
    await screen.findByText("One word done.");
    for (const name of ["Library", "1 more word", "Done for today"]) {
      tap(name);
    }
    await settle();
    expect(screen.getByText("One word done.")).toBeVisible();
    expect(window.location.pathname).toBe("/review");
    later += 710;
    tap("Library");
    await waitFor(() => expect(window.location.pathname).toBe("/library"));
  });

  it("on 'I know this word' of the last card does not take it back", async () => {
    const { asked } = await openRound(1);
    tap("I know this word");
    await screen.findByText("No words to review now.");
    tap("Undo");
    await settle();
    expect(asked("review/clearKnownWord")).toEqual([]);
    expect(screen.getByText("No words to review now.")).toBeVisible();
  });

  it("on '1 more word' does not open the first answer", async () => {
    await openRound(3, 1);
    tap(/^Show the meaning/);
    later += 1000;
    tap(/^Good/);
    await screen.findByText("One word done.");
    later += 1000;
    tap("1 more word");
    await word("물");
    tap(/^Show the meaning/);
    expect(screen.queryByText("meaning 1")).toBeNull();
  });

  it("on 'Cancel' in Edit card does not rate the card", async () => {
    const { saved } = await openRound(3);
    tap(/^Show the meaning/);
    later += 1000;
    tap("Edit card");
    later += 1000;
    tap("Cancel");
    await waitFor(() => expect(screen.queryByLabelText("Meaning")).toBeNull());
    tap(/^Good/);
    await settle();
    expect(saved).toEqual([]);
  });
});

describe("what works at once", () => {
  it("a tap at another place", async () => {
    const { saved } = await openRound(3);
    tap(/^Show the meaning/, 60);
    tap(/^Good/, 250);
    await word("물");
    expect(saved).toHaveLength(1);
  });

  it("two quick taps at that other place", async () => {
    await openRound(3);
    tap(/^Show the meaning/, 200, 780);
    const presses = vi.fn();
    const voice = screen.getByRole("main").appendChild(document.createElement("button"));
    voice.addEventListener("click", presses);
    for (const _ of [1, 2]) {
      fireEvent.click(voice, { detail: 1, clientX: 60, clientY: 300 });
    }
    expect(presses).toHaveBeenCalledTimes(2);
  });

  it("the keys: space and then 3, and Enter on a button", async () => {
    const { saved } = await openRound(3);
    fireEvent.keyDown(document.body, { key: " " });
    fireEvent.keyDown(document.body, { key: "3" });
    await word("물");
    fireEvent.keyDown(document.body, { key: " " });
    // A browser makes a click without a place of it.
    fireEvent.click(button(/^Hard/), { detail: 0 });
    await word("집");
    expect(saved.map(({ rating }) => rating)).toEqual(["good", "hard"]);
  });

  it("a click after a key, also at the place of the click before", async () => {
    const { saved } = await openRound(3);
    tap(/^Show the meaning/);
    later += 1000;
    tap(/^Good/);
    await word("물");
    later += 1000;
    fireEvent.keyDown(document.body, { key: " " });
    tap(/^Good/);
    await word("집");
    expect(saved).toHaveLength(2);
  });
});

it("the second click of a mouse does not move the focus to a rating, so space cannot press it", async () => {
  await openRound(3);
  tap(/^Show the meaning/);
  const down = createEvent.mouseDown(button(/^Good/), { detail: 2, clientX: 200, clientY: 780 });
  fireEvent(button(/^Good/), down);
  expect(down.defaultPrevented).toBe(true);
});
