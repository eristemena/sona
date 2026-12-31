// @vitest-environment jsdom

import { act, cleanup, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { BOUGHT, createExerciseServer } from "../setup/exercise-server.js";
import { buildLine, clipOf, KOREAN, openListen, roundOf } from "../setup/listen-page.js";
import { LINES } from "../setup/listen.js";
import { endClip } from "../setup/media.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";
import { closePages, openPages } from "../setup/real-pages.js";

const FIRST = "First you only listen. The words come after the voice.";
const main = () => document.querySelector<HTMLButtonElement>("[data-part=main]")!;
const message = () => document.querySelector("[data-part=message]")?.textContent ?? null;
const words = () => [...document.querySelectorAll<HTMLElement>("button[data-tray]")].map((one) => one.dataset.word!).sort();
const wordsOf = (korean: string) => korean.replace(/[.!?“”]/g, "").split(" ").sort();

// The whole app needs up to 4 seconds here, and more on a busy computer.
describe("a round in the whole app, with the real server", { timeout: 20_000 }, () => {
  let server: Awaited<ReturnType<typeof createExerciseServer>>;
  beforeEach(async () => {
    server = await createExerciseServer();
  });
  afterEach(async () => {
    closePages();
    await server.close();
  });
  type Page = Awaited<ReturnType<typeof openPages>>;

  const saved = () => server.tables().listen_rounds![0];
  /** The lines of the saved round, in their order. */
  const korean = (): string[] => JSON.parse(saved().lines).map((line: { korean: string }) => line.korean);
  async function load(address = "/listen") {
    const page = await openPages(server as never, address);
    if (address === "/listen") {
      await screen.findByText(/^line \d of \d$/);
    }
    return page;
  }
  const refresh = async () => {
    cleanup();
    return load();
  };
  const press = (page: Page, name: RegExp | string) => page.user.click(screen.getByRole("button", { name }));
  const hear = async (page: Page) => {
    await press(page, /^Play the line/);
    await waitFor(() => expect(message()).toBe("Listen. The words come after the voice."));
    await endClip(document.querySelector("audio")!);
  };
  const showLine = async (page: Page) => {
    await press(page, "Show the line");
    expect(message()).toBe("This is the line.");
  };
  /** Half a second after the line came, "Next line" works. */
  const goOn = async (page: Page) => {
    await new Promise((resolve) => setTimeout(resolve, 520));
    await page.user.click(main());
  };
  /** The page never waits for a step, so the test does. */
  const arrived = (place: number, isShown: number) => waitFor(() => expect(saved()).toMatchObject({ place, is_shown: isShown }));

  it("is at the same line before the first listen, with half of its words, and with the line", async () => {
    await server.heardLesson(LINES.slice(0, 7));
    let page = await load();
    await hear(page);
    await showLine(page);
    await goOn(page);
    await arrived(1, 0);

    page = await refresh();
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    expect(message()).toBe(FIRST);
    expect(main()).toHaveAccessibleName(/^Play the line/);
    await hear(page);
    // The words, and so the voice too, are of the second line.
    expect(words()).toEqual(wordsOf(korean()[1]!));
    await press(page, "Next word");

    page = await refresh();
    expect(message()).toBe(FIRST);
    expect(words()).toEqual([]);
    await hear(page);
    await showLine(page);
    await arrived(1, 1);

    page = await refresh();
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    expect(message()).toBe("This is the line.");
    expect(main()).toHaveAccessibleName(/^Next line/);
    await goOn(page);
    expect(screen.getByText("line 3 of 5")).toBeInTheDocument();
    expect(server.asked).toEqual([]);
  });

  it("is at the last line until Finish, and then come other lines", async () => {
    await server.heardLesson(LINES.slice(0, 7));
    const round = (await server.post("listen/getRound", { without: [] })).json().result;
    await server.post("listen/goTo", { round: round.id, line: round.lines[4].blockId, isShown: true });
    const before = korean();
    const page = await load();
    expect(screen.getByText("line 5 of 5")).toBeInTheDocument();
    expect(main()).toHaveAccessibleName(/^Finish/);
    await goOn(page);
    await screen.findByText("Five lines done.");
    await press(page, "2 more lines");
    await screen.findByText("line 1 of 2");
    expect(korean().filter((one) => before.includes(one))).toEqual([]);
  });

  it("both exercises wait, and each Continue opens its own round", async () => {
    await server.heardLesson(LINES.slice(0, 5));
    server.readyLines(BOUGHT.slice(0, 5));
    await server.post("settings/setMeaningLanguage", "id");
    const listen = (await server.post("listen/getRound", { without: [] })).json().result;
    await server.post("listen/goTo", { round: listen.id, line: listen.lines[2].blockId, isShown: false });
    const build = await server.open();
    await server.goTo(build.id, build.lines[3].id);

    const page = await load("/");
    const exercise = async (name: string) => within((await screen.findByRole("heading", { level: 3, name })).parentElement!);
    expect((await exercise("Listen and build")).getByText("line 3 of 5")).toBeVisible();
    expect((await exercise("Build from meaning")).getByText("line 4 of 5")).toBeVisible();

    await page.user.click((await exercise("Listen and build")).getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("region", { name: "Listen and build" })).toBeVisible();
    expect(await screen.findByText("line 3 of 5")).toBeInTheDocument();
    await press(page, "Stop for now");
    await page.user.click((await exercise("Build from meaning")).getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("region", { name: "Build from meaning" })).toBeVisible();
    expect(await screen.findByText("line 4 of 5")).toBeInTheDocument();
  });
});

describe("with a pretend server", () => {
  afterEach(() => {
    cleanup();
    endAway();
    vi.restoreAllMocks();
    endPretendServer();
  });
  const at = (place: number, isShown = false, lines: Parameters<typeof roundOf>[0] = KOREAN) => ({ ...roundOf(lines), id: "r1", place, isShown });
  const id = (place: number) => `b-${KOREAN[place]}`;
  type Listen = Awaited<ReturnType<typeof openListen>>;
  const steps = (page: Listen) => page.asked("listen/goTo").map(({ input }) => input);

  it("the voice says the line of the saved place, and the page does not show it", async () => {
    const page = await openListen({ rounds: [at(2)] });
    expect(screen.getByText("line 3 of 5")).toBeInTheDocument();
    expect(page.media.play).not.toHaveBeenCalled();
    expect(main()).toHaveFocus();
    const hidden = () => wordsOf(KOREAN[2]!).filter((word) => page.container.innerHTML.includes(word));
    expect(hidden()).toEqual([]);
    await page.press("Play the line");
    expect(page.plays(KOREAN[2]!)).toBe(true);
    expect(hidden()).toEqual([]);
    await page.end();
    expect(words()).toEqual(wordsOf(KOREAN[2]!));
    await page.showAndGoOn();
    expect(page.plays(KOREAN[3]!)).toBe(true);
  });

  it("a shown line is there at once, and the voice says it once", async () => {
    const page = await openListen({ rounds: [at(2, true)] });
    expect(message()).toBe("This is the line.");
    expect(page.plays(KOREAN[2]!)).toBe(true);
    expect(page.media.play).toHaveBeenCalledTimes(1);
    expect(main()).toHaveAccessibleName(/^Next line/);
    expect(steps(page)).toEqual([]);
  });

  it("a sound that the browser refuses is not red, and Play works", async () => {
    let answer = (_: unknown): void => undefined;
    const page = await openListen({ change: { "listen/getRound": () => new Promise((resolve) => (answer = resolve)) } });
    page.media.play.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    await act(async () => answer(at(2, true)));
    await wait(0);
    expect(page.media.play).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(message()).toBe("This is the line.");
    await page.user.click(page.voice());
    expect(page.media.play).toHaveBeenCalledTimes(2);
  });

  const silent = KOREAN.map((korean) => buildLine(korean, { clip: null }));
  it("a line without a clip gets one with the tap, not before", async () => {
    const page = await openListen({ rounds: [at(2, false, silent)] });
    await wait(5000);
    expect(page.asked("listen/ensureClip")).toEqual([]);
    await page.press("Play the line");
    expect(page.asked("listen/ensureClip")[0]!.input).toEqual({ blockId: id(2), korean: KOREAN[2], speed: "slow" });
    expect(page.plays(KOREAN[2]!)).toBe(true);
    await page.end();
    expect(words()).toEqual(wordsOf(KOREAN[2]!));
  });

  it("a shown line without a clip stays silent until the tap", async () => {
    const page = await openListen({ rounds: [at(2, true, silent)] });
    await wait(5000);
    expect(page.asked("listen/ensureClip")).toEqual([]);
    expect(message()).toBe("This is the line.");
    expect(screen.queryByRole("alert")).toBeNull();
    await page.user.click(page.voice());
    expect(page.plays(KOREAN[2]!)).toBe(true);
  });

  it("a clip that cannot be made: the reason in red, and Next line", async () => {
    const page = await openListen({
      rounds: [at(2, false, silent)],
      change: { "listen/ensureClip": () => ({ ...clipOf(KOREAN[2]!), state: "unavailable", audioUrl: null, failureMessage: "The voice does not answer." }) },
    });
    await page.press("Play the line");
    expect(screen.getByRole("alert")).toHaveTextContent("The voice does not answer.");
    await wait(500);
    await page.press(/^Next line/);
    expect(steps(page)).toEqual([{ round: "r1", line: id(3), isShown: false }]);
  });

  it("saves each line that is shown, each next line and Finish, and nothing else", async () => {
    const page = await openListen({ rounds: [at(0, false, KOREAN.slice(0, 2))] });
    await page.hearFirst();
    await page.build(KOREAN[0]!);
    expect(steps(page)).toEqual([]);
    await page.press(/^Check/);
    await wait(500);
    await page.press(/^Next line/);
    await page.end();
    await page.showAndGoOn(/^Finish/);
    expect(steps(page)).toEqual([
      { round: "r1", line: id(0), isShown: true },
      { round: "r1", line: id(1), isShown: false },
      { round: "r1", line: id(1), isShown: true },
      { round: "r1", line: null, isShown: false },
    ]);
  });

  it("Next word saves the line too, when all words are right", async () => {
    const page = await openListen({ rounds: [at(0)] });
    await page.hearFirst();
    await page.build(KOREAN[0]!);
    await page.press("Next word");
    expect(steps(page)).toEqual([{ round: "r1", line: id(0), isShown: true }]);
  });

  it.each([
    ["does not answer", () => new Promise(() => {})],
    ["cannot be reached", () => new TypeError("Failed to fetch")],
    ["is an older one", () => new Refusal(404, "Not found.")],
  ])("never waits for a step: the server %s", async (_name, goTo) => {
    const page = await openListen({ rounds: [at(0, false, KOREAN.slice(0, 2))], change: { "listen/goTo": goTo } });
    await page.hearFirst();
    await page.showAndGoOn();
    expect(screen.getByText("line 2 of 2")).toBeInTheDocument();
    await page.end();
    await page.showAndGoOn(/^Finish/);
    expect(screen.getByText("Two lines done.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("with a server from before, it starts at the first line and saves nothing", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 2))] });
    expect(screen.getByText("line 1 of 2")).toBeInTheDocument();
    await page.hearFirst();
    await page.showAndGoOn();
    await page.end();
    await page.showAndGoOn(/^Finish/);
    expect(screen.getByText("Two lines done.")).toBeVisible();
    expect(steps(page)).toEqual([]);
  });

  it("5 more lines starts at its first line, also after a round that started later", async () => {
    const page = await openListen({ rounds: [{ ...at(4, true), more: 5 }, { ...at(0), id: "r2" }] });
    await wait(500);
    await page.press(/^Finish/);
    await page.press("5 more lines");
    expect(screen.getByText("line 1 of 5")).toBeInTheDocument();
    expect(message()).toBe(FIRST);
    await page.hearFirst();
    await page.press("Show the line");
    expect(steps(page).at(-1)).toEqual({ round: "r2", line: id(0), isShown: true });
  });
});
