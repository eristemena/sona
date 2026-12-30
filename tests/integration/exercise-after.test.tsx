// @vitest-environment jsdom

import { cleanup, screen } from "@testing-library/react";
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

const KOREAN = UMBRELLA.korean;
const BREAKDOWN = {
  rows: [{ meaning: "Kemarin", isInMeaning: true, korean: [{ pieces: [{ kind: "word", text: "어제" }] }], missing: null, reason: "Tidak memakai 에." }],
  verbs: [],
  note: null,
};
const button = (name: string | RegExp) => screen.queryByRole("button", { name });

describe("the voice", () => {
  it("says the line after Check, with the yellow word only in the line of the lesson", async () => {
    const page = await openBuild();
    await page.build(UMBRELLA, "살 거예요");
    expect(page.media.play).not.toHaveBeenCalled();
    await page.check();
    expect(page.plays(KOREAN)).toBe(true);
    page.audio().currentTime = 0.7;
    await wait(60);
    expect(page.yellow()).toBe("역에서");
    expect(document.querySelector("[data-line=yours] [data-spoken]")).toBeNull();
    await page.end();
    expect(page.voice()).toHaveAccessibleName(/^Hear it again/);
  });

  it("stops with the next line, and H is no voice then", async () => {
    const page = await openBuild();
    await page.press("Show the line");
    await wait(500);
    const plays = page.media.play.mock.calls.length;
    const pauses = page.media.pause.mock.calls.length;
    await page.press(/^Next line/);
    expect(page.media.pause.mock.calls.length).toBeGreaterThan(pauses);
    await page.user.keyboard("h");
    expect(page.media.play.mock.calls).toHaveLength(plays);
    // Another line has another clip.
    await page.press("Show the line");
    expect(page.plays(FIVE[1]!.korean)).toBe(true);
  });

  it("asks for a clip that is missing, and says nothing when there is none", async () => {
    const page = await openBuild({ checked: { clip: null } });
    await page.press("Show the line");
    expect(page.asked("listen/ensureClip").map(({ input }) => input)).toEqual([{ blockId: `b-${KOREAN}`, korean: KOREAN, speed: "slow" }]);
    expect(page.plays(KOREAN)).toBe(true);
    cleanup();
    endAway();

    const other = await openBuild({ checked: { clip: null }, change: { "listen/ensureClip": () => new Refusal(424, "The voice does not answer.") } });
    await other.press("Show the line");
    await wait(50);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(other.voice()).toHaveAccessibleName(/^Play/);
    // After a tap, the reason is there.
    await other.press(/^Play/);
    expect(screen.getByRole("alert")).toHaveTextContent("The voice does not answer.");
  });

  it("speaks in the other speed, saves it, and keeps it for the next line", async () => {
    const page = await openBuild();
    await page.press("Show the line");
    await page.user.click(screen.getByRole("radio", { name: "Normal" }));
    await wait(0);
    expect(page.plays(KOREAN, "normal")).toBe(true);
    expect(page.asked("settings/saveReadingPreferences").at(-1)!.input).toEqual({ speed: "normal" });
    await wait(500);
    await page.press(/^Next line/);
    // The pretend server still gives the slow clip.
    await page.press("Show the line");
    expect(page.plays(FIVE[1]!.korean, "normal")).toBe(true);
  });

  it("is refused by the browser: Play is there, and nothing is red", async () => {
    const page = await openBuild();
    page.media.play.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    await page.press("Show the line");
    await wait(50);
    expect(page.voice()).toHaveAccessibleName(/^Play/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(page.message()).toBe("This is the line.");
  });
});

describe("the lesson", () => {
  it("is a link, only after Check", async () => {
    const page = await openBuild();
    expect(screen.queryByRole("link", { name: "At the bakery" })).toBeNull();
    await page.press("Show the line");
    await page.user.click(screen.getByRole("link", { name: "At the bakery" }));
    expect(window.location.pathname).toBe("/lessons/1");
  });
});

describe("Break it down", () => {
  it("opens a saved one at once, and the next line has it closed", async () => {
    const page = await openBuild({ checked: { breakdown: BREAKDOWN } });
    expect(button(/Break it down/)).toBeNull();
    await page.press("Show the line");
    await page.press(/^Break it down/);
    expect(screen.getByText("Tidak memakai", { exact: false })).toBeVisible();
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(0);
    // Three columns in every window from 641 px, not only below 1200 px as in Reading.
    const row = screen.getAllByRole("row")[1]!;
    expect(row).toHaveClass("tablet:grid");
    expect(row.innerHTML + row.className).not.toMatch(/max-desktop|desktop:min-w/);
    await wait(500);
    await page.press(/^Next line/);
    await page.press("Show the line");
    expect(button(/^Break it down/)).toHaveAttribute("aria-expanded", "false");
  });

  it("asks Claude for a new one, only after a tap, and makes it again", async () => {
    const answer = { kind: "breakdown", korean: KOREAN, meaning: UMBRELLA.meaning, breakdown: BREAKDOWN };
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => answer } });
    await page.press("Show the line");
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(0);
    await page.press(/^Break it down/);
    await wait(0);
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(1);
    await page.press("Make it again");
    await wait(0);
    expect(page.asked("reading/ensureBreakdown")).toHaveLength(2);
    expect(screen.getByText("Made again")).toBeVisible();
    await page.press(/^Hide/);
    expect(button(/^Break it down/)).toBeVisible();
  });

  it("shows the meaning that belongs to the breakdown", async () => {
    const answer = { kind: "breakdown", korean: KOREAN, meaning: "Kemarin aku beli payung.", breakdown: BREAKDOWN };
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => answer } });
    await page.press("Show the line");
    await page.press(/^Break it down/);
    await wait(0);
    expect(screen.getByText("Kemarin aku beli payung.").closest(".pen")).not.toBeNull();
    expect(screen.queryByText(UMBRELLA.meaning)).toBeNull();
  });

  it("comes too late: the next line keeps its own meaning", async () => {
    const late: Array<(answer: object) => void> = [];
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => new Promise((resolve) => late.push(resolve)) } });
    const answer = (one: { korean: string }, meaning: string) => ({ kind: "breakdown", korean: one.korean, meaning, breakdown: BREAKDOWN });
    const shown = () => document.querySelector(".pen")!.textContent;
    await page.press("Show the line");
    await page.press(/^Break it down/);
    await wait(500);
    await page.press(/^Next line/);
    late[0]!(answer(UMBRELLA, "Kemarin aku beli payung."));
    await wait(0);
    expect(shown()).toBe(FIVE[1]!.meaning);

    // And it does not take away the newer meaning of the line that is there.
    await page.press("Show the line");
    await page.press(/^Break it down/);
    await wait(500);
    await page.press(/^Next line/);
    await page.press("Show the line");
    await page.press(/^Break it down/);
    late[2]!(answer(FIVE[2]!, "Aku menutup pintu kecil."));
    await wait(0);
    late[1]!(answer(FIVE[1]!, "Aku menutup pintu besar."));
    await wait(0);
    expect(shown()).toBe("Aku menutup pintu kecil.");
  });

  it("says why it could not be made", async () => {
    const page = await openBuild({ change: { "reading/ensureBreakdown": () => new Refusal(424, "Claude does not answer. Try again later.") } });
    await page.press("Show the line");
    await page.press(/^Break it down/);
    await wait(0);
    expect(screen.getByRole("alert")).toHaveTextContent("Claude does not answer. Try again later.");
    expect(button("Try again")).toBeVisible();
  });
});
