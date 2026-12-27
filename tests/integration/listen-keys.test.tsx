// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { splitWords } from "../../packages/domain/src/content/build-line.js";
import { endAway, wait } from "../setup/away.js";
import { KOREAN, openListen, roundOf, type ListenPage } from "../setup/listen-page.js";
import { endPretendServer } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const TEN = "제 친구는 요즘 학교 앞 카페에서 아르바이트하는 날이 아주 많아요.";
const keys = async (page: ListenPage, text: string) => {
  await page.user.keyboard(text);
  await wait(0);
};
const words = () => [...document.querySelectorAll<HTMLElement>("[data-tray]")].map((one) => one.dataset.word!);
/** The key of a word. */
const keyOf = (text: string) => String((words().indexOf(text) + 1) % 10);
const focused = () => document.activeElement as HTMLElement;
const open = async (korean = KOREAN[1]!) => {
  const page = await openListen({ rounds: [roundOf([korean])] });
  await page.hearFirst();
  return page;
};

describe("the keys", () => {
  it("play a whole round", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN)] });
    for (const [index, korean] of KOREAN.entries()) {
      if (index === 0) await keys(page, "{Enter}");
      await page.end();
      for (const { text } of splitWords(korean)) await keys(page, keyOf(text));
      await keys(page, "{Enter}");
      expect(page.message()).toBe("This is the line.");
      await wait(500);
      await keys(page, "{Enter}");
    }
    expect(screen.getByRole("heading", { name: "Five lines done." })).toBeVisible();
  });

  it("have 0 for the tenth word, and nothing for a word that is placed", async () => {
    const page = await open(TEN);
    const [first, tenth] = [words()[0], words()[9]];
    await keys(page, "0");
    await keys(page, "01");
    expect(page.placed()).toEqual([tenth, first]);
  });

  it("take back the last word in time, not one that stays", async () => {
    const page = await open();
    const [one, two] = splitWords(KOREAN[1]!).map(({ text }) => text);
    await page.press("Next word");
    await keys(page, keyOf(two!));
    await keys(page, "{Backspace}");
    expect(page.placed()).toEqual([one]);
    await keys(page, "{Backspace}");
    expect(page.placed()).toEqual([one]);
  });

  it.each(["a word", "a placed word", "the voice button", "the page"])("Enter is the large button, from %s", async (place) => {
    const page = await open();
    const plays = page.media.play.mock.calls.length;
    await page.user.click(page.tray()[0]!);
    const placed = page.placed();
    const element =
      place === "a word"
        ? page.tray()[0]
        : place === "a placed word"
          ? document.querySelector<HTMLElement>("button[data-place]")
          : place === "the voice button"
            ? page.voice()
            : null;
    act(() => (element ? element.focus() : focused().blur()));
    // Check is still grey, so nothing happens.
    await keys(page, "{Enter}");
    expect(page.placed()).toEqual(placed);
    expect(page.media.play.mock.calls).toHaveLength(plays);
    while (page.tray().length > 0) await page.user.click(page.tray()[0]!);
    act(() => (element?.isConnected ? element.focus() : undefined));
    await keys(page, "{Enter}");
    expect(page.message()).toContain("Not the order of the voice yet.");
  });

  it("Enter presses every other button and the link itself", async () => {
    const page = await open();
    act(() => screen.getByRole("button", { name: "Next word" }).focus());
    await keys(page, "{Enter}");
    expect(page.placed()).toHaveLength(1);
    act(() => screen.getByRole("button", { name: "Show the line" }).focus());
    await keys(page, "{Enter}");
    await wait(500);
    act(() => screen.getByRole("link", { name: "At the bakery" }).focus());
    expect(fireEvent.keyDown(focused(), { key: "Enter" })).toBe(true);
    expect(page.message()).toBe("This is the line.");
  });

  it.each([{ key: "h" }, { key: "H" }, { key: "ㅗ" }, { key: "Process", code: "KeyH" }])("%j is the voice button", async (key) => {
    const page = await open();
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.voice()).toHaveAccessibleName(/Pause/);
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.voice()).not.toHaveAccessibleName(/Pause/);
  });

  it("do nothing when they are held, or with Ctrl, Cmd or Alt", async () => {
    const page = await open();
    for (const change of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      fireEvent.keyDown(document.body, { key: "1", ...change });
      fireEvent.keyDown(document.body, { key: "h", ...change });
    }
    expect(page.placed()).toEqual([]);
    expect(page.voice()).not.toHaveAccessibleName(/Pause/);
    // A held Enter would press the button with the focus again and again.
    act(() => page.main().focus());
    expect(fireEvent.keyDown(page.main(), { key: "Enter", repeat: true })).toBe(false);
  });
});

describe("the focus", () => {
  it("goes to the next word, and after the last one to Check", async () => {
    const page = await open();
    act(() => page.tray()[1]!.focus());
    for (const next of [2, 3, 0]) {
      await keys(page, " ");
      expect(focused().dataset.tray).toBe(String(next));
    }
    await keys(page, " ");
    expect(focused()).toBe(page.main());
  });

  it("goes back with a word", async () => {
    const page = await open();
    await keys(page, "3");
    act(() => document.querySelector<HTMLElement>("button[data-place]")!.focus());
    await keys(page, " ");
    expect(focused().dataset.tray).toBe("2");
  });

  it("is never lost by Check, Backspace or Next word", async () => {
    const page = await open();
    const right = splitWords(KOREAN[1]!).map(({ text }) => text);
    const placedButton = (text: string) =>
      [...document.querySelectorAll<HTMLElement>("button[data-place]")].find((one) => one.dataset.place === text)!;
    for (const index of [0, 2, 1, 3]) await keys(page, keyOf(right[index]!));
    act(() => placedButton(right[2]!).focus());
    await keys(page, "{Enter}");
    expect(focused().dataset.word).toBe(right[2]);

    await keys(page, keyOf(right[1]!));
    act(() => placedButton(right[1]!).focus());
    await keys(page, "{Backspace}");
    expect(focused().dataset.word).toBe(right[1]);

    // The word is written then, and no button any more.
    await keys(page, keyOf(right[1]!));
    act(() => placedButton(right[1]!).focus());
    fireEvent.click(screen.getByRole("button", { name: "Next word" }));
    await keys(page, keyOf(right[2]!));
    expect(focused()).toBe(page.main());
  });

  it("is on the large button with the line, and on the voice on the next one", async () => {
    const page = await openListen();
    expect(focused()).toBe(page.main());
    await page.press("Play the line");
    expect(focused()).toBe(page.voice());
    await page.end();
    expect(focused()).toBe(page.voice());
    await page.press("Show the line");
    expect(focused()).toBe(page.main());
    await wait(500);
    await page.press(/^Next line/);
    expect(focused()).toBe(page.voice());
  });
});

describe("what a screen reader gets", () => {
  it("each word in Korean, and its place on the paper", async () => {
    const page = await open();
    const word = page.tray()[0]!;
    const text = word.dataset.word!;
    expect(word).toHaveAccessibleName(text);
    expect(word.querySelector("[lang=ko]")).toHaveTextContent(text);
    await page.user.click(word);
    expect(screen.getByRole("button", { name: new RegExp(`^${text} ?, place 1 of 4$`) })).toBeVisible();
    expect(screen.getAllByRole("status").map((one) => one.textContent)).toContain(`${text}, place 1 of 4`);
  });

  it("the text above the paper, but not while the voice speaks", async () => {
    const page = await openListen();
    const read = () => screen.getAllByRole("status").map((one) => one.textContent).join("|");
    expect(read()).toContain("First you only listen.");
    await page.press("Play the line");
    expect(read()).not.toContain("Listen.");
    await page.end();
    expect(read()).toContain("Put the words in the order of the voice.");
  });
});
