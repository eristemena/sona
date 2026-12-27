// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { clipOf, KOREAN, openListen, roundOf, type ListenPage } from "../setup/listen-page.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const FIRST = "First you only listen. The words come after the voice.";
const LISTEN = "Listen. The words come after the voice.";
const NO_VOICE = "The voice does not play.";
const fire = (page: ListenPage, name: string) => act(async () => void page.audio().dispatchEvent(new Event(name)));
const refuse = (page: ListenPage) =>
  page.media.play.mockImplementation(async () => {
    throw new DOMException("no tap", "NotAllowedError");
  });
/** A clip that needs long. */
const hang = (page: ListenPage) => page.media.play.mockImplementation(() => new Promise(() => undefined));
/** Nothing is red, and the page waits for the tap. */
function expectWayOut(page: ListenPage) {
  expect(screen.queryByRole("alert")).toBeNull();
  expect(page.message()).toBe(FIRST);
  expect(screen.getByRole("button", { name: /^Play the line/ })).toHaveFocus();
  expect(page.voice()).toBeNull();
}
async function toLineTwo(before: (page: ListenPage) => void = () => {}, options = {}) {
  const page = await openListen(options);
  await page.hearFirst();
  await page.press("Show the line");
  await wait(500);
  before(page);
  await page.press(/^Next line/);
  return page;
}

describe("the voice of the next line", () => {
  it("starts by itself, in the same player", async () => {
    const page = await openListen();
    const player = page.audio();
    await page.hearFirst();
    await page.press("Show the line");
    await wait(500);
    await page.press(/^Next line/);
    expect(page.audio()).toBe(player);
    expect(document.querySelectorAll("audio")).toHaveLength(1);
    expect(page.plays(KOREAN[1]!)).toBe(true);
    expect(page.message()).toBe(LISTEN);
    expect(page.voice()).toHaveFocus();
    expect(page.main()).toHaveAttribute("aria-disabled", "true");
  });

  it("is refused: Play the line, and nothing is red", async () => {
    const play = vi.fn();
    const page = await toLineTwo((one) => {
      play.mockImplementation(one.media.play.getMockImplementation()!);
      refuse(one);
    });
    expectWayOut(page);
    page.media.play.mockImplementation(async function (this: HTMLMediaElement) {
      this.dispatchEvent(new Event("playing"));
    });
    await page.press("Play the line");
    expect(page.message()).toBe(LISTEN);
    await page.end();
    expect(page.tray()).toHaveLength(4);
  });

  it("is late: Play the line after 3 seconds, and the late clip stays silent", async () => {
    const page = await toLineTwo(hang);
    await wait(2900);
    expect(page.message()).toBe(LISTEN);
    expect(document.body.textContent).not.toContain("Loading...");
    page.media.pause.mockClear();
    await wait(200);
    expectWayOut(page);
    expect(page.media.pause).toHaveBeenCalled();
    await fire(page, "playing");
    expectWayOut(page);
  });

  it("breaks off: Play the line, and nothing is red", async () => {
    const page = await toLineTwo();
    await fire(page, "error");
    expectWayOut(page);
  });

  it("has no clip any more: the reason comes only after a tap, with Next line", async () => {
    const page = await toLineTwo(hang);
    await fire(page, "error");
    expectWayOut(page);
    page.answers["listen/ensureClip"] = () => ({ ...clipOf("x"), state: "unavailable", audioUrl: null, failureMessage: "Sona has no key for the voice yet." });
    await page.press("Play the line");
    expect(page.asked("listen/ensureClip").at(-1)!.input).toEqual({ blockId: `b-${KOREAN[1]}`, korean: KOREAN[1], speed: "slow" });
    expect(screen.getByRole("alert")).toHaveTextContent("Sona has no key for the voice yet.");
    expect(page.message()).toContain("Press Play to try again, or go on with the next line.");
    expect(page.tray()).toHaveLength(0);
    // The button stands where Play the line was, so a double tap does nothing.
    await page.press(/^Next line/);
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    await wait(500);
    await page.press(/^Next line/);
    expect(screen.getByText("line 3 of 5")).toBeInTheDocument();
  });

  it("comes with a tap after a failure, and then the words come too", async () => {
    const page = await openListen({ isPhone: true, rounds: [roundOf([KOREAN[0]!])] });
    const play = page.media.play.getMockImplementation()!;
    refuse(page);
    await page.press("Play the line");
    expect(page.message()).toBe(`${NO_VOICE}Press Play, or finish.`);
    expect(page.voice()).toHaveFocus();
    page.media.play.mockImplementation(play);
    await page.press("Play");
    expect(page.message()).toBe(LISTEN);
    await page.end();
    expect(page.tray()).toHaveLength(3);
  });
});

describe("waiting for a clip after a tap", () => {
  it("says so in the large button, and a tap stops it", async () => {
    const page = await openListen();
    hang(page);
    await page.press("Play the line");
    await wait(400);
    expect(page.main()).toHaveTextContent("Play the line");
    await wait(200);
    expect(page.main()).toHaveTextContent("Loading...");
    // A tap waits as long as it needs.
    await wait(5000);
    expect(page.main()).toHaveTextContent("Loading...");
    await page.user.click(page.main());
    expectWayOut(page);
  });

  it.each([
    [false, "Loading...", "line 1 of 5"],
    [true, "Slow", "Loading..."],
  ])("phone %s: later at the voice or at the top", async (isPhone, beside, top) => {
    const page = await openListen({ isPhone });
    await page.hearFirst();
    hang(page);
    await page.press(isPhone ? "Hear it again" : /^Hear it again/);
    await wait(600);
    expect(page.voice().parentElement!).toHaveTextContent(beside);
    expect(document.querySelector("header")!).toHaveTextContent(top);
    expect(page.voice()).toHaveAccessibleName(/Pause/);
    await page.user.click(page.voice());
    expect(document.body.textContent).not.toContain("Loading...");
  });
});

it("a double tap on Play the line does not stop the voice", async () => {
  const page = await openListen();
  hang(page);
  await page.press("Play the line");
  await wait(150);
  await page.press("Play the line");
  await fire(page, "playing");
  expect(page.message()).toBe(LISTEN);
  expect(page.voice()).toHaveAccessibleName(/Pause/);
});

it("a wait that is stopped after a failure starts the line again", async () => {
  const page = await openListen();
  refuse(page);
  await page.press("Play the line");
  // The error is read out once.
  expect(screen.getByRole("alert").closest("[role=status]")).toBeNull();
  hang(page);
  await page.press(/^Play/);
  await wait(600);
  await page.user.click(page.voice());
  expectWayOut(page);
});

describe("the voice while a line is built", () => {
  it("fails: the words stay, and Check works", async () => {
    const page = await openListen({ rounds: [roundOf([KOREAN[0]!])] });
    await page.hearFirst();
    await page.build(KOREAN[0]!);
    refuse(page);
    await page.press(/^Hear it again/);
    expect(page.message()).toBe(NO_VOICE);
    expect(page.placed()).toHaveLength(3);
    // The voice of the line does not start by itself then. That is not red.
    await page.press(/^Check/);
    expect(page.message()).toBe("This is the line.");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("goes on during a tap on a word, and after an order that is not the one of the voice", async () => {
    const page = await openListen({ rounds: [roundOf([KOREAN[0]!])] });
    await page.hearFirst();
    await page.press(/^Hear it again/);
    page.media.pause.mockClear();
    for (const word of ["불어요", "많이", "바람이"]) await page.user.click(page.wordButton(word));
    await page.press(/^Check/);
    expect(page.message()).toContain("Not the order");
    expect(page.media.pause).not.toHaveBeenCalled();
    expect(page.voice()).toHaveAccessibleName(/Pause/);
  });

  it("is paused by the headphones, and goes on there", async () => {
    const page = await openListen();
    await page.press("Play the line");
    page.audio().currentTime = 0.8;
    await fire(page, "pause");
    expect(screen.queryByRole("alert")).toBeNull();
    await page.press(/^Play/);
    expect(page.audio().currentTime).toBe(0.8);
  });
});

describe("the other speed", () => {
  const speed = (name: string) => screen.getByRole("radio", { name });

  it("is saved, starts the line again while the voice speaks, and stays for the next lines", async () => {
    const page = await openListen();
    await page.press("Play the line");
    page.audio().currentTime = 1;
    await page.user.click(speed("Normal"));
    await wait(0);
    expect(page.asked("settings/saveReadingPreferences").map(({ input }) => input)).toEqual([{ speed: "normal" }]);
    expect(page.plays(KOREAN[0]!, "normal")).toBe(true);
    expect(page.audio().currentTime).toBe(0);
    // The next clip is asked for ahead.
    expect(page.asked("listen/ensureClip").map(({ input }) => [input.korean, input.speed])).toEqual([
      [KOREAN[0], "normal"],
      [KOREAN[1], "normal"],
    ]);
    await page.end();
    await page.showAndGoOn(/^Next line/);
    expect(page.plays(KOREAN[1]!, "normal")).toBe(true);
  });

  it("starts nothing when it is silent", async () => {
    const page = await openListen({ isPhone: true });
    await page.hearFirst();
    page.media.play.mockClear();
    // Only a phone has this button.
    const phoneSpeed = (name: string) => document.querySelector<HTMLElement>(`button[aria-label="Speed: ${name}"]`)!;
    await page.user.click(phoneSpeed("Slow"));
    expect(phoneSpeed("Normal")).toBeInTheDocument();
    expect(page.media.play).not.toHaveBeenCalled();
    await page.press("Hear it again");
    expect(page.plays(KOREAN[0]!, "normal")).toBe(true);
  });

  it.each(["This line was changed.", "This sentence is not in the lesson any more."])("fails: %s", async (reason) => {
    const page = await openListen({
      change: { "listen/ensureClip": () => ({ ...clipOf("x"), state: "unavailable", audioUrl: null, failureMessage: reason }) },
    });
    await page.hearFirst();
    await page.press(/^Hear it again/);
    await page.user.click(speed("Normal"));
    await wait(0);
    expect(screen.getByRole("alert")).toHaveTextContent(reason);
    expect(page.tray()).toHaveLength(3);
    await page.user.click(speed("Slow"));
    await page.press(/^(Hear it again|Play)/);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(page.plays(KOREAN[0]!)).toBe(true);
  });

  it("can be refused by the server", async () => {
    const page = await openListen({ change: { "listen/ensureClip": () => new Refusal(429, "You reached the limit.") } });
    await page.press("Play the line");
    await page.user.click(speed("Normal"));
    await wait(0);
    expect(screen.getByRole("alert")).toHaveTextContent("You reached the limit.");
    expect(screen.getByRole("button", { name: /^Next line/ })).toBeVisible();
  });
});
