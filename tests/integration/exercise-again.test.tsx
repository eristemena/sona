// @vitest-environment jsdom

import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { FIVE, openBuild, UMBRELLA } from "../setup/build-page.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

type Page = Awaited<ReturnType<typeof openBuild>>;
const AGAIN = /^Build this line again/;
const START = "Build this line in Korean.";
const again = () => screen.queryByRole("button", { name: AGAIN });
/** After half a second, as a finger does it. */
const pressAgain = async (page: Page) => {
  await wait(500);
  await page.press(AGAIN);
};
/** "어제 역 우산을 샀어요." without 에서. */
const buildWithout = async (page: Page) => {
  await page.tap("어제", "역", "우산", "을");
  await page.choose("샀어요");
  await page.check();
};

describe("Build this line again", () => {
  it("is there when the line differs, when it is right too, and after Show the line", async () => {
    const page = await openBuild();
    expect(again()).toBeNull();
    await buildWithout(page);
    expect(again()).toBeVisible();
    cleanup();

    const right = await openBuild();
    await right.tap("역", "에서", "어제", "우산", "을");
    await right.choose("샀어요");
    await right.check();
    expect(right.message()).toMatch(/^This is right too\./);
    expect(again()).toBeVisible();
    cleanup();

    const shown = await openBuild();
    await shown.press("Show the line");
    expect(again()).toBeVisible();
  });

  it("is not there after the same line, and not when the line was changed", async () => {
    const page = await openBuild();
    await page.build(UMBRELLA);
    await page.check();
    expect(page.message()).toBe("Same as in your lesson.");
    expect(again()).toBeNull();
    await wait(500);
    fireEvent.keyDown(document.body, { key: "r" });
    await wait(0);
    expect(page.message()).toBe("Same as in your lesson.");
    cleanup();

    const changed = await openBuild({ change: { "build/check": () => ({ kind: "changed" }) } });
    await buildWithout(changed);
    expect(changed.message()).toBe("This line was changed.");
    expect(again()).toBeNull();
  });

  it("gives an empty paper, the same pieces, and nothing of the answer", async () => {
    const page = await openBuild({ checked: { breakdown: { rows: [], verbs: [], note: "Catatan." } } });
    const pieces = () => page.tray().map((one) => one.dataset.word);
    const [before, forms] = [pieces(), page.forms()];
    await buildWithout(page);
    await page.press(/^Break it down/);
    await pressAgain(page);

    expect(page.message()).toBe(START);
    expect(page.placed()).toEqual([]);
    expect(pieces()).toEqual(before);
    expect(page.forms()).toEqual(forms);
    expect(document.querySelector<HTMLElement>("[data-verb]")!.dataset.verb).toBe("사다");
    expect(page.main()).toHaveTextContent(/^Check/);
    expect(page.main()).toHaveAttribute("aria-disabled", "true");
    expect(screen.getByText("line 1 of 5")).toBeInTheDocument();
    expect(page.line("yours")).toBeNull();
    expect(page.line("lesson")).toBeNull();
    expect(screen.queryByText("In your lesson")).toBeNull();
    expect(screen.queryByRole("button", { name: /^(Break it down|Hide|Play|Pause)/ })).toBeNull();
    expect(screen.queryByRole("link", { name: "At the bakery" })).toBeNull();
    expect(document.querySelector("main")!.innerHTML).not.toContain(UMBRELLA.korean);
    expect(screen.getAllByRole("status").map((one) => one.textContent).join("")).toBe(START);
    expect(again()).toBeNull();
  });

  it("compares again, as often as wanted, and the voice says the line each time", async () => {
    const page = await openBuild();
    for (let time = 1; time <= 3; time += 1) {
      await buildWithout(page);
      expect(page.line("yours")).not.toBeNull();
      expect(page.media.play).toHaveBeenCalledTimes(time);
      expect(page.plays(UMBRELLA.korean)).toBe(true);
      const silent = page.media.pause.mock.calls.length;
      await pressAgain(page);
      expect(page.media.pause.mock.calls.length).toBeGreaterThan(silent);
      expect(page.yellow()).toBe("");
    }
    await page.build(UMBRELLA);
    await page.check();
    expect(page.message()).toBe("Same as in your lesson.");
    await wait(500);
    await page.press(/^Next line/);
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    expect(page.asked("build/getRound")).toHaveLength(1);
    expect(page.asked("build/check")).toHaveLength(4);
  });

  it("works on the last line, before Finish", async () => {
    const page = await openBuild({ cases: [UMBRELLA] });
    await buildWithout(page);
    expect(page.main()).toHaveTextContent(/^Finish/);
    await pressAgain(page);
    expect(page.message()).toBe(START);
  });

  it("two quick taps do only one thing", async () => {
    const page = await openBuild({ isPhone: true });
    await page.press("Show the line");
    await page.press(AGAIN);
    expect(page.message()).toBe("This is the line.");
    await pressAgain(page);
    await page.press("Next piece");
    expect(page.asked("build/nextPiece")).toHaveLength(0);
    await wait(500);
    await page.press("Next piece");
    expect(page.placed()).toEqual(["어제"]);
  });

  it.each([{ key: "r" }, { key: "R" }, { key: "ㄱ" }, { key: "Process", code: "KeyR" }])("the key %j does it too", async (key) => {
    const page = await openBuild();
    await page.press("Show the line");
    fireEvent.keyDown(document.body, key);
    expect(page.message()).toBe("This is the line.");
    await wait(500);
    expect(fireEvent.keyDown(document.body, { ...key, metaKey: true })).toBe(true);
    expect(fireEvent.keyDown(document.body, { ...key, ctrlKey: true })).toBe(true);
    expect(page.message()).toBe("This is the line.");
    fireEvent.keyDown(document.body, key);
    await wait(0);
    expect(page.message()).toBe(START);
    expect(page.main()).toHaveFocus();
    // While building, it is no key.
    await page.tap("어제");
    fireEvent.keyDown(document.body, key);
    expect(page.placed()).toEqual(["어제"]);
  });

  it("Enter on it is not Next line", async () => {
    const page = await openBuild();
    await page.press("Show the line");
    await wait(500);
    page.setFocus(again()!);
    await page.user.keyboard("{Enter}");
    await wait(0);
    expect(page.message()).toBe(START);
    expect(screen.getByText("line 1 of 5")).toBeInTheDocument();
  });

  it("the server does not answer the second time: the pieces stay", async () => {
    let isGone = false;
    const page = await openBuild();
    const check = page.pretended["build/check"];
    cleanup();
    const other = await openBuild({
      change: { "build/check": (input) => (isGone ? new Refusal(503, "Sona is not ready.") : check(input)) },
    });
    await buildWithout(other);
    await pressAgain(other);
    isGone = true;
    await buildWithout(other);
    expect(screen.getByRole("alert")).toBeVisible();
    expect(other.placed()).toEqual(["어제", "역", "우산", "을"]);
  });
});

describe("a breakdown", () => {
  const BREAKDOWN = { rows: [], verbs: [], note: "Catatan." };

  it("that is not ready goes on, and the newer meaning stays", async () => {
    const late: Array<(answer: object) => void> = [];
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => new Promise((resolve) => late.push(resolve)) } });
    const shown = () => document.querySelector(".pen")!.textContent;
    await page.press("Show the line");
    await page.press(/^Break it down/);
    await pressAgain(page);
    expect(shown()).toBe(UMBRELLA.meaning);
    late[0]!({ kind: "breakdown", korean: UMBRELLA.korean, meaning: "Kemarin aku beli payung.", breakdown: BREAKDOWN });
    await wait(0);
    expect(page.message()).toBe(START);
    expect(shown()).toBe("Kemarin aku beli payung.");
    await page.press("Show the line");
    expect(shown()).toBe("Kemarin aku beli payung.");
    // It is closed, and only a tap asks the server, which has it now.
    expect(screen.getByRole("button", { name: /^Break it down/ })).toHaveAttribute("aria-expanded", "false");
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(1);
    await wait(500);
    await page.press(/^Next line/);
    expect(shown()).toBe(FIVE[1]!.meaning);
  });
});
