// @vitest-environment jsdom

import { cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { away, comeBack, dueCards, endAway, goAway, MINUTE, openApp, wait } from "../setup/away.js";
import { libraryLesson } from "../setup/library.js";
import { openBuild } from "../setup/build-page.js";
import { KOREAN, openListen, roundOf } from "../setup/listen-page.js";
import { endPretendServer, loginEnded } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const heading = (name: string | RegExp) => screen.findByRole("heading", { name });
const NIGHT = 20 * 60 * MINUTE;
const unreachable = () => new TypeError("Failed to fetch");

describe("Today", () => {
  it("has the cards and the date of today the next morning, without a tap", async () => {
    const { asked, review } = await openApp("/", { cards: 1 });
    await heading("빵");
    expect(screen.getAllByText("Friday 25 December").length).toBeGreaterThan(0);

    review.take("c0");
    review.giveBack(dueCards(2)[1]!);
    await away(NIGHT);

    await heading("물");
    expect(screen.queryByRole("heading", { name: "빵" })).toBeNull();
    expect(screen.getAllByText("Saturday 26 December").length).toBeGreaterThan(0);
    expect(screen.queryByText("Friday 25 December")).toBeNull();
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("gets fresh numbers after 5 minutes, and not after 4", async () => {
    const { asked } = await openApp("/");
    await heading("빵");
    await away(4 * MINUTE);
    expect(asked("shell/getHomeDashboard")).toHaveLength(1);
    // The version and the login are asked each time, with one small request.
    expect(asked("settings/getThemePreference")).toHaveLength(1);
    await away(5 * MINUTE);
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("gets them after one minute too, when that minute was midnight", async () => {
    const { asked } = await openApp("/");
    vi.setSystemTime(new Date("2026-12-25T23:59:30Z"));
    await away(MINUTE);
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("keeps the old page until the new numbers are there", async () => {
    let answer = (_value: unknown) => {};
    const { answers } = await openApp("/", { cards: 1 });
    await heading("빵");
    const button = screen.getByRole("button", { name: /Show the meaning/ });
    button.focus();

    const dashboard = answers["shell/getHomeDashboard"]!;
    answers["shell/getHomeDashboard"] = () => new Promise((resolve) => (answer = resolve));
    await away(NIGHT);
    expect(screen.getByRole("heading", { name: "빵" })).toBeVisible();

    answer(dashboard(null));
    await wait(50);
    expect(button).toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("tries once more after 3 seconds, because the Wi-Fi needs a moment", async () => {
    const { answers, asked } = await openApp("/");
    await heading("빵");
    answers["settings/getThemePreference"] = unreachable;
    await away(NIGHT);
    expect(screen.queryByRole("alert")).toBeNull();

    answers["settings/getThemePreference"] = () => "system";
    await wait(2900);
    expect(asked("shell/getHomeDashboard")).toHaveLength(1);
    await wait(200);
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when the second try fails too", async () => {
    const { answers } = await openApp("/");
    await heading("빵");
    answers["settings/getThemePreference"] = unreachable;
    answers["shell/getHomeDashboard"] = unreachable;
    await away(NIGHT);
    await wait(3100);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeVisible();
  });

  it("does not wait for ever when the connection is dead", async () => {
    const { answers, asked } = await openApp("/");
    await heading("빵");
    answers["settings/getThemePreference"] = () => new Promise(() => undefined);
    await away(NIGHT);
    answers["settings/getThemePreference"] = () => "system";
    await wait(8100);
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("does not forget the long time when Sona is hidden again at once", async () => {
    const { answers, asked } = await openApp("/");
    await heading("빵");
    answers["settings/getThemePreference"] = unreachable;
    await away(NIGHT);
    await goAway();
    await wait(3100);
    expect(asked("shell/getHomeDashboard")).toHaveLength(1);

    answers["settings/getThemePreference"] = () => "system";
    await comeBack();
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("opens the login page when the login ended", async () => {
    const { answers, asked, openedPages } = await openApp("/");
    answers["settings/getThemePreference"] = () => loginEnded;
    await away(NIGHT);
    expect(openedPages).toEqual(["/login"]);
    expect(asked("shell/getHomeDashboard")).toHaveLength(1);
  });
});

describe("the other pages with numbers", () => {
  it("the Library shows the lessons of now, and the menu the cards of now", async () => {
    const { list, review } = await openApp("/library", { cards: 1 });
    const row = await screen.findByRole("button", { name: "Open At the bakery" });
    row.focus();
    await waitFor(() => expect(screen.getByRole("button", { name: /^Review/ })).toHaveTextContent("Review1"));

    list.lessons = [...list.lessons, libraryLesson("lesson:3", "A new one")];
    review.giveBack(dueCards(2)[1]!);
    await away(NIGHT);

    expect(await screen.findByRole("button", { name: "Open A new one" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Open At the bakery" })).toHaveFocus();
    expect(screen.getByRole("button", { name: /^Review/ })).toHaveTextContent("Review2");
  });

  it("the Library is fresh too when Sona came back on Add a lesson", async () => {
    const { list, user } = await openApp("/library/add");
    list.lessons = [libraryLesson("lesson:3", "A new one")];
    await away(NIGHT);
    await user.click(screen.getByRole("button", { name: "Library" }));
    expect(await screen.findByRole("button", { name: "Open A new one" })).toBeVisible();
  });

  it("the end of Review counts the cards again, but does not open a card by itself", async () => {
    const { review, user } = await openApp("/review", { cards: 1 });
    await heading("빵");
    await user.keyboard(" ");
    await user.keyboard("3");
    await screen.findByText("One word done.");
    expect(screen.queryByRole("button", { name: /more word/ })).toBeNull();

    review.giveBack(dueCards(2)[1]!);
    await away(10 * MINUTE);
    expect(await screen.findByRole("button", { name: "1 more word" })).toBeVisible();
    expect(screen.getByText("One word done.")).toBeVisible();
  });

  it("the end of Review of yesterday starts again", async () => {
    const { review, user } = await openApp("/review", { cards: 1 });
    await heading("빵");
    await user.keyboard(" ");
    await user.keyboard("3");
    await screen.findByText("One word done.");

    review.giveBack(dueCards(2)[1]!);
    await away(NIGHT);
    await heading("물");
  });

  it("the page without cards gets a card when one is due", async () => {
    const { review } = await openApp("/review", { cards: 0 });
    await heading("No words to review now.");
    review.giveBack(dueCards(1)[0]!);
    await away(10 * MINUTE);
    await heading("빵");
  });
});

describe("what the learner is doing stays", () => {
  it("a round is at the same card, with its answer open", async () => {
    const { answers, asked, review, user } = await openApp("/review", { cards: 3 });
    await heading("빵");
    await user.keyboard(" ");
    await user.keyboard("3");
    await heading("물");
    await user.keyboard(" ");
    await screen.findByText("meaning 1");
    const loads = asked("review/getQueue").length;

    answers["review/getQueue"] = () => ({ generatedAt: 9, dueCount: 1, roundSize: 5, cards: [dueCards(6)[5]!] });
    review.take("c1");
    await away(NIGHT);
    expect(asked("review/getQueue")).toHaveLength(loads);
    expect(screen.getByText("card 2 of 3")).toBeVisible();
    expect(screen.getByText("meaning 1")).toBeVisible();
  });

  it("a round of lines is at the same line, with its words on the paper", async () => {
    const page = await openListen();
    await page.hearFirst();
    await page.press("Next word");
    await page.user.click(page.tray()[0]!);
    const placed = page.placed();
    await away(NIGHT);
    expect(page.asked("listen/getRound")).toHaveLength(1);
    expect(page.placed()).toEqual(placed);
    expect(screen.getByText("line 1 of 5")).toBeInTheDocument();
  });

  it("a round of meanings stays, with its pieces", async () => {
    const page = await openBuild();
    await page.tap("역", "에서");
    await page.choose("샀어요");
    await away(NIGHT);
    expect(page.asked("build/getRound")).toHaveLength(1);
    expect(page.placed()).toEqual(["역", "에서"]);
    expect(document.querySelector<HTMLElement>("[data-verb]")!.dataset.verb).toBe("샀어요");
  });

  it("the end of a round of lines stays, with a fresh number after Review", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 1))] });
    await page.hearFirst();
    await page.showAndGoOn(/^Finish/);
    expect(screen.getByRole("button", { name: /^Review/ })).toHaveTextContent("Review1");
    page.review.take("c0");
    await away(10 * MINUTE);
    expect(screen.getByRole("button", { name: /^Review/ })).toHaveTextContent(/^Review$/);
    expect(screen.getByText("One line done.")).toBeVisible();
  });

  it("a lesson is at the same line", async () => {
    const { asked, container } = await openApp("/lessons/1");
    await waitFor(() => expect(container.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2"));
    await away(NIGHT);
    expect(container.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2");
    expect(asked("reading/getReadingSession")).toHaveLength(1);
    expect(asked("content/listLibraryItems")).toHaveLength(1);
  });

  it("new text in Edit lesson is still there", async () => {
    const { user } = await openApp("/lessons/1/edit");
    const title = await screen.findByRole("textbox", { name: "Title" });
    await user.type(title, " and more");
    await away(NIGHT);
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("At the bakery and more");
  });
});
