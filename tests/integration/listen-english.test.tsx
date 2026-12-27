// @vitest-environment jsdom

import { cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { buildLine, KOREAN, openListen, roundOf } from "../setup/listen-page.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const TWO = { rounds: [roundOf(KOREAN.slice(0, 2))] };
const answerFor = (lines: string[]) => lines.map((korean) => ({ blockId: `b-${korean}`, korean, english: `English ${korean.length}` }));
const english = (korean: string) => `English ${korean.length}`;
const button = () => screen.queryByRole("button", { name: "English" });
async function openLine(options: Parameters<typeof openListen>[0]) {
  const page = await openListen(options);
  await page.hearFirst();
  await page.press("Show the line");
  return page;
}

describe("the English of the line", () => {
  it("is there without a tap when it is saved", async () => {
    const page = await openLine({ rounds: [roundOf([buildLine(KOREAN[0]!, { english: "It is windy." })])] });
    expect(screen.getByText("It is windy.")).toBeVisible();
    expect(button()).toBeNull();
    expect(page.asked("reading/ensureLineEnglish")).toHaveLength(0);
  });

  it("comes after a tap, also for the other lines of the lesson", async () => {
    const page = await openLine({ ...TWO, change: { "reading/ensureLineEnglish": () => answerFor(KOREAN.slice(0, 2)) } });
    expect(page.asked("reading/ensureLineEnglish")).toHaveLength(0);
    await page.press("English");
    expect(page.asked("reading/ensureLineEnglish").map(({ input }) => input)).toEqual([`b-${KOREAN[0]}`]);
    expect(screen.getByText(english(KOREAN[0]!))).toBeVisible();
    expect(page.main()).toHaveFocus();
    await wait(500);
    await page.press(/^Next line/);
    expect(document.body.textContent).not.toContain("English");
    await page.end();
    await page.press("Show the line");
    expect(screen.getByText(english(KOREAN[1]!))).toBeVisible();
    expect(page.asked("reading/ensureLineEnglish")).toHaveLength(1);
  });

  it("says that it waits, and why it does not come", async () => {
    let answer = (_value: unknown) => {};
    const page = await openLine({ ...TWO, change: { "reading/ensureLineEnglish": () => new Promise((resolve) => (answer = resolve)) } });
    await page.press("English");
    expect(button()).toBeNull();
    await wait(600);
    expect(screen.getByText("Claude writes the English of this lesson.")).toBeVisible();
    answer(new Refusal(429, "You reached the limit."));
    await wait(0);
    expect(screen.getByRole("alert")).toHaveTextContent("You reached the limit.");
    page.answers["reading/ensureLineEnglish"] = () => answerFor([KOREAN[0]!]);
    await page.press("Try again");
    expect(screen.getByText(english(KOREAN[0]!))).toBeVisible();
    expect(page.main()).toHaveFocus();
  });

  it("does not offer to load the page again for a changed line", async () => {
    const page = await openLine({
      ...TWO,
      change: { "reading/ensureLineEnglish": () => [{ blockId: `b-${KOREAN[0]}`, korean: "새 문장이에요.", english: "A new one." }] },
    });
    await page.press("English");
    expect(screen.getByRole("alert")).toHaveTextContent("This line was changed.");
    expect(screen.queryByRole("button", { name: /Reload|Try again/ })).toBeNull();
    expect(document.body.textContent).not.toContain("A new one.");
  });

  it("stands with a link to the lesson, which opens at the saved place", async () => {
    const page = await openLine(TWO);
    const link = screen.getByRole("link", { name: "At the bakery" });
    expect(link).toHaveAttribute("href", "/lessons/1");
    page.requests.length = 0;
    await page.user.click(link);
    await wait(50);
    expect(window.location.pathname).toBe("/lessons/1");
    expect(document.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2");
    expect(page.requests.filter(({ method }) => /save|flush/.test(method))).toEqual([]);
  });
});
