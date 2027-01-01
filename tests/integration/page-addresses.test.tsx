// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, place, pretendWindow } from "../setup/library.js";
import { loginEnded, endPretendServer } from "../setup/pretend-server.js";
import { roleOf } from "../setup/links.js";

const KEY = { configured: true, lastValidatedAt: null, lastValidationState: "idle" };
const MARKET = "article:article-paste%3A1798251867642:1798251867642";
const LESSONS = [
  libraryLesson(MARKET, "Weekend at the market", { place: place(2, 90) }),
  libraryLesson("generated:made%3A17:1798251867653", "At the bakery", { sourceType: "generated" }),
];

afterEach(() => {
  cleanup();
  endPretendServer();
});

/** Opens Sona at an address, as a bookmark or a refresh does. */
async function openSona(address: string, { isPhone = false, ...change }: Record<string, any> = {}) {
  const server = libraryServer(LESSONS, {
    "shell/getHomeDashboard": () => ({
      generatedAt: 1,
      dueCount: 0,
      roundSize: 5,
      firstCard: null,
      recentVocabulary: [],
      lesson: { contentItemId: MARKET, title: "Weekend at the market", sentence: "첫 문장.", sentenceNumber: 1, sentenceCount: 3 },
      studyDays: { today: "2026-12-26", thisMonth: [], last: null, total: 0 },
    }),
    "review/getQueue": () => ({ dueCount: 0, roundSize: 5, cards: [] }),
    "review/getKnownWordOnboardingStatus": () => ({ shouldShow: false }),
    "listen/getRound": () => ({ speed: "slow", lines: [], more: 0 }),
    "build/getRound": () => ({ speed: "slow", language: "en", lines: [], more: 0, isNothingGood: false }),
    "settings/getThemePreference": () => "system",
    "settings/getStudyPreferences": () => ({
      voiceKeyStatus: KEY,
      textKeyStatus: KEY,
      voiceName: "Hyunsu",
      roundSize: 5,
      koreanLevel: "topik-i-core",
    }),
    "content/createArticleFromPaste": () => {
      const item = libraryLesson("article:new:1798251867999", "A new lesson");
      return { ok: true, item, blocks: [] };
    },
    ...change,
  });
  pretendWindow({ isPhone });
  openAddress(address);
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  return { ...server, user: userEvent.setup() };
}

const address = () => window.location.pathname + window.location.search;
const back = () => act(() => window.history.back());
const forward = () => act(() => window.history.forward());
const titleIs = (title: string) => waitFor(() => expect(document.title).toBe(`${title} - Sona`));
const at = async (expected: string, title: string) => {
  await titleIs(title);
  expect(address()).toBe(expected);
};
const press = async (user: ReturnType<typeof userEvent.setup>, name: string | RegExp) =>
  user.click(await screen.findByRole(roleOf(name), { name }));
const menu = async (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(within(await screen.findByRole("navigation", { name: "Main menu" })).getByRole(roleOf(name), { name }));
const question = () => screen.findByRole("dialog", { name: "Leave without saving?" });

describe("an address opens its page", () => {
  it.each([
    ["/", "Today", true],
    ["/library", "Library", true],
    ["/library?show=generated", "Generated - Library", true],
    ["/library?show=nothing", "Library", true],
    ["/library/", "Library", true],
    ["/library/add", "Add a lesson", false],
    ["/library/add/web-page", "From a web page", false],
    ["/lessons/1798251867642", "Weekend at the market", false],
    ["/lessons/1798251867642/edit", "Edit Weekend at the market", false],
    ["/review", "Cards", true],
    // Without a line to use, so the menu is there.
    ["/listen", "Listen and build", true],
    ["/build", "Build from meaning", true],
    ["/listen/1", "Page not found", true],
    ["/build/1", "Page not found", true],
    ["/settings", "Settings", true],
    ["/lessen", "Page not found", true],
  ])("%s", async (page, title, hasMenu) => {
    await openSona(page);
    await at(page, title);
    await waitFor(() => expect(screen.queryAllByRole("navigation", { name: "Main menu" })).toHaveLength(hasMenu ? 1 : 0));
  });

  it("a lesson opens at the saved sentence, and does not play", async () => {
    const play = vi.spyOn(HTMLMediaElement.prototype, "play");
    const { asked } = await openSona("/lessons/1798251867642");
    await screen.findByText("2 of 3");
    expect(asked("reading/getReadingSession")).toEqual([{ method: "reading/getReadingSession", input: { contentItemId: MARKET, language: "chosen" } }]);
    expect(play).not.toHaveBeenCalled();
  });

  it("a filter shows only its lessons, and stays after a lesson", async () => {
    const { user } = await openSona("/library");
    await press(user, "Generated");
    expect(address()).toBe("/library?show=generated");
    expect(screen.queryByText("Weekend at the market")).toBeNull();

    await press(user, "Open At the bakery");
    await at("/lessons/1798251867653", "At the bakery");
    await press(user, "Back to Library");
    await at("/library?show=generated", "Generated - Library");
    expect(await screen.findByRole("link", { name: "Open At the bakery" })).toHaveFocus();
  });
});

describe("a page that is not there", () => {
  it("says it, with a way to Today", async () => {
    const { user } = await openSona("/lessen");
    expect(await screen.findByRole("heading", { name: "This page does not exist" })).toBeVisible();
    await press(user, "Open Today");
    await at("/", "Today");
  });

  it.each(["/lessons/12", "/lessons/12/edit"])("%s: the lesson is gone, with a way to the Library", async (page) => {
    const { asked, user } = await openSona(page);
    expect(await screen.findByRole("heading", { name: "This lesson is not in your Library" })).toBeVisible();
    await waitFor(() => expect(document.title).toBe("Lesson not found - Sona"));
    expect(asked("reading/getReadingSession")).toEqual([]);
    await user.click(screen.getByRole("link", { name: "Open the Library" }));
    await at("/library", "Library");
  });

  it("a server that does not answer is something else, and 'Try again' opens the lesson", async () => {
    const { answers, user } = await openSona("/lessons/1798251867642", { "content/listLibraryItems": () => new Error("stopped") });
    await screen.findByRole("alert");
    expect(screen.queryByText("This lesson is not in your Library")).toBeNull();
    answers["content/listLibraryItems"] = () => LESSONS;
    await press(user, "Try again");
    expect(await screen.findByText("2 of 3")).toBeVisible();
  });
});

describe("Back and Forward", () => {
  it("go through the pages", async () => {
    const { user } = await openSona("/");
    await menu(user, "Library");
    await press(user, "Open Weekend at the market");
    await at("/lessons/1798251867642", "Weekend at the market");
    await press(user, "Edit");
    await at("/lessons/1798251867642/edit", "Edit Weekend at the market");
    await screen.findByDisplayValue(/첫 문장\./);

    back();
    await at("/lessons/1798251867642", "Weekend at the market");
    back();
    await at("/library", "Library");
    expect(await screen.findByRole("link", { name: "Open Weekend at the market" })).toHaveFocus();
    back();
    await at("/", "Today");
    forward();
    await at("/library", "Library");
  });

  it("Stop editing is a step back, so Back does not open Edit again", async () => {
    const { user } = await openSona("/library");
    await press(user, "Open Weekend at the market");
    await press(user, "Edit");
    await press(user, "Stop editing");
    await at("/lessons/1798251867642", "Weekend at the market");
    back();
    await at("/library", "Library");
  });

  it("a new lesson takes the place of its form", async () => {
    const { user } = await openSona("/library");
    await press(user, "Add a lesson");
    await press(user, /Paste Korean text/);
    await at("/library/add/text", "Paste Korean text");
    await user.type(screen.getByRole("textbox", { name: "Korean text" }), "글");
    await press(user, "Save the text");
    await at("/lessons/1798251867999", "A new lesson");
    back();
    await at("/library", "Library");
  });

  it("a lesson that is ready later does not take the learner away", async () => {
    let finish = (_: unknown) => {};
    const { user } = await openSona("/library", { "content/createArticleFromPaste": () => new Promise((resolve) => (finish = resolve)) });
    await press(user, "Add a lesson");
    await press(user, /Paste Korean text/);
    await user.type(screen.getByRole("textbox", { name: "Korean text" }), "글");
    await press(user, "Save the text");
    // The server has the text, so nothing is lost.
    back();
    await at("/library", "Library");
    await menu(user, "Settings");
    await at("/settings", "Settings");
    await act(async () => finish({ ok: true, item: libraryLesson("article:new:5", "Later"), blocks: [] }));
    await at("/settings", "Settings");
  });

  it("on a phone, Back goes from the fields to the ways, and the text stays", async () => {
    const { user } = await openSona("/library", { isPhone: true });
    await press(user, "Add a lesson");
    await press(user, /Paste Korean text/);
    await user.type(screen.getByRole("textbox", { name: "Korean text" }), "글");
    back();
    await at("/library/add", "Add a lesson");
    expect(screen.queryByRole("dialog")).toBeNull();
    await press(user, /Paste Korean text/);
    expect(screen.getByRole("textbox", { name: "Korean text" })).toHaveValue("글");
  });
});

describe("with text that is not saved", () => {
  const forms = [
    ["Edit lesson", "/lessons/1798251867642", "Edit", "Title", "/lessons/1798251867642/edit"],
    ["Add a lesson", "/library", "Add a lesson", "What should it be about?", "/library/add"],
  ] as const;

  it.each(forms)("%s: Back asks first, and staying changes nothing", async (_, from, button, field, page) => {
    const { user } = await openSona(from);
    await press(user, button);
    await user.type(await screen.findByRole("textbox", { name: field }), "새 글");

    for (const stay of [() => user.keyboard("{Escape}"), () => press(user, "Keep editing")]) {
      back();
      await question();
      await waitFor(() => expect(address()).toBe(page));
      await stay();
      await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
      expect(screen.getByRole("textbox", { name: field })).toHaveFocus();
      expect((screen.getByRole("textbox", { name: field }) as HTMLInputElement).value).toMatch(/새 글$/);
      expect(address()).toBe(page);
    }

    back();
    await question();
    await waitFor(() => expect(address()).toBe(page));
    await press(user, "Leave");
    await waitFor(() => expect(address()).toBe(from));
    await waitFor(() => expect(screen.queryByRole("textbox", { name: field })).toBeNull());
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("Forward asks too, and goes on after 'Leave'", async () => {
    const { user } = await openSona("/library/add");
    openAddress("/library");
    await at("/library", "Library");
    back();
    await user.type(await screen.findByRole("textbox", { name: "What should it be about?" }), "글");
    forward();
    await question();
    await waitFor(() => expect(address()).toBe("/library/add"));
    await press(user, "Leave");
    await at("/library", "Library");
  });

  it("the browser asks before a refresh, and only then", async () => {
    const isAsked = () => !fireEvent(window, new Event("beforeunload", { cancelable: true }));
    const { user } = await openSona("/library/add");
    const topic = await screen.findByRole("textbox", { name: "What should it be about?" });
    expect(isAsked()).toBe(false);
    await user.type(topic, "글");
    expect(isAsked()).toBe(true);
    await user.clear(topic);
    expect(isAsked()).toBe(false);
  });

  it("a login that ends while the text is on its way does not lose it", async () => {
    const { openedPages, user } = await openSona("/library/add/text", { "content/createArticleFromPaste": () => loginEnded });
    await user.type(await screen.findByRole("textbox", { name: "Korean text" }), "글");
    await press(user, "Save the text");
    await screen.findByText(/Your login ended/);
    expect(screen.getByRole("textbox", { name: "Korean text" })).toHaveValue("글");
    expect(openedPages).toEqual([]);
  });
});

it("'Go to the content' moves the focus and keeps the address", async () => {
  const { user } = await openSona("/settings");
  await titleIs("Settings");
  await user.click(screen.getByRole("link", { name: "Go to the content" }));
  expect(screen.getByRole("main")).toHaveFocus();
  expect(document.location.hash).toBe("");
});
