// @vitest-environment jsdom

import { cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { FIVE, lineToBuild, openBuild, roundToBuild, UMBRELLA, type BuildPage } from "../setup/build-page.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const WAITING = "Claude prepares your lines.This takes about 20 seconds, once for each line.";
const NO_ANSWER = "Claude does not answer. Try again later.";
const HELP = "These lines need Claude once. Listen and build still works.";
const menu = () => screen.queryByRole("navigation", { name: "Main menu" });
const isToday = () => within(menu()!).getByRole("button", { name: "Today" }).getAttribute("aria-current") === "page";
const rounds = (page: BuildPage) => page.asked("build/getRound").map(({ input }) => input);
const ids = (cases = FIVE) => cases.map((one) => lineToBuild(one).id);
async function finish(page: BuildPage, lines: number) {
  for (let line = 0; line < lines; line += 1) {
    await page.showAndGoOn();
  }
}

describe("a round", () => {
  it("says which line it is, has no menu, and has Finish on the last one", async () => {
    const page = await openBuild({ cases: FIVE.slice(0, 2) });
    expect(rounds(page)).toEqual([{ without: [], language: "chosen" }]);
    expect(screen.getByText("line 1 of 2")).toBeInTheDocument();
    expect(menu()).toBeNull();
    await page.showAndGoOn();
    expect(screen.getByText("line 2 of 2")).toBeInTheDocument();
    await page.press("Show the line");
    expect(page.main()).toHaveAccessibleName(/^Finish/);
  });

  it.each([
    [5, 5, "Five lines done.", "5 more lines"],
    [2, 1, "Two lines done.", "1 more line"],
    [2, null, "Two lines done.", "More lines"],
  ])("ends after %i lines with %s more", async (lines, more, title, button) => {
    const cases = FIVE.slice(0, lines);
    const page = await openBuild({ rounds: [roundToBuild(cases, { more })] });
    await finish(page, lines);
    expect(screen.getByRole("heading", { level: 1, name: title })).toHaveFocus();
    expect(screen.getByText("Stop here, or build some more.")).toBeVisible();
    expect(screen.getByRole("button", { name: button })).toBeVisible();
    expect(document.querySelector("main")!.textContent).not.toMatch(/hint|right|correct|good|\$/i);
    expect(isToday()).toBe(true);
    await page.press("Back to Today");
    expect(window.location.pathname).toBe("/");
  });

  it("ends without a button when there are no more lines", async () => {
    const page = await openBuild({ cases: [UMBRELLA] });
    await finish(page, 1);
    expect(screen.queryByRole("button", { name: /more line/i })).toBeNull();
    expect(screen.queryByText("Stop here, or build some more.")).toBeNull();
  });

  it("goes on with ready lines, without the ones before", async () => {
    const page = await openBuild({ rounds: [roundToBuild(FIVE.slice(0, 2), { more: 2 }), roundToBuild(FIVE.slice(2, 4))] });
    await finish(page, 2);
    await page.press("2 more lines");
    expect(rounds(page)[1]).toEqual({ without: ids(FIVE.slice(0, 2)), language: "chosen" });
    expect(screen.getByText("line 1 of 2")).toBeInTheDocument();
    expect(menu()).toBeNull();
  });

  it("the end stays when ready lines do not load", async () => {
    let isDown = false;
    const page = await openBuild({
      change: { "build/getRound": () => (isDown ? new TypeError("Failed to fetch") : roundToBuild([UMBRELLA], { more: 5 })) },
    });
    await finish(page, 1);
    isDown = true;
    await page.press("5 more lines");
    expect(screen.getByRole("alert")).toHaveTextContent("Sona cannot reach the server.");
    expect(screen.getByRole("button", { name: "5 more lines" })).toBeVisible();
  });
});

describe("Claude prepares the lines", () => {
  it("says it after half a second, also for more lines", async () => {
    let answer = (_: unknown) => {};
    const page = await openBuild({ change: { "build/getRound": () => new Promise((resolve) => (answer = resolve)) } });
    expect(page.message()).toBeNull();
    await wait(500);
    expect(page.message()).toBe(WAITING);
    expect(page.main()).toHaveAccessibleName(/^Check/);
    expect(page.main()).toHaveAttribute("aria-disabled", "true");
    expect(menu()).toBeNull();
    answer(roundToBuild([UMBRELLA], { more: null }));
    await wait(0);
    expect(screen.getByText("line 1 of 1")).toBeInTheDocument();
    await finish(page, 1);
    await page.press("More lines");
    await wait(500);
    expect(page.message()).toBe(WAITING);
    expect(rounds(page)[1]).toMatchObject({ without: ids([UMBRELLA]) });
  });

  it.each([
    [424, NO_ANSWER],
    [429, "You reached the limit for new AI and audio requests. Try again in 20 minutes."],
  ])("does not answer (%i): the reason, and Try again", async (status, reason) => {
    let isDown = true;
    const page = await openBuild({ change: { "build/getRound": () => (isDown ? new Refusal(status, reason) : roundToBuild([UMBRELLA])) } });
    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(screen.getByText(HELP)).toBeVisible();
    expect(menu()).toBeNull();
    isDown = false;
    await page.press(/^Try again/);
    expect(rounds(page)).toHaveLength(2);
    expect(screen.getByText(UMBRELLA.meaning)).toBeVisible();
  });

  it("does not speak about Claude when the server is not there", async () => {
    await openBuild({ change: { "build/getRound": () => new TypeError("Failed to fetch") } });
    expect(screen.getByRole("alert")).toHaveTextContent("Sona cannot reach the server.");
    expect(screen.queryByText(HELP)).toBeNull();
    expect(screen.getByRole("button", { name: /^Try again/ })).toHaveFocus();
  });

  it("keeps the lines of the round before for Try again", async () => {
    let isDown = false;
    const page = await openBuild({
      change: { "build/getRound": () => (isDown ? new Refusal(424, NO_ANSWER) : roundToBuild([UMBRELLA], { more: null })) },
    });
    await finish(page, 1);
    isDown = true;
    await page.press("More lines");
    await page.press(/^Try again/);
    expect(rounds(page).at(-1)).toMatchObject({ without: ids([UMBRELLA]) });
  });

  it("finds no good line: no error, and Try again takes other lines", async () => {
    const page = await openBuild({ rounds: [roundToBuild([], { isNothingGood: true, more: null }), roundToBuild([UMBRELLA])] });
    expect(screen.getByRole("heading", { level: 1, name: "None of these lines fits." })).toHaveFocus();
    expect(screen.getByText("Try again takes other lines.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(isToday()).toBe(true);
    await page.press("Try again");
    expect(screen.getByText(UMBRELLA.meaning)).toBeVisible();
    expect(menu()).toBeNull();
  });
});

it("without a line to use, it says where the lines come from", async () => {
  const page = await openBuild({ rounds: [roundToBuild([])] });
  expect(screen.getByRole("heading", { level: 1, name: "No lines to build yet." })).toHaveFocus();
  expect(screen.getByText("Play a lesson and open its meanings first. Its lines come here.")).toBeVisible();
  expect(isToday()).toBe(true);
  await page.press("Back to Today");
  expect(window.location.pathname).toBe("/");
});

it("the end stays when the other lines are gone", async () => {
  const page = await openBuild({ rounds: [roundToBuild([UMBRELLA], { more: null }), roundToBuild([])] });
  await finish(page, 1);
  await page.press("More lines");
  expect(screen.getByRole("heading", { level: 1, name: "One line done." })).toBeVisible();
  expect(screen.queryByRole("button", { name: "More lines" })).toBeNull();
});

it("Stop for now goes back to Today without a question", async () => {
  const page = await openBuild();
  await page.tap("역");
  await page.press("Stop for now");
  expect(window.location.pathname).toBe("/");
});
