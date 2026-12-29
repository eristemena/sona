// @vitest-environment jsdom

import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { openBuild, UMBRELLA, type BuildPage } from "../setup/build-page.js";
import { endPretendServer } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const focused = () => document.activeElement as HTMLElement;
const verb = () => document.querySelector<HTMLElement>("[data-verb]")!.dataset.verb;
async function keys(page: BuildPage, text: string) {
  await page.user.keyboard(text);
  await wait(0);
}
const status = () => screen.getAllByRole("status").map((one) => one.textContent);

// The words are 1 우산, 2 역, 3 어제, and the particles 4 에, 5 에서, 6 을.
describe("the keys", () => {
  it("place the words, then the particles, choose the form, check, and go on", async () => {
    const page = await openBuild();
    await keys(page, "32516");
    expect(page.placed()).toEqual(["어제", "역", "에서", "우산", "을"]);
    await keys(page, "s{Enter}");
    expect(page.message()).toBe("Same as in your lesson.");
    await wait(500);
    await keys(page, "{Enter}");
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    expect(page.message()).toBe("Build this line in Korean.");
    // A number without a piece does nothing.
    await keys(page, "9");
    expect(page.placed()).toEqual([]);
  });

  it.each([
    [{ key: "a" }, "살 거예요"], [{ key: "S" }, "샀어요"], [{ key: "d" }, "사고 싶어요"],
    [{ key: "ㅁ" }, "살 거예요"], [{ key: "ㄴ" }, "샀어요"], [{ key: "ㅇ" }, "사고 싶어요"],
    [{ key: "Process", code: "KeyS" }, "샀어요"],
  ])("%j chooses %s", async (key, form) => {
    await openBuild();
    fireEvent.keyDown(document.body, key);
    expect(verb()).toBe(form);
  });

  it("move the red line, and take back the piece before it", async () => {
    const page = await openBuild();
    await keys(page, "321{ArrowLeft}5");
    expect(page.placed()).toEqual(["어제", "역", "에서", "우산"]);
    await keys(page, "{ArrowRight}6");
    expect(page.placed()).toEqual(["어제", "역", "에서", "우산", "을"]);
    await keys(page, "{ArrowLeft}{ArrowLeft}{Backspace}");
    expect(page.placed()).toEqual(["어제", "역", "우산", "을"]);
  });

  it("Enter is the large button from a piece, a form, the paper and an empty square, and grey does nothing", async () => {
    const page = await openBuild();
    await keys(page, "3{Enter}");
    expect(page.asked("build/check")).toHaveLength(0);
    await keys(page, "s");
    const places = ["button[data-tray]", "button[data-form]", "button[data-place]", "button[data-gap]", "button[data-verb]"];
    for (const place of places) {
      page.setFocus(document.querySelector<HTMLElement>(place)!);
      expect(fireEvent.keyDown(focused(), { key: "Enter", repeat: true })).toBe(false);
    }
    expect(page.asked("build/check")).toHaveLength(0);
    page.setFocus(document.querySelector<HTMLElement>("button[data-place]")!);
    await keys(page, "{Enter}");
    expect(page.asked("build/check")).toHaveLength(1);
  });

  it("Enter presses every other button itself", async () => {
    const page = await openBuild();
    page.setFocus(screen.getByRole("button", { name: "Next piece" }));
    await keys(page, "{Enter}");
    expect(page.placed()).toEqual(["어제"]);
  });

  it.each([{ key: "b" }, { key: "ㅠ" }, { key: "Process", code: "KeyB" }])("%j is Break it down, only after Check", async (key) => {
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => new Promise(() => {}) } });
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(0);
    await page.press("Show the line");
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(1);
  });

  it.each([{ key: "h" }, { key: "ㅗ" }])("%j is the voice, only after Check", async (key) => {
    const page = await openBuild();
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.media.play).not.toHaveBeenCalled();
    await page.press("Show the line");
    expect(page.voice()).toHaveAccessibleName(/^Pause/);
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.voice()).not.toHaveAccessibleName(/^Pause/);
  });

  it("do nothing when they are held, or with Ctrl, Cmd or Alt", async () => {
    const page = await openBuild();
    for (const change of [{ repeat: true }, { ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      fireEvent.keyDown(document.body, { key: "1", ...change });
      fireEvent.keyDown(document.body, { key: "s", ...change });
    }
    expect(page.placed()).toEqual([]);
    expect(verb()).toBe("사다");
  });
});

describe("the focus", () => {
  it("starts on the large button, and goes to the next piece, then to the forms", async () => {
    const page = await openBuild();
    expect(focused()).toBe(page.main());
    page.setFocus(page.tray()[0]!);
    for (const next of ["역", "어제", "에", "에서", "을"]) {
      await keys(page, " ");
      expect(focused().dataset.word).toBe(next);
    }
    await keys(page, " ");
    expect(focused().dataset.form).toBe("살 거예요");
  });

  it("goes back with a piece, and with a form", async () => {
    const page = await openBuild();
    await keys(page, "2s");
    page.setFocus(document.querySelector<HTMLElement>("button[data-place]")!);
    await keys(page, " ");
    expect(focused().dataset.word).toBe("역");
    page.setFocus(document.querySelector<HTMLElement>("button[data-verb]")!);
    await keys(page, " ");
    expect(focused().dataset.form).toBe("샀어요");
  });

  it("is on the large button after Check and on the next line", async () => {
    const page = await openBuild();
    await page.press("Show the line");
    expect(focused()).toBe(page.main());
    await wait(500);
    await page.press(/^Next line/);
    expect(focused()).toBe(page.main());
  });
});

describe("what a screen reader gets", () => {
  it("a word, a particle, the place without the number of places, and the verb", async () => {
    const page = await openBuild({ cases: [UMBRELLA] });
    expect(screen.getByRole("button", { name: /^particle 에서$/ })).toBeVisible();
    await page.tap("역", "에서");
    expect(screen.getByRole("button", { name: /^particle 에서 ?, place 2$/ })).toBeVisible();
    expect(status()).toContain("에서, place 2");
    expect(document.body.textContent).not.toMatch(/place \d of/);
    expect(screen.getByRole("button", { name: /^Put the next piece after 역에서$/ })).toBeInTheDocument();
    await page.choose("샀어요");
    expect(screen.getByRole("button", { name: /^샀어요 ?, the verb$/ })).toBeVisible();
  });

  it("the text above the paper, when it changes", async () => {
    const page = await openBuild();
    expect(status().join("|")).toContain("Build this line in Korean.");
    await page.press("Show the line");
    expect(status().join("|")).toContain("This is the line.");
  });
});
