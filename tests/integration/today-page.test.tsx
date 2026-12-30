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
const reviewInMenu = () => menu().getByRole("button", { name: /^Review/ }).textContent;
/** Under "Show the meaning". */
const roundText = () => screen.getByText(/^\d+ cards?, about/).textContent;
const days = (last: string | null, ...thisMonth: string[]) => ({
  studyDays: { today: "2026-12-25", thisMonth, last, total: thisMonth.length + (last ? 13 : 0) },
});

describe("Today with cards", () => {
  it("shows one word in its sentence, no meaning, and no count as a title", async () => {
    await openToday(7);

    expect(screen.getByRole("heading", { name: "빵" })).toBeVisible();
    expect(screen.getByText("from At the bakery")).toBeVisible();
    expect(screen.queryByText("meaning 1")).toBeNull();
    expect(screen.queryByText("latin")).toBeNull();
    expect(roundText()).toBe("5 cards, about 2 minutes.The other 2 can wait.");
    expect(screen.getByText("The other 2 can wait.")).toBeVisible();
    for (const heading of screen.getAllByRole("heading")) {
      expect(heading.textContent).not.toMatch(/\d/);
    }
    expect(document.body.textContent).not.toMatch(/in a row|goal|7 days/i);
    await waitFor(() => expect(reviewInMenu()).toBe("Review7"));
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
    ["never studied", days(null), "Here is your first card."],
    ["studied today", days("2026-08-29", "2026-12-25"), "Here is your next card."],
    ["studied yesterday", days("2026-12-24", "2026-12-24"), "Here is your next card."],
    ["studied long ago", days("2026-08-29"), "Welcome back. Here is your first card."],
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

  it("goes on with the lesson", async () => {
    const { requests, user } = await openToday(2);
    expect(screen.getByText("sentence 7 of 30")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(requests.map(({ method }) => method)).toContain("content/listLibraryItems"));
  });
});

it.each([0, 2])("Today offers to read again when each lesson is finished (%i cards)", async (count) => {
  const { requests, user } = await openToday(count, { lesson: { ...pretendLesson, isFinished: true, sentenceNumber: 1 } });
  expect(screen.queryAllByText("finished")).toHaveLength(count === 0 ? 0 : 1);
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

  it("does not show three small texts, and no full stop", async () => {
    await openToday(7);
    expect(screen.getByText("from At the bakery")).toHaveClass(HIDDEN);
    expect(screen.getByText("The other 2 can wait.")).toHaveClass(HIDDEN);
    expect(screen.getByText(".")).toHaveClass(HIDDEN);
    // A screen reader still hears how far the lesson is.
    expect(screen.getByText("sentence 7 of 30")).toHaveClass("max-tablet:sr-only");
  });

  it("keeps the whole name of a lesson for a screen reader", async () => {
    await openToday(2, { lesson: { ...pretendLesson, title: longName } });
    expect(screen.getByRole("heading", { name: longName })).toHaveClass("max-tablet:truncate");
  });

  it("still says that a lesson is finished", async () => {
    await openToday(2, { lesson: { ...pretendLesson, isFinished: true } });
    expect(screen.getByText("finished").className).not.toMatch(/hidden|sr-only/);
  });

  it.each([[2, 52, false], [2, 53, true], [0, 53, true], [2, 80, true], [2, 81, false]])(
    "shows a bar where the squares are too narrow (%i cards, %i sentences)",
    async (count, sentenceCount, hasBar) => {
      vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(310);
      await openToday(count, { lesson: { ...pretendLesson, sentenceCount } });
      const squares = document.querySelector("i.flex-1")?.parentElement;
      expect(squares?.classList.contains(HIDDEN) ?? false).toBe(hasBar);
      // From 641 px it does not change.
      expect(document.querySelectorAll('[class~="tablet:hidden"][class~="h-[13px]"]')).toHaveLength(hasBar ? 1 : 0);
    },
  );
});

describe("Today without cards", () => {
  it("shows the lesson and its sentence", async () => {
    await openToday(0);

    expect(screen.getByRole("heading", { name: "No words to review now. Here is your lesson." })).toBeVisible();
    expect(screen.getByRole("heading", { name: "At the bakery" })).toBeVisible();
    expect(screen.getByText("빵 주세요")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Read from sentence 7" })).toBeVisible();
    expect(screen.queryByText("Or keep reading")).toBeNull();
    await waitFor(() => expect(reviewInMenu()).toBe("Review"));
  });

  it("starts with a lesson, and offers the basic words of the level", async () => {
    const { answers, requests, user } = await openToday(0, { lesson: null, ...days(null) });
    answers["review/getKnownWordOnboardingStatus"] = () => ({ shouldOnboard: true, availableSeedPacks: [] });
    await user.click(menu().getByRole("button", { name: "Settings" }));
    await user.click(menu().getByRole("button", { name: "Today" }));

    expect(await screen.findByText("Do you know some words already?")).toBeVisible();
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

describe("Listen and build", () => {
  const part = () => screen.queryByRole("heading", { name: "Listen and build" });
  const recentVocabulary = WORDS.slice(0, 5).map((surface, index) => ({
    reviewCardId: `v${index}`,
    surface,
    meaning: `meaning ${index + 1}`,
    createdAt: index,
    sourceContentItemId: "lesson:1",
  }));

  it.each([
    ["with cards", 2, {}],
    ["without cards", 0, {}],
    ["without a lesson", 0, { lesson: null }],
  ])("is on Today %s, without a number, and opens the page", async (_, count, change) => {
    const { answers, user } = await openToday(count, { ...change, hasLinesToBuild: true });
    answers["listen/getRound"] = () => ({ speed: "slow", lines: [], more: 0 });
    const sheet = part()!.closest("section")!;
    expect(sheet).toHaveTextContent("Hear a line, then put its words in order.");
    expect(sheet.textContent).not.toMatch(/\d/);
    await user.click(within(sheet).getByRole("button", { name: "Start" }));
    expect(window.location.pathname).toBe("/listen");
    window.history.replaceState(null, "", "/");
  });

  it.each([0, 2])("is not there when no line was heard (%i cards)", async (count) => {
    await openToday(count, { recentVocabulary });
    expect(part()).toBeNull();
    expect(document.querySelectorAll('[class*="nth-[n+4]"]')).toHaveLength(0);
  });

  it("takes the place of two words on a wide window", async () => {
    await openToday(2, { hasLinesToBuild: true, recentVocabulary });
    expect(document.querySelectorAll('[class*="nth-[n+4]:hidden"]')).toHaveLength(5);
  });
});

describe("both exercises", () => {
  const title = (name: string) => screen.queryByRole("heading", { name });

  it("stand in one sheet with two rows, without a number or a price", async () => {
    const { answers, requests, user } = await openToday(2, { hasLinesToBuild: true, hasMeaningsToBuild: true });
    const sheet = title("Build from meaning")!.closest("section")!;
    expect(title("Listen and build")!.closest("section")).toBe(sheet);
    expect(sheet).toHaveTextContent("See a meaning, then build the line in Korean.");
    expect(sheet.textContent).not.toMatch(/[\d$]|new/i);
    expect(requests.filter(({ method }) => method.startsWith("build/"))).toHaveLength(0);
    answers["build/getRound"] = () => ({ speed: "slow", language: "en", lines: [], more: 0, isNothingGood: false });
    const [listen, build] = within(sheet).getAllByRole("button", { name: "Start" });
    expect(listen).toHaveAccessibleDescription("Listen and build");
    expect(build).toHaveAccessibleDescription("Build from meaning");
    await user.click(build!);
    expect(window.location.pathname).toBe("/build");
    window.history.replaceState(null, "", "/");
  });

  it.each([[true, false], [false, true], [false, false]])("only the ones with a line to use (%s, %s)", async (hasLinesToBuild, hasMeaningsToBuild) => {
    await openToday(0, { hasLinesToBuild, hasMeaningsToBuild });
    expect(title("Listen and build") !== null).toBe(hasLinesToBuild);
    expect(title("Build from meaning") !== null).toBe(hasMeaningsToBuild);
    expect(screen.queryAllByRole("button", { name: "Start" })).toHaveLength(Number(hasLinesToBuild) + Number(hasMeaningsToBuild));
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

it("the number in the menu follows each rating, a known word and Undo", async () => {
  const { user } = await openToday(3, {}, 1);
  await waitFor(() => expect(reviewInMenu()).toBe("Review3"));

  await user.keyboard(" 3");
  expect(await screen.findByText("One word done.")).toBeVisible();
  await waitFor(() => expect(reviewInMenu()).toBe("Review2"));

  await user.click(screen.getByRole("button", { name: "1 more word" }));
  await user.click(await screen.findByRole("button", { name: "I know this word" }));
  await screen.findByRole("heading", { name: "집" });
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(await screen.findByRole("heading", { name: "물" })).toBeVisible();

  await user.keyboard(" 3");
  await screen.findByText("One word done.");
  await waitFor(() => expect(reviewInMenu()).toBe("Review1"));
});
