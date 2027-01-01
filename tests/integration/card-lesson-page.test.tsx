// @vitest-environment jsdom

import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import type { CardLessonState, CardWord } from "../../packages/domain/src/content/index.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";
import { says } from "../setup/text.js";
import { roleOf } from "../setup/links.js";

const WORDS: CardWord[] = [
  { reviewCardId: "c1", word: "우산", meaning: "umbrella", lastRating: "again" },
  { reviewCardId: "c2", word: "빌려주세요", meaning: "please lend me", lastRating: "hard" },
  { reviewCardId: "c3", word: "창문", meaning: null, lastRating: "good" },
  { reviewCardId: "c4", word: "젖었어요", meaning: "got wet", lastRating: "easy" },
];
const MADE = libraryLesson("generated:99", "My words, 26 December", { sourceType: "generated" });
const LIMIT = "You reached the limit for new AI and audio requests. Try again in 12 minutes.";
const STAYS = "The lesson was not saved. Your words stay here.";

beforeEach(() => void vi.useFakeTimers({ shouldAdvanceTime: true }));
afterEach(() => {
  cleanup();
  endPretendServer();
  vi.useRealTimers();
});

interface Options {
  words?: CardWord[];
  nextRoundSize?: number;
  state?: CardLessonState;
  isPhone?: boolean;
  lessons?: ReturnType<typeof libraryLesson>[];
  change?: Record<string, (input: any) => unknown>;
}

async function open(address: string, { change = {}, isPhone = false, lessons = [libraryLesson("market", "Weekend at the market")], nextRoundSize = 0, state = { status: "none" }, words = WORDS }: Options = {}) {
  const now = { state };
  const server = libraryServer(lessons, {
    "content/getCardWords": () => ({ words, nextRoundSize }),
    "content/getCardLesson": () => now.state,
    "content/startCardLesson": () => (now.state = { status: "making", startedAt: 1 }),
    "content/closeCardLesson": () => (now.state = { status: "none" }),
    ...change,
  });
  pretendWindow({ isPhone });
  openAddress(address);
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<ContentLibraryScreen />);
  await act(() => vi.advanceTimersByTimeAsync(20));
  return {
    ...server,
    user,
    pass: (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms)),
    /** Clicks, and waits for the answer of the server. */
    async click(name: string | RegExp) {
      await user.click(button(name));
      await act(() => vi.advanceTimersByTimeAsync(20));
    },
    finish(next: CardLessonState) {
      now.state = next;
      if (next.status === "ready") {
        server.list.lessons = [MADE, ...server.list.lessons];
      }
    },
  };
}

const button = (name: string | RegExp) => screen.getByRole(roleOf(name), { name });
const PAGE = "/library/add/cards";

describe("From your cards", () => {
  it("is the second way, and shows the words with their meaning and last rating", async () => {
    const { user } = await open("/library/add");
    const ways = within(screen.getByRole("group", { name: "Ways to add a lesson" })).getAllByRole("button");
    expect(ways[1]).toHaveTextContent("From your cardsThe words you reviewed last");

    await user.click(ways[1]!);
    expect(document.title).toBe("From your cards - Sona");
    expect(await screen.findByRole("heading", { name: "The words you reviewed last" })).toBeVisible();
    const items = screen.getAllByRole("listitem").map((item) => item.textContent);
    expect(items).toHaveLength(4);
    for (const [index, parts] of [["우산", "umbrella", "Again"], ["빌려주세요", "please lend me", "Hard"], ["창문", "No meaning yet.", "Good"], ["젖었어요", "got wet", "Easy"]].entries()) {
      parts.forEach((part) => expect(items[index]).toContain(part));
    }
    expect(screen.getByText(says("Sona writes 10 easy sentences with these 4 words, for your level 초급."))).toBeVisible();
    expect(screen.getByText("Your review dates stay the same.")).toBeVisible();
    // There is nothing to choose.
    expect(screen.queryByText("Level")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("with 6 words, the text has no number of words", async () => {
    await open(PAGE, { words: [...WORDS, { ...WORDS[0]!, reviewCardId: "c5" }, { ...WORDS[0]!, reviewCardId: "c6" }] });
    expect(screen.getByText(says("Sona writes 10 easy sentences with these words, for your level 초급."))).toBeVisible();
  });

  it("sends the words of the page once, waits, and opens the new lesson", async () => {
    const { asked, click, finish, pass, user } = await open(PAGE);
    await click("Make 10 sentences");
    expect(asked("content/startCardLesson").map(({ input }) => input)).toEqual([{ reviewCardIds: ["c1", "c2", "c3", "c4"] }]);

    const working = button("Making 10 sentences...");
    expect(screen.getByText("This can take up to 2 minutes. You can leave this page. The lesson then waits in your Library.")).toBeVisible();
    await user.click(working);
    expect(asked("content/startCardLesson")).toHaveLength(1);

    finish({ status: "ready", contentItemId: MADE.id });
    await pass(2000);
    await pass(50);
    expect(screen.getByRole("region", { name: "Reading view" })).toBeVisible();
    expect(window.location.pathname).toBe("/lessons/99");
    expect(screen.queryByText("This lesson is not in your Library")).toBeNull();
  });

  it("shows a lesson that is made already, also after a refresh, and opens it", async () => {
    const { finish, pass } = await open(PAGE, { state: { status: "making", startedAt: 1 } });
    expect(button("Making 10 sentences...")).toBeVisible();
    finish({ status: "ready", contentItemId: MADE.id });
    await pass(2000);
    await pass(50);
    expect(screen.getByRole("region", { name: "Reading view" })).toBeVisible();
  });

  it("does not open the lesson of last time", async () => {
    const { pass } = await open(PAGE, { state: { status: "ready", contentItemId: MADE.id } });
    await pass(4000);
    expect(button("Make 10 sentences")).toBeVisible();
    expect(window.location.pathname).toBe(PAGE);
  });

  it("goes on waiting when one question gets no answer", async () => {
    const { answers, finish, pass } = await open(PAGE, { state: { status: "making", startedAt: 1 } });
    const good = answers["content/getCardLesson"]!;
    answers["content/getCardLesson"] = () => new Error("offline");
    await pass(2000);
    expect(button("Making 10 sentences...")).toBeVisible();
    answers["content/getCardLesson"] = good;
    finish({ status: "failed", message: LIMIT, canTryAgainNow: false });
    await pass(2000);
    expect(screen.getByRole("alert")).toHaveTextContent(`${LIMIT}${STAYS}`);
  });

  it("says why it failed, and what to do", async () => {
    const { click, finish, pass } = await open(PAGE);
    await click("Make 10 sentences");
    finish({ status: "failed", message: "Claude does not answer. Try again later.", canTryAgainNow: false });
    await pass(2000);
    expect(screen.getByRole("alert")).toHaveTextContent(`Claude does not answer. Try again later.${STAYS}`);

    await click("Make 10 sentences");
    expect(screen.queryByRole("alert")).toBeNull();
    finish({ status: "failed", message: "Only 3 of the 6 words fit in the sentences.", canTryAgainNow: true });
    await pass(2000);
    expect(screen.getByRole("alert")).toHaveTextContent("Only 3 of the 6 words fit in the sentences.The lesson was not saved. Try again.");
  });

  it("says when the words are not the same any more", async () => {
    const { click } = await open(PAGE, { change: { "content/startCardLesson": () => new Refusal(409, "Your cards have changed. Reload the page.") } });
    await click("Make 10 sentences");
    expect(screen.getByRole("alert")).toHaveTextContent("Your cards have changed. Reload the page.");
    expect(button("Reload")).toBeEnabled();
    expect(button("Make 10 sentences")).toBeEnabled();
  });

  it("needs 3 words: save some, or review some", async () => {
    const { user } = await open(PAGE, { words: WORDS.slice(0, 1) });
    expect(screen.getByRole("heading", { name: "Save some words first." })).toBeVisible();
    expect(screen.getByText("This lesson needs 3 words that you reviewed. You have 1.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Make 10 sentences" })).toBeNull();
    await user.click(button("Open the Library"));
    expect(window.location.pathname).toBe("/library");
    cleanup();
    endPretendServer();

    const next = await open(PAGE, { words: [], nextRoundSize: 5 });
    expect(screen.getByRole("heading", { name: "Review some words first." })).toBeVisible();
    expect(screen.getByText("This lesson needs 3 words that you reviewed. You have 0.")).toBeVisible();
    await next.user.click(button("Review 5 words"));
    expect(window.location.pathname).toBe("/review");
  });

  it("can load the words again", async () => {
    const { answers, user } = await open(PAGE, { change: { "content/getCardWords": () => new Error("offline") } });
    expect(screen.getByRole("alert")).toBeVisible();
    answers["content/getCardWords"] = () => ({ words: WORDS, nextRoundSize: 0 });
    await user.click(button("Try again"));
    expect(await screen.findByRole("button", { name: "Make 10 sentences" })).toBeVisible();
  });

  it("is a page of its own on a phone", async () => {
    const { click } = await open("/library/add", { isPhone: true });
    await click(/^From your cards/);
    expect(screen.getByRole("heading", { level: 1, name: "From your cards" })).toBeVisible();
    expect(button("Make 10 sentences")).toBeVisible();
  });
});

describe("the Library", () => {
  const MAKING = "Sona is making a lesson from your cards.";
  const FAILED = "The lesson from your cards was not saved.";

  it("says that a lesson is made, and then shows it", async () => {
    const { asked, finish, pass } = await open("/library", { state: { status: "making", startedAt: 1 } });
    expect(screen.getByText(MAKING)).toBeVisible();
    finish({ status: "ready", contentItemId: MADE.id });
    await pass(5000);
    await pass(50);
    expect(screen.queryByText(MAKING)).toBeNull();
    expect(button("Open My words, 26 December")).toBeVisible();
    const count = asked("content/getCardLesson").length;
    await pass(20_000);
    expect(asked("content/getCardLesson")).toHaveLength(count);
  });

  it("shows a lesson that was ready before the page changed", async () => {
    const { finish, user } = await open(PAGE, { state: { status: "making", startedAt: 1 } });
    finish({ status: "ready", contentItemId: MADE.id });
    await user.click(button("Back to Library"));
    expect(await screen.findByRole("link", { name: "Open My words, 26 December" })).toBeVisible();
  });

  it("says why it failed until Close is clicked", async () => {
    const { asked, user } = await open("/library", { state: { status: "failed", message: LIMIT, canTryAgainNow: false } });
    expect(screen.getByRole("alert")).toHaveTextContent(`${FAILED}${LIMIT}`);
    await user.click(button("Close"));
    expect(screen.queryByText(FAILED)).toBeNull();
    expect(asked("content/closeCardLesson")).toHaveLength(1);
    // The button that had the focus is gone.
    expect(button("Open Weekend at the market")).toHaveFocus();
  });

  it("says both also when there are no lessons, and then shows the first one", async () => {
    const { finish, pass } = await open("/library", { lessons: [], state: { status: "making", startedAt: 1 } });
    expect(screen.getByRole("heading", { name: "No lessons yet" })).toBeVisible();
    expect(screen.getByText(MAKING)).toBeVisible();
    finish({ status: "ready", contentItemId: MADE.id });
    await pass(5000);
    await pass(50);
    expect(button("Open My words, 26 December")).toBeVisible();

    cleanup();
    endPretendServer();
    await open("/library", { lessons: [], state: { status: "failed", message: LIMIT, canTryAgainNow: false } });
    expect(screen.getByRole("alert")).toHaveTextContent(`${FAILED}${LIMIT}`);
  });

  it("Try again opens the page with the reason, and does not start", async () => {
    const { asked, pass, user } = await open("/library", { state: { status: "failed", message: LIMIT, canTryAgainNow: false } });
    await user.click(button("Try again"));
    await pass(20);
    expect(window.location.pathname).toBe(PAGE);
    expect(screen.getByRole("alert")).toHaveTextContent(LIMIT);
    expect(asked("content/startCardLesson")).toHaveLength(0);

    // The reason was read there, so the Library does not say it again.
    await user.click(button("Back to Library"));
    await pass(20);
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("says nothing when there is no such lesson, or the server does not know", async () => {
    await open("/library", { change: { "content/getCardLesson": () => new Refusal(404, "Not found.") } });
    expect(button("Open Weekend at the market")).toBeVisible();
    expect(screen.queryByText(MAKING)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
