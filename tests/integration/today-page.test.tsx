// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import type { HomeDashboardSnapshot } from "../../packages/domain/src/content/home-dashboard.js";
import { KNOWN_WORD_SEED_PACKS_BY_ID } from "../../packages/domain/src/content/known-word-seeds.js";
import { endPretendServer, pretendServer, Refusal } from "../setup/pretend-server.js";
import { pretendLesson, reviewAnswers, reviewCard } from "../setup/review-cards.js";

// The real pages with the real web client. Only the server is made up.
const WORDS = ["빵", "물", "집", "문", "책", "밥", "산"];
const cards = (count: number) =>
  WORDS.slice(0, count).map((word, index) => {
    const card = reviewCard(`c${index + 1}`, word, `meaning ${index + 1}`);
    return { ...card, back: { ...card.back, romanization: "latin", sentenceContext: `이 ${word} 좋아요` } };
  });

afterEach(() => {
  cleanup();
  endPretendServer();
});

async function openToday(count: number, change: Partial<HomeDashboardSnapshot> = {}, roundSize = 5) {
  const review = reviewAnswers(cards(count), roundSize);
  const today = review.answers["shell/getHomeDashboard"]!;
  const server = pretendServer({
    ...review.answers,
    "shell/getHomeDashboard": () => ({ ...(today({}) as HomeDashboardSnapshot), ...change }),
    "content/listLibraryItems": () => [],
    "settings/getThemePreference": () => "system",
  });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await screen.findByRole("region", { name: "Study days" });
  return { ...review, ...server, user };
}

const menu = () => within(screen.getByRole("navigation", { name: "Main menu" }));
const menuItems = () => menu().getAllByRole("button").map(({ textContent }) => textContent);
/** The three sheets, in their order. */
const sheets = () => within(screen.getAllByRole("list")[0]!).getAllByRole("listitem");
const sheet = (name: string) => screen.getByRole("heading", { level: 2, name }).closest("li")!;
const filled = () => screen.getAllByRole("button").filter(({ className }) => className.includes("bg-(--btn)"));
const roundText = () => screen.getByText(/^\d+ cards?, about/).textContent;
const days = (last: string | null, ...thisMonth: string[]) => ({
  studyDays: { today: "2026-12-25", thisMonth, last, total: thisMonth.length + (last ? 13 : 0) },
});

const WAITS = { waitingRound: { line: 3, lineCount: 5 }, language: "id" } as const;
const LISTEN_WAITS = { waitingListenRound: { line: 2, lineCount: 4 }, language: "id" } as const;
const LINES = { hasLinesToBuild: true, hasMeaningsToBuild: true };

describe("Today with cards", () => {
  it("has three sheets with their numbers, and one filled button", async () => {
    await openToday(7, { ...LINES, language: "id" });
    expect(sheets().map((one) => one.querySelector(".pen")!.textContent + one.querySelector("h2")!.textContent)).toEqual([
      "1Cards", "2Lesson", "3Exercises",
    ]);
    expect(filled().map(({ textContent }) => textContent)).toEqual(["Show the meaningspace"]);
    expect(menuItems()).toEqual(["Today", "Library", "Settings"]);
    expect(document.body.textContent).not.toMatch(/Words you saved last|in a row|goal|done/i);
  });

  it("shows one word in its sentence, no meaning, and no count as a title", async () => {
    await openToday(7);
    const cards = sheet("Cards");
    expect(within(cards).getByRole("heading", { level: 3, name: "빵" })).toBeVisible();
    expect(cards).toHaveTextContent("이 빵 좋아요");
    expect(cards).not.toHaveTextContent("At the bakery");
    expect(screen.queryByText("meaning 1")).toBeNull();
    expect(screen.queryByText("latin")).toBeNull();
    expect(roundText()).toBe("5 cards, about 2 minutes.The other 2 can wait.");
    for (const heading of screen.getAllByRole("heading")) {
      expect(heading.textContent).not.toMatch(/\d/);
    }
  });

  it.each([
    [1, 5, "1 card, about 1 minute."],
    [3, 5, "3 cards, about 1 minute."],
    [6, 5, "5 cards, about 2 minutes.The other one can wait."],
    [7, 1, "1 card, about 1 minute.The other 6 can wait."],
  ])("%i due cards and rounds of %i", async (count, roundSize, text) => {
    await openToday(count, {}, roundSize);
    expect(roundText()).toBe(text);
  });

  it.each([
    ["never studied", days(null), "This is for today."],
    ["studied today", days("2026-08-29", "2026-12-25"), "This is for today."],
    ["studied yesterday", days("2026-12-24", "2026-12-24"), "This is for today."],
    ["studied long ago", days("2026-08-29"), "Welcome back. This is for today."],
  ])("%s", async (_, change, text) => {
    await openToday(2, change);
    expect(screen.getByRole("heading", { level: 1, name: text })).toBeVisible();
  });

  it("needs two keys for one rating", async () => {
    const { saved, user } = await openToday(3);

    await user.keyboard(" ");
    expect(await screen.findByText("meaning 1")).toBeVisible();
    await user.keyboard("3");

    await waitFor(() => expect(saved).toEqual([{ reviewCardId: "c1", rating: "good" }]));
    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.queryByText("meaning 2")).toBeNull();
  });

  it("opens the answer only of its own card", async () => {
    const { take, user } = await openToday(3);
    take("c1"); // Rated on another device.

    await user.click(screen.getByRole("button", { name: /^Show the meaning/ }));

    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.queryByText("meaning 2")).toBeNull();
  });

  it("space on a button presses that button", async () => {
    const { answers, user } = await openToday(3, LINES);
    answers["listen/getRound"] = () => ({ speed: "slow", lines: [], more: 0 });
    screen.getAllByRole("button", { name: "Start" })[0]!.focus();
    await user.keyboard(" ");
    expect(window.location.pathname).toBe("/listen");
    window.history.replaceState(null, "", "/");
  });

  it("goes on with the lesson", async () => {
    const { requests, user } = await openToday(2);
    expect(screen.getByText("sentence 7 of 30")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(requests.map(({ method }) => method)).toContain("content/listLibraryItems"));
  });
});

it.each([0, 2])("Today offers to read again when each lesson is finished (%i cards)", async (count) => {
  const { requests, user } = await openToday(count, { lesson: { ...pretendLesson, isFinished: true, sentenceNumber: 1 } });
  expect(within(sheet("Lesson")).getByText("finished")).toBeVisible();
  expect(screen.queryByText(/sentence 1|1 of 30/)).toBeNull();
  // All 30 squares are red, and none is the one of now.
  const squares = [...document.querySelectorAll("i")].filter((square) => square.className.includes("max-w-[9px]"));
  expect(squares).toHaveLength(30);
  expect(squares.every((square) => square.className.includes("bg-(--red)"))).toBe(true);
  await user.click(screen.getByRole("button", { name: "Read again" }));
  await waitFor(() => expect(requests.map(({ method }) => method)).toContain("content/listLibraryItems"));
});

describe("Today on a phone", () => {
  // The test has no CSS, so it looks at the classes. The sizes are measured in a real browser.
  const HIDDEN = "max-tablet:hidden";
  const longName = "A very long name of a lesson about the weather in the mountains";

  it("has no line above the sheets, only a title for a screen reader", async () => {
    await openToday(7);
    expect(screen.getByRole("heading", { level: 1 })).toHaveClass("max-desktop:sr-only");
  });

  it("does not say how many cards can wait, and has no full stop", async () => {
    await openToday(7);
    expect(screen.getByText("The other 2 can wait.")).toHaveClass("max-desktop:hidden");
    expect(screen.getByText(".")).toHaveClass("max-desktop:hidden");
    // A screen reader still hears how far the lesson is.
    expect(screen.getByText("sentence 7 of 30")).toHaveClass("max-tablet:sr-only");
  });

  it("has one text for each exercise: the round that waits, what to do first, or what it is", async () => {
    await openToday(2, { ...WAITS, hasMeaningsToBuild: true });
    const [listen, build] = [sheet("Exercises")].flatMap((one) => [...one.querySelectorAll("h3")]).map((title) => title.parentElement!);
    const seen = (one: Element) =>
      [...one.querySelectorAll("p")].filter(({ className }) => !className.split(" ").includes(HIDDEN)).map(({ textContent }) => textContent);
    expect(seen(listen!)).toEqual(["Play a lesson first. Its lines come here."]);
    expect(seen(build!)).toEqual(["line 3 of 5"]);
    // From 641 px both have both.
    expect(listen).toHaveTextContent("Hear a line, then put its words in order.");
    expect(build).toHaveTextContent("See a meaning, then build the line in Korean.");
  });

  it("keeps the whole name of a lesson for a screen reader", async () => {
    await openToday(2, { lesson: { ...pretendLesson, title: longName } });
    expect(screen.getByRole("heading", { name: longName })).toHaveClass("max-tablet:truncate");
  });

  it("keeps the whole sentence of a card for a screen reader, with two rows on a phone", async () => {
    const sentence = "아침에 시장에서 사과와 배를 사고 친구 집에서 차를 마셨어요.";
    const [card] = cards(1);
    await openToday(1, { firstCard: { ...card!, back: { ...card!.back, sentenceContext: sentence } } });
    expect(within(sheet("Cards")).getByText((_, one) => one!.tagName === "P" && one!.textContent === sentence)).toHaveClass("max-tablet:line-clamp-2");
  });

  it("still says that a lesson is finished", async () => {
    await openToday(2, { lesson: { ...pretendLesson, isFinished: true } });
    expect(screen.getByText("finished").className).not.toMatch(/hidden|sr-only/);
  });

  it.each([[2, 52, false], [2, 53, true], [0, 53, true], [2, 80, true]])(
    "shows a bar where the squares are too narrow (%i cards, %i sentences)",
    async (count, sentenceCount, hasBar) => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(310);
      await openToday(count, { lesson: { ...pretendLesson, sentenceCount } });
      // At each width, because a sheet on a computer is not wider.
      expect(document.querySelectorAll("i.flex-1")).toHaveLength(hasBar ? 0 : sentenceCount);
      expect(document.querySelectorAll('[class~="h-[13px]"][class~="max-w-[640px]"]')).toHaveLength(hasBar ? 1 : 0);
    },
  );
});

describe("Today without cards", () => {
  it("keeps the first sheet, and the lesson has the filled button", async () => {
    await openToday(0, LINES);
    expect(sheets()).toHaveLength(3);
    expect(within(sheet("Cards")).getByText("No words to review now.")).toBeVisible();
    expect(within(sheet("Cards")).queryByRole("button")).toBeNull();
    expect(within(sheet("Lesson")).getByRole("heading", { name: "At the bakery" })).toBeVisible();
    expect(within(sheet("Lesson")).getByText("빵 주세요")).toBeVisible();
    expect(filled().map(({ textContent }) => textContent)).toEqual(["Continue"]);
    expect(screen.getByText("sentence 7 of 30")).toBeVisible();
  });

  it("with a card and no lesson, the second sheet offers to add one", async () => {
    const { user } = await openToday(1, { lesson: null });
    expect(within(sheet("Lesson")).getByText("No lesson yet.")).toBeVisible();
    expect(filled().map(({ textContent }) => textContent)).toEqual(["Show the meaningspace"]);
    await user.click(within(sheet("Lesson")).getByRole("button", { name: "Add a lesson" }));
    expect(await screen.findByRole("region", { name: "Add a lesson" })).toBeVisible();
  });

  it("starts with a lesson, and offers the basic words of the level", async () => {
    const { answers, requests, user } = await openToday(0, { lesson: null, ...days(null) });
    answers["review/getKnownWordOnboardingStatus"] = () => ({ shouldOnboard: true, availableSeedPacks: [] });
    await user.click(menu().getByRole("button", { name: "Settings" }));
    await user.click(menu().getByRole("button", { name: "Today" }));

    expect(await screen.findByText("Do you know some words already?")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1, name: "Welcome to Sona." })).toBeVisible();
    expect(filled().map(({ textContent }) => textContent)).toEqual(["Add your first lesson"]);
    expect(screen.getByText("A day counts after your first card.")).toBeVisible();

    answers["settings/getStudyPreferences"] = () => new Refusal(500, "Something went wrong in Sona.");
    await user.click(screen.getByRole("button", { name: "Add basic words" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The words were not added.");

    answers["settings/getStudyPreferences"] = () => ({ koreanLevel: "topik-ii-core" });
    answers["review/completeKnownWordOnboarding"] = () => ({ insertedCount: 16, onboardingCompletedAt: 1 });
    await user.click(screen.getByRole("button", { name: "Add basic words" }));
    expect(await screen.findByText("16 words added. Sona does not make cards for them.")).toBeVisible();
    expect(requests.at(-1)!.input).toEqual({
      seedPackId: "topik-ii-core",
      selectedWords: KNOWN_WORD_SEED_PACKS_BY_ID.get("topik-ii-core")!.words,
    });

    await user.click(screen.getByRole("button", { name: "Add your first lesson" }));
    expect(await screen.findByRole("region", { name: "Add a lesson" })).toBeVisible();
  });
});

describe("the exercises", () => {
  const exercise = (name: string) => within(screen.getByRole("heading", { level: 3, name }).parentElement!);
  const squares = (name: string) => screen.getByRole("heading", { level: 3, name }).parentElement!.querySelector('[lang="ko"] .sr-only')!.textContent;

  it("stand in one sheet, without a number or a price, and open their pages", async () => {
    const { answers, requests, user } = await openToday(2, { ...LINES, language: "id" });
    expect(sheet("Exercises").querySelectorAll("h3")).toHaveLength(2);
    // After its own number.
    expect(sheet("Exercises").textContent!.slice(1)).not.toMatch(/[\d$]|new/i);
    expect(requests.filter(({ method }) => /^(build|listen)\//.test(method))).toEqual([]);
    expect([squares("Listen and build"), squares("Build from meaning")]).toEqual(["소리", "의미"]);

    answers["listen/getRound"] = () => ({ speed: "slow", lines: [], more: 0 });
    answers["build/getRound"] = () => ({ speed: "slow", language: "en", lines: [], more: 0, isNothingGood: false });
    const listen = exercise("Listen and build").getByRole("button", { name: "Start" });
    expect(listen).toHaveAccessibleDescription("Listen and build");
    await user.click(listen);
    expect(window.location.pathname).toBe("/listen");
    await user.click(await screen.findByRole("button", { name: "Back to Today" }));
    const build = await screen.findAllByRole("button", { name: "Start" });
    expect(build[1]).toHaveAccessibleDescription("Build from meaning");
    await user.click(build[1]!);
    expect(window.location.pathname).toBe("/build");
    window.history.replaceState(null, "", "/");
  });

  it.each([
    ["id", ["bunyi", "arti"]],
    ["en", ["sound", "meaning"]],
    [undefined, []],
  ] as const)("have their red words in the language of Meanings (%s)", async (language, words) => {
    await openToday(2, { ...LINES, ...(language && { language }) });
    const red = [...sheet("Exercises").querySelectorAll(".pen")].slice(1);
    expect(red.map(({ textContent }) => textContent)).toEqual(words);
    expect(red.every((word) => word.closest('[aria-hidden="true"]'))).toBe(true);
  });

  it.each([[true, false], [false, true], [false, false]])("are both there, and say what to do first (%s, %s)", async (hasLinesToBuild, hasMeaningsToBuild) => {
    await openToday(0, { hasLinesToBuild, hasMeaningsToBuild, language: "id" });
    for (const [name, hasLines, first] of [
      ["Listen and build", hasLinesToBuild, "Play a lesson first. Its lines come here."],
      ["Build from meaning", hasMeaningsToBuild, "Play a lesson and open its meanings first. Its lines come here."],
    ] as const) {
      expect(exercise(name).queryAllByRole("button", { name: "Start" })).toHaveLength(Number(hasLines));
      expect(exercise(name).queryAllByText(first)).toHaveLength(Number(!hasLines));
      expect(squares(name).trim() === "").toBe(!hasLines);
    }
  });

  it.each([[true], [false]])("go on with a round that waits, also when there is no line for a new one (%s)", async (hasMeaningsToBuild) => {
    await openToday(2, { ...WAITS, hasLinesToBuild: true, hasMeaningsToBuild });
    const build = exercise("Build from meaning");
    expect(build.getByRole("button", { name: "Continue" })).toHaveAccessibleDescription("Build from meaning line 3 of 5");
    expect(build.queryByRole("button", { name: "Start" })).toBeNull();
    expect(build.queryByText(/first\. Its lines/)).toBeNull();
    const five = [...build.getByText("line 3 of 5").querySelectorAll("i")];
    expect(five.map(({ className }) => (className.includes("bg-(--red)") ? "done" : className.includes("bg-(--hl)") ? "now" : "later"))).toEqual([
      "done", "done", "now", "later", "later",
    ]);
    expect(exercise("Listen and build").getByRole("button", { name: "Start" })).toBeVisible();
    expect(filled()).toHaveLength(1);
  });

  it.each([[true], [false]])("the same for Listen and build (%s)", async (hasLinesToBuild) => {
    await openToday(2, { ...LISTEN_WAITS, hasLinesToBuild, hasMeaningsToBuild: true });
    const listen = exercise("Listen and build");
    expect(listen.getByRole("button", { name: "Continue" })).toHaveAccessibleDescription("Listen and build line 2 of 4");
    expect(listen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(listen.queryByText(/first\. Its lines/)).toBeNull();
    expect(listen.getByText("line 2 of 4").querySelectorAll("i")).toHaveLength(4);
    expect(exercise("Build from meaning").getByRole("button", { name: "Start" })).toBeVisible();
    expect(filled()).toHaveLength(1);
  });

  it("both can wait, each with its own line", async () => {
    await openToday(2, { ...WAITS, ...LISTEN_WAITS, ...LINES });
    expect(exercise("Listen and build").getByText("line 2 of 4")).toBeVisible();
    expect(exercise("Build from meaning").getByText("line 3 of 5")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
    expect(filled()).toHaveLength(1);
  });
});

it("the calendar shows today and the study days", async () => {
  await openToday(1, days("2026-12-24", "2026-12-02", "2026-12-24"));

  const calendar = within(screen.getByRole("region", { name: "Study days" }));
  expect(calendar.getByRole("heading", { name: "December" })).toBeVisible();
  const squares = calendar.getAllByRole("listitem");
  expect(squares).toHaveLength(31);
  expect(squares.filter((day) => /studied/.test(day.textContent!)).map((day) => parseInt(day.textContent!))).toEqual([2, 24]);
  expect(squares.find((day) => day.getAttribute("aria-current") === "date")).toHaveTextContent("25");
  expect(calendar.getByText(/^15 study days so far\./)).toHaveTextContent("Last study 24 December.");
});

describe("Today in the menu", () => {
  const today = () => menu().getByRole("button", { name: "Today" });
  const asks = (requests: Array<{ method: string }>, name: string) => requests.filter(({ method }) => method === name).length;

  it("asks the numbers again when Today is open, keeps the page until then, and goes to its top", async () => {
    let answer = () => {};
    const { answers, giveBack, requests, take, user } = await openToday(1);
    take("c1");
    giveBack(cards(2)[1]!);
    const dashboard = answers["shell/getHomeDashboard"]!;
    answers["shell/getHomeDashboard"] = () => new Promise((resolve) => (answer = () => resolve(dashboard({}))));
    const main = screen.getByRole("main");
    main.scrollTop = 200;

    await user.click(today());
    expect(asks(requests, "shell/getHomeDashboard")).toBe(2);
    expect(main.scrollTop).toBe(0);
    expect(screen.getByRole("heading", { name: "빵" })).toBeVisible();
    answer();
    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.getByRole("main")).toBe(main);
  });

  it("is marked at the end of a round of cards, and opens Today at its top", async () => {
    const { requests, user } = await openToday(2, {}, 1);
    const before = screen.getByRole("main");
    await user.keyboard(" ");
    await screen.findByText("meaning 1");
    // The round is another page, so it starts at its own top.
    expect(screen.getByRole("main")).not.toBe(before);
    expect(screen.queryByRole("navigation", { name: "Main menu" })).toBeNull();
    await user.keyboard("3");
    await screen.findByText("One word done.");
    expect(menuItems()).toEqual(["Today", "Library", "Settings"]);
    expect(today()).toHaveAttribute("aria-current", "page");
    const end = screen.getByRole("main");
    const count = asks(requests, "review/getQueue");

    await user.click(today());
    expect(window.location.pathname).toBe("/");
    expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();
    expect(screen.getByRole("main")).not.toBe(end);
    expect(asks(requests, "review/getQueue")).toBe(count);
  });

  it("the Library and Settings do not ask for the cards", async () => {
    const { requests, user } = await openToday(2);
    for (const name of ["Library", "Settings"]) {
      await user.click(menu().getByRole("button", { name }));
      expect(menu().getByRole("button", { name })).toHaveAttribute("aria-current", "page");
      expect(menuItems()).toEqual(["Today", "Library", "Settings"]);
    }
    expect(asks(requests, "review/getQueue")).toBe(0);
    await user.click(today());
  });
});
