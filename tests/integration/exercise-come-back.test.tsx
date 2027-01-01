// @vitest-environment jsdom

import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { endAway, wait } from "../setup/away.js";
import { FIVE, lineToBuild, openBuild, roundToBuild, UMBRELLA } from "../setup/build-page.js";
import { BOUGHT, createExerciseServer } from "../setup/exercise-server.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { closePages, openPages } from "../setup/real-pages.js";
import { roleOf } from "../setup/links.js";

const AGAIN = /^Build this line again/;
const main = () => document.querySelector<HTMLButtonElement>("[data-part=main]")!;
const message = () => document.querySelector("[data-part=message]")?.textContent ?? null;
const meaning = () => document.querySelector(".pen")?.textContent;

describe("a round in the whole app, with the real server", () => {
  let server: Awaited<ReturnType<typeof createExerciseServer>>;
  afterEach(async () => {
    closePages();
    await server.close();
  });

  /** At the line of this place. */
  async function openRound(place = 0) {
    server = await createExerciseServer();
    server.readyLines(BOUGHT);
    await server.post("settings/setMeaningLanguage", "id");
    const { id, lines } = await server.open();
    await server.goTo(id, lines[place].id);
    const load = async () => {
      const page = await openPages(server as never, "/build");
      await screen.findByText(/^line \d of \d$/);
      return page;
    };
    return { load, page: await load(), meanings: lines.map((line: { meaning: string }) => line.meaning) };
  }
  type Page = Awaited<ReturnType<typeof openPages>>;
  const press = (page: Page, name: RegExp | string) => page.user.click(screen.getByRole(roleOf(name), { name }));
  /** Half a second after the line came, "Next line" works. */
  const goOn = async (page: Page) => {
    await new Promise((resolve) => setTimeout(resolve, 520));
    await page.user.click(main());
  };
  const showLine = async (page: Page) => {
    await press(page, "Show the line");
    await waitFor(() => expect(message()).toBe("This is the line."));
  };

  it("is at the same line after a refresh, and after another page", async () => {
    const { load, page } = await openRound(1);
    await showLine(page);
    await goOn(page);
    await screen.findByText("line 3 of 5");
    const third = meaning();
    await press(page, "Stop for now");
    await press(page, "Settings");
    await press(page, "Today");
    expect(await screen.findByText("line 3 of 5")).toBeVisible();
    await page.user.click(screen.getAllByRole("button", { name: "Continue" }).at(-1)!);
    await screen.findByText("line 3 of 5");
    expect(meaning()).toBe(third);
    expect(message()).toBe("Build this line in Korean.");

    cleanup();
    await load();
    expect(screen.getByText("line 3 of 5")).toBeInTheDocument();
    expect(meaning()).toBe(third);
    expect(server.asked).toEqual([]);
  });

  it("has the line and its answer again after Check, on the last line too, and Finish brings other lines", async () => {
    const { load, meanings, page } = await openRound(4);
    expect(meanings).toContain(meaning());
    await page.user.click(document.querySelector<HTMLElement>("button[data-tray]")!);
    await page.user.click(document.querySelector<HTMLElement>("button[data-form]")!);
    await page.user.click(main());
    await waitFor(() => expect(document.querySelector("[data-line=lesson]")).not.toBeNull());
    const [text, lines] = [message(), [...document.querySelectorAll<HTMLElement>("[data-line]")].map((one) => one.dataset.sentence)];

    cleanup();
    const again = await load();
    expect(screen.getByText("line 5 of 5")).toBeInTheDocument();
    expect(message()).toBe(text);
    expect([...document.querySelectorAll<HTMLElement>("[data-line]")].map((one) => one.dataset.sentence)).toEqual(lines);
    expect(main()).toHaveAccessibleName(/^Finish/);
    await goOn(again);
    await screen.findByText("Five lines done.");
    await press(again, "5 more lines");
    await screen.findByText("line 1 of 5");
    expect(meanings).not.toContain(meaning());
  });
});

describe("a round that was open before", () => {
  afterEach(() => {
    cleanup();
    endAway();
    vi.restoreAllMocks();
    endPretendServer();
  });
  const id = (place: number) => lineToBuild(FIVE[place]!).id;
  const steps = (page: Awaited<ReturnType<typeof openBuild>>) => page.asked("build/goTo").map(({ input }) => input);
  const ROUND = roundToBuild(FIVE).id;

  /** The page after "Check" and a refresh. */
  async function openChecked(place = 1) {
    const first = await openBuild();
    const answer = first.pretended["build/check"]({ id: id(place), pieces: [], form: null });
    cleanup();
    return openBuild({ rounds: [roundToBuild(FIVE, { place, answer })] });
  }

  it("shows the answer at once, and the voice says the line", async () => {
    const page = await openChecked();
    expect(screen.getByText("line 2 of 5")).toBeInTheDocument();
    expect(page.message()).toBe("This is the line.");
    expect(page.line("lesson")).toEqual([FIVE[1]!.korean, []]);
    expect(page.asked("build/check")).toEqual([]);
    expect(page.plays(FIVE[1]!.korean)).toBe(true);
    expect(page.media.play).toHaveBeenCalledTimes(1);
  });

  it("waits for a tap on Play when the browser does not allow the sound", async () => {
    const answered = await openBuild();
    const answer = answered.pretended["build/check"]({ id: id(1), pieces: [], form: null });
    cleanup();
    let play = (_: string): unknown => null;
    const page = await openBuild({ change: { "build/getRound": () => new Promise((resolve) => (play = resolve as never)) } });
    page.media.play.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    await act(async () => void play(roundToBuild(FIVE, { place: 1, answer }) as never));
    await wait(0);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(page.voice()).toHaveAccessibleName(/^Play/);
    await page.user.click(page.voice()!);
    expect(page.media.play).toHaveBeenCalledTimes(2);
  });

  it("goes on from there: the next line, and Build this line again", async () => {
    const page = await openChecked();
    await wait(500);
    await page.press(AGAIN);
    expect(page.message()).toBe("Build this line in Korean.");
    expect(page.placed()).toEqual([]);
    expect(steps(page)).toEqual([{ round: ROUND, line: id(1) }]);
    await page.showAndGoOn();
    expect(screen.getByText("line 3 of 5")).toBeInTheDocument();
    expect(steps(page).at(-1)).toEqual({ round: ROUND, line: id(2) });
  });
});

describe("the page saves", () => {
  afterEach(() => {
    cleanup();
    endAway();
    vi.restoreAllMocks();
    endPretendServer();
  });
  const cases = FIVE.slice(0, 2);
  const [first, second] = cases.map((one) => lineToBuild(one).id);
  const round = roundToBuild(cases).id;

  it("its round with Check, each next line and Finish, and nothing before", async () => {
    const page = await openBuild({ cases });
    await page.build(UMBRELLA);
    expect(page.asked("build/goTo")).toEqual([]);
    await page.check();
    expect(page.asked("build/check").at(-1)!.input).toMatchObject({ round, id: first });
    await wait(500);
    await page.press(/^Next line/);
    await page.showAndGoOn();
    expect(page.asked("build/goTo").map(({ input }) => input)).toEqual([{ round, line: second }, { round, line: null }]);
  });

  it.each([
    ["does not answer", () => new Promise(() => {})],
    ["cannot be reached", () => new TypeError("Failed to fetch")],
  ])("and never waits: the server %s", async (_name, goTo) => {
    const page = await openBuild({ cases, change: { "build/goTo": goTo } });
    await page.showAndGoOn();
    expect(screen.getByText("line 2 of 2")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    await page.showAndGoOn();
    expect(screen.getByText("Two lines done.")).toBeVisible();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("the end has the number of now, because Claude prepared lines in the meantime", async () => {
    let start = (_: unknown): void => undefined;
    const rounds = [roundToBuild(cases, { more: null }), new Promise((resolve) => (start = resolve))];
    const page = await openBuild({ change: { "build/getRound": () => rounds.shift(), "build/goTo": ({ line }) => (line ? null : { more: 3 }) } });
    await page.showAndGoOn();
    await page.showAndGoOn();
    await page.press("3 more lines");
    // They are ready, so the page of the wait never comes.
    expect(screen.getByText("Two lines done.")).toBeVisible();
    await act(async () => start(roundToBuild(FIVE.slice(2))));
    await wait(0);
    expect(screen.getByText("line 1 of 3")).toBeInTheDocument();
  });
});
