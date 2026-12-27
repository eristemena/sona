// @vitest-environment jsdom

import { cleanup, fireEvent, screen } from "@testing-library/react";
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
const answerFor = (lines: string[]) => lines.map((korean) => ({ blockId: `b-${korean}`, korean, text: `English ${korean.length}` }));
const english = (korean: string) => `English ${korean.length}`;
const button = () => screen.queryByRole("button", { name: "Meaning" });
async function openLine(options: Parameters<typeof openListen>[0]) {
  const page = await openListen(options);
  await page.hearFirst();
  await page.press("Show the line");
  return page;
}

describe("the English of the line", () => {
  it("is there without a tap when it is saved", async () => {
    const page = await openLine({ rounds: [roundOf([buildLine(KOREAN[0]!, { translation: "It is windy." })])] });
    expect(screen.getByText("It is windy.")).toBeVisible();
    expect(button()).toBeNull();
    expect(page.asked("reading/ensureLineText")).toHaveLength(0);
  });

  it("has no breakdown, also not with the key B", async () => {
    const page = await openLine({ rounds: [roundOf([buildLine(KOREAN[0]!, { translation: "It is windy." })])] });
    expect(screen.queryByRole("button", { name: /Break it down/ })).toBeNull();
    fireEvent.keyDown(document.body, { key: "b" });
    await wait(0);
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(0);
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("comes after a tap, also for the other lines of the lesson", async () => {
    const page = await openLine({ ...TWO, change: { "reading/ensureLineText": () => answerFor(KOREAN.slice(0, 2)) } });
    expect(page.asked("reading/ensureLineText")).toHaveLength(0);
    await page.press("Meaning");
    expect(page.asked("reading/ensureLineText").map(({ input }) => input)).toEqual([{ blockId: `b-${KOREAN[0]}`, language: "en" }]);
    expect(screen.getByText(english(KOREAN[0]!))).toBeVisible();
    expect(page.main()).toHaveFocus();
    await wait(500);
    await page.press(/^Next line/);
    expect(document.body.textContent).not.toContain("English");
    await page.end();
    await page.press("Show the line");
    expect(screen.getByText(english(KOREAN[1]!))).toBeVisible();
    expect(page.asked("reading/ensureLineText")).toHaveLength(1);
  });

  it("says that it waits, and why it does not come", async () => {
    let answer = (_value: unknown) => {};
    const page = await openLine({ ...TWO, change: { "reading/ensureLineText": () => new Promise((resolve) => (answer = resolve)) } });
    await page.press("Meaning");
    expect(button()).toBeNull();
    await wait(600);
    expect(screen.getByText("Claude writes the meaning of each line.")).toBeVisible();
    answer(new Refusal(429, "You reached the limit."));
    await wait(0);
    expect(screen.getByRole("alert")).toHaveTextContent("You reached the limit.");
    page.answers["reading/ensureLineText"] = () => answerFor([KOREAN[0]!]);
    await page.press("Try again");
    expect(screen.getByText(english(KOREAN[0]!))).toBeVisible();
    expect(page.main()).toHaveFocus();
  });

  it("does not offer to load the page again for a changed line", async () => {
    const page = await openLine({
      ...TWO,
      change: { "reading/ensureLineText": () => [{ blockId: `b-${KOREAN[0]}`, korean: "새 문장이에요.", text: "A new one." }] },
    });
    await page.press("Meaning");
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
