// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { splitWords } from "../../packages/domain/src/content/build-line.js";
import { endAway, wait } from "../setup/away.js";
import { buildLine, KOREAN, openListen, roundOf } from "../setup/listen-page.js";
import { endPretendServer } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const FIRST = "First you only listen. The words come after the voice.";
const LISTEN = "Listen. The words come after the voice.";
const PUT = "Put the words in the order of the voice.";
const LINE = KOREAN[1]!;
const WORDS = splitWords(LINE).map(({ text }) => text);
const one = { rounds: [roundOf([LINE])] };
const yellow = () => [...document.querySelectorAll("[data-spoken]")].map((square) => square.textContent).join("");

describe("one line", () => {
  it("comes without a word, then with its words after the voice, then as it is", async () => {
    const page = await openListen(one);
    expect(page.message()).toBe(FIRST);
    expect(page.tray()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Next word|Show the line|Check/ })).toBeNull();

    await page.press("Play the line");
    expect(page.plays(LINE)).toBe(true);
    expect(page.message()).toBe(LISTEN);
    expect(page.tray()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /Next word|Show the line/ })).toBeNull();

    await page.end();
    expect(page.message()).toBe(PUT);
    expect(page.tray().map((word) => word.dataset.word).sort()).toEqual([...WORDS].sort());
    expect(page.tray().map((word) => word.dataset.word)).not.toEqual(WORDS);

    await page.build(LINE);
    expect(page.placed()).toEqual(WORDS);
    const plays = page.media.play.mock.calls.length;
    await page.press(/^Check/);
    expect(page.message()).toBe("This is the line.");
    expect(document.querySelector(`[data-sentence="${LINE}"]`)).not.toBeNull();
    expect(page.media.play.mock.calls).toHaveLength(plays + 1);
    expect(page.audio().currentTime).toBe(0);
  });

  it("does not show the words after a pause, and goes on at the same place", async () => {
    const page = await openListen(one);
    await page.press("Play the line");
    page.audio().currentTime = 1.2;
    await page.press(/^Pause/);
    expect(page.tray()).toHaveLength(0);
    expect(page.message()).toBe(LISTEN);
    await page.press(/^Play/);
    expect(page.audio().currentTime).toBe(1.2);
    await page.end();
    expect(page.tray()).toHaveLength(4);
  });

  it("is checked only with all words, and says nothing before that", async () => {
    const page = await openListen(one);
    await page.hearFirst();
    const wrong = [...WORDS].reverse();
    for (const word of wrong) {
      expect(page.main()).toHaveAttribute("aria-disabled", "true");
      await page.user.click(page.main());
      expect(page.message()).toBe(PUT);
      await page.user.click(page.wordButton(word));
    }
    expect(page.message()).toBe(PUT);
    expect(page.main()).not.toHaveAttribute("aria-disabled");
  });

  it.each([
    [false, [0, 1, 3, 2], "The first 2 words stay. Hear it again, then go on."],
    [false, [0, 2, 1, 3], "The first word stays. Hear it again, then go on."],
    [false, [3, 1, 2, 0], "Hear it again, then go on."],
    [true, [0, 1, 3, 2], "The first 2 words stay. Hear it again."],
    [true, [0, 2, 1, 3], "The first word stays. Hear it again."],
    [true, [3, 1, 2, 0], "Hear it again."],
  ])("phone %s, order %j: %s", async (isPhone, order, text) => {
    const page = await openListen({ ...one, isPhone });
    await page.hearFirst();
    for (const index of order) {
      await page.user.click(page.wordButton(WORDS[index]!));
    }
    await page.press(/^Check/);
    expect(page.message()).toBe(`Not the order of the voice yet.${text}`);
    const kept = order.findIndex((index, place) => index !== place);
    expect(page.placed()).toEqual(WORDS.slice(0, kept));
    // What stays is no button.
    expect(document.querySelectorAll("button[data-place]")).toHaveLength(0);
    // Two fast taps: the second one finds nothing to check.
    await page.user.click(page.main());
    expect(page.message()).toContain("Not the order");
  });

  it("takes a word back with a tap, and leaves its place free", async () => {
    const page = await openListen(one);
    await page.hearFirst();
    const before = page.tray().map((word) => word.dataset.word);
    await page.build(LINE);
    await page.press(/^문 ?, place 2 of 4$/);
    expect(page.placed()).toEqual([WORDS[0], WORDS[2], WORDS[3]]);
    expect(screen.getByText("place 2 of 4, free")).toBeInTheDocument();
    expect(page.tray().map((word) => word.dataset.word)).toEqual([WORDS[1]]);
    expect([...document.querySelectorAll("[data-tray]")].map((word) => (word as HTMLElement).dataset.word)).toEqual(before);
  });

  it("the same page comes with Show the line, and with Next word when all is right", async () => {
    const page = await openListen(one);
    await page.hearFirst();
    await page.press("Next word");
    expect(page.placed()).toEqual([WORDS[0]]);
    for (let count = 0; count < 3; count += 1) {
      await page.press("Next word");
    }
    // It still waits for Check.
    expect(page.message()).toBe(PUT);
    await page.press("Next word");
    expect(page.message()).toBe("This is the line.");
    cleanup();
    endAway();

    const other = await openListen(one);
    await other.hearFirst();
    await other.press("Show the line");
    expect(other.message()).toBe("This is the line.");
    expect(screen.queryByRole("button", { name: /Next word|Show the line/ })).toBeNull();
  });

  it("has the yellow word only with the line", async () => {
    const page = await openListen(one);
    await page.press("Play the line");
    page.audio().currentTime = 0.7;
    await wait(60);
    expect(yellow()).toBe("");
    await page.end();
    await page.press(/^Hear it again/);
    page.audio().currentTime = 0.7;
    await wait(60);
    expect(yellow()).toBe("");

    await page.press("Show the line");
    page.audio().currentTime = 1.2;
    await wait(60);
    expect(yellow()).toBe("옆에");
    await page.end();
    expect(yellow()).toBe("");
  });

  it("is not skipped by a double tap", async () => {
    const page = await openListen();
    await page.hearFirst();
    await page.build(KOREAN[0]!);
    await page.press(/^Check/);
    await page.press(/^Next line/);
    await wait(300);
    await page.press(/^Next line/);
    expect(page.message()).toBe("This is the line.");
    await wait(250);
    await page.press(/^Next line/);
    expect(page.message()).toBe(LISTEN);
  });
});

it("the paper of each line has the full width", async () => {
  // A browser also tells when an element is gone.
  const measure = new Set<() => void>();
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private tell: () => void) {}
      observe = () => void measure.add(this.tell);
      disconnect = () => void measure.delete(this.tell);
    },
  );
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(function width(this: HTMLElement) {
    return this.isConnected ? 1200 : 0;
  });
  const page = await openListen();
  const width = () => screen.getByRole("group", { name: "Your line" }).style.width;
  await page.hearFirst();
  expect(width()).toBe("1181px");
  await page.showAndGoOn(/^Next line/);
  await page.end();
  act(() => measure.forEach((tell) => tell()));
  expect(width()).toBe("1181px");
});

describe("the answer", () => {
  const secret = buildLine(LINE, { translation: "The umbrella is near the door.", lessonTitle: "Rainy days" });
  /** All that the page has: texts, labels, titles, keys. */
  const everything = () => document.documentElement.outerHTML + document.title + JSON.stringify(navigator.mediaSession ?? null);
  const expectHidden = (hasWords: boolean) => {
    const page = everything();
    for (const part of [LINE, WORDS.join(" "), "“", "umbrella", "Rainy", secret.blockId, "lesson:1"]) {
      expect(page).not.toContain(part);
    }
    expect(document.querySelector("[data-spoken]")).toBeNull();
    expect(document.title).toBe("Listen and build - Sona");
    if (!hasWords) {
      for (const word of WORDS) expect(page).not.toContain(word);
      expect(page).not.toMatch(/of 4/);
    }
  };

  it("is nowhere in the page before the line is there", async () => {
    const page = await openListen({ rounds: [roundOf([secret])] });
    expectHidden(false);
    await page.press("Play the line");
    expectHidden(false);
    await page.press(/^Pause/);
    expectHidden(false);
    await page.press(/^Play/);
    await page.end();
    expectHidden(true);
    // The words stand in the mixed order, and nothing with them says another one.
    const numbers = page.tray().map((word) => word.dataset.tray);
    expect(numbers).toEqual(["0", "1", "2", "3"]);
    await page.press("Next word");
    expectHidden(true);
    for (const word of [WORDS[2]!, WORDS[1]!, WORDS[3]!]) await page.user.click(page.wordButton(word));
    expectHidden(true);
    await page.press(/^Check/);
    expectHidden(true);
    await page.press("Show the line");
    expect(everything()).toContain("The umbrella is near the door.");
    expect(everything()).toContain("Rainy days");
  });

  it("cannot be guessed from the empty page", async () => {
    const pages = [];
    for (const korean of ["바람이 많이 불어요.", "제 친구는 요즘 학교 앞 카페에서 아르바이트하는 날이 아주 많아요."]) {
      const page = await openListen({ rounds: [roundOf([korean])] });
      const start = page.container.innerHTML;
      await page.press("Play the line");
      pages.push([start, page.container.innerHTML].map((html) => html.replace(/\/audio\/[^"]+|«?_?:?r[\w:]+»?/g, "")));
      cleanup();
      endAway();
      endPretendServer();
      vi.restoreAllMocks();
    }
    expect(pages[0]).toEqual(pages[1]);
  });
});
