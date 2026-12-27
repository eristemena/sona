// @vitest-environment jsdom

import { act, cleanup, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { KOREAN, openListen, roundOf, type ListenPage } from "../setup/listen-page.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const menu = () => screen.queryByRole("navigation", { name: "Main menu" });
/** Plays the round to its end. */
async function finish(page: ListenPage, lines: number) {
  await page.hearFirst();
  for (let line = 1; line < lines; line += 1) {
    await page.showAndGoOn(/^Next line/);
    await page.end();
  }
  await page.showAndGoOn(/^Finish/);
}

describe("a round", () => {
  it("says which line it is, and has Finish on the last one", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 3))] });
    expect(screen.getByText("line 1 of 3")).toBeInTheDocument();
    expect(menu()).toBeNull();
    await page.hearFirst();
    await page.showAndGoOn(/^Next line/);
    expect(screen.getByText("line 2 of 3")).toBeInTheDocument();
    expect(page.plays(KOREAN[1]!)).toBe(true);
    await page.end();
    await page.showAndGoOn(/^Next line/);
    await page.end();
    await page.press("Show the line");
    expect(screen.queryByRole("button", { name: /^Next line/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Finish/ })).toBeVisible();
  });

  it.each([
    [5, 5, "Five lines done.", "5 more lines"],
    [3, 3, "Three lines done.", "3 more lines"],
    [1, 1, "One line done.", "1 more line"],
  ])("ends after %i lines", async (lines, more, title, button) => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, lines), more)] });
    await finish(page, lines);
    const heading = screen.getByRole("heading", { level: 1, name: title });
    expect(heading).toHaveFocus();
    expect(document.querySelectorAll("i.aspect-square")).toHaveLength(lines);
    expect(screen.getByText("Stop here, or hear some more.")).toBeVisible();
    expect(screen.getByRole("button", { name: button })).toBeVisible();
    expect(document.querySelector("main")!.textContent).not.toMatch(/study day|hint|right|correct|good/i);
    // The menu is back, on Today, with the number of cards.
    expect(within(menu()!).getByRole("button", { name: "Today" })).toHaveAttribute("aria-current", "page");
    expect(within(menu()!).getByRole("button", { name: /^Review/ })).toHaveTextContent("Review1");
    expect(page.asked("listen/ensureClip")).toHaveLength(0);
    await page.press("Back to Today");
    expect(window.location.pathname).toBe("/");
  });

  it("goes on with other lines, and waits for a tap then", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 2), 2), roundOf(KOREAN.slice(2, 4), 0)] });
    await finish(page, 2);
    const plays = page.media.play.mock.calls.length;
    await page.press("2 more lines");
    expect(page.asked("listen/getRound").map(({ input }) => input)).toEqual([
      { without: [], language: "chosen" },
      { without: KOREAN.slice(0, 2).map((korean) => `b-${korean}`), language: "chosen" },
    ]);
    expect(page.media.play.mock.calls).toHaveLength(plays);
    expect(screen.getByRole("button", { name: /^Play the line/ })).toHaveFocus();
    expect(menu()).toBeNull();
    await finish(page, 2);
    expect(screen.queryByRole("button", { name: /more line/ })).toBeNull();
    expect(screen.queryByText("Stop here, or hear some more.")).toBeNull();
    expect(screen.getByRole("button", { name: "Back to Today" })).toBeVisible();
  });

  it("says why the next round does not come, and what to do when no line is left", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 1), 1)] });
    await finish(page, 1);
    const { "listen/getRound": round } = page.answers;
    page.answers["listen/getRound"] = () => new Refusal(500, "Something went wrong in Sona.");
    await page.press("1 more line");
    expect(screen.getByRole("alert")).toHaveTextContent("The lines could not be loaded.");
    page.answers["listen/getRound"] = round!;
    await page.press("1 more line");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("button", { name: /more line/ })).toBeNull();
    expect(screen.getByRole("heading", { name: "One line done." })).toBeVisible();
  });

  it("has a page without a line", async () => {
    const page = await openListen({ rounds: [] });
    expect(screen.getByRole("heading", { level: 1, name: "No lines to build yet." })).toHaveFocus();
    expect(screen.getByText("Play a lesson first. Its lines come here.")).toBeVisible();
    expect(within(menu()!).getByRole("button", { name: "Today" })).toHaveAttribute("aria-current", "page");
    expect(within(menu()!).getByRole("button", { name: /^Review/ })).toHaveTextContent("Review1");
    await page.press("Back to Today");
    expect(window.location.pathname).toBe("/");
  });

  it("can be loaded again", async () => {
    const page = await openListen({ change: { "listen/getRound": () => new TypeError("Failed to fetch") } });
    expect(screen.getByRole("alert")).toBeVisible();
    expect(menu()).not.toBeNull();
    page.answers["listen/getRound"] = () => roundOf(KOREAN);
    await page.press("Try again");
    expect(screen.getByRole("button", { name: /^Play the line/ })).toHaveFocus();
  });

  it("is left with one tap, and the voice stops", async () => {
    const page = await openListen({ address: "/" });
    page.answers["shell/getHomeDashboard"] = page.review.answers["shell/getHomeDashboard"]!;
    act(() => window.history.pushState(null, "", "/listen"));
    act(() => void window.dispatchEvent(new PopStateEvent("popstate", { state: null })));
    await wait(50);
    await page.press("Play the line");
    const audio = page.audio();
    page.media.pause.mockClear();
    await page.press("Stop for now");
    expect(window.location.pathname).toBe("/");
    expect(page.media.pause.mock.contexts).toContain(audio);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("asks nothing from the server while it is built, and writes nothing down", async () => {
    const page = await openListen();
    await finish(page, 5);
    const methods = new Set(page.requests.map(({ method }) => method));
    expect([...methods].filter((method) => /^(listen|reading|settings\/save)/.test(method))).toEqual(["listen/getRound"]);
  });
});
