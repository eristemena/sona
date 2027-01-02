// @vitest-environment jsdom

import { act, cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import type { LibraryLesson } from "../../packages/domain/src/contracts/content-library.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, place, pretendWindow } from "../setup/library.js";
import { endPretendServer, loginEnded, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  endPretendServer();
});

const LESSONS = [
  libraryLesson("street", "A quiet street", { createdAt: 9, blockCount: 23, place: place(2, 90) }),
  libraryLesson("rain", "Rain in my shoes", { createdAt: 8, blockCount: 28, place: place(3, 80) }),
  libraryLesson("letter", "A letter from Busan", { createdAt: 7, blockCount: 18, place: place(18, 70, true) }),
  libraryLesson("bus", "My bus sings - Team Dubu", { createdAt: 6, blockCount: 38, isSong: true }),
  libraryLesson("cat", "The cat pays rent", { createdAt: 5, blockCount: 1, isSong: true, sourceType: "srt" }),
  libraryLesson("cook", "Cooking, first episode", { createdAt: 4, sourceType: "srt" }),
  libraryLesson("talk", "Small talk", { createdAt: 3, sourceType: "generated" }),
];
const FAILED = "The lesson was not moved. Try again.";

/** `address` is the page, for example "?show=articles". */
async function openLibrary(address = "", change: Record<string, (input: any) => unknown> = {}, lessons: LibraryLesson[] = LESSONS) {
  const server = libraryServer(lessons, {
    "content/setSong": ({ contentItemId, isSong }: { contentItemId: string; isSong: boolean }) => {
      server.list.lessons = server.list.lessons.map((lesson) => (lesson.id === contentItemId ? { ...lesson, isSong } : lesson));
      return undefined;
    },
    ...change,
  });
  pretendWindow({ isPhone: false });
  const user = userEvent.setup();
  openAddress(`/library${address}`);
  render(<ContentLibraryScreen />);
  await waitFor(() => expect(screen.queryAllByRole("list").length + screen.queryAllByText(/^No /).length).toBeGreaterThan(0));
  return {
    ...server,
    user,
    choose: async (title: string, option: string) => {
      await user.click(dots(title));
      await user.click(screen.getByRole("menuitem", { name: option }));
    },
    sent: () => server.asked("content/setSong").map(({ input }) => [input.contentItemId, input.isSong]),
  };
}

const heading = () => screen.getByRole("heading", { level: 1 });
const names = () => screen.queryAllByRole("link", { name: /^Open / }).map(({ title }) => title);
const row = (title: string) => screen.getByRole("link", { name: `Open ${title}` }).closest("li")!;
const dots = (title: string) => screen.getByRole("button", { name: `More options for ${title}` });
const filter = (name: string) => within(screen.getByRole("group", { name: "Kind of lesson" })).getByRole("button", { name });
const undo = () => screen.queryByRole("button", { name: "Undo" });
/** The line in the place of a row that left. */
const line = () => undo()!.closest("li")!;
/** What a screen reader hears. */
const said = () => document.querySelector("[role=status][data-move]")!.textContent;

describe("the filter Songs", () => {
  it("shows only songs, and no other filter than All has one", async () => {
    const { user } = await openLibrary();
    expect(names()).toHaveLength(7);
    const shown: Record<string, string[]> = {};
    for (const name of ["Articles", "Subtitles", "Generated", "Songs"]) {
      await user.click(filter(name));
      expect(filter(name)).toHaveAttribute("aria-pressed", "true");
      shown[name] = names();
    }
    expect(shown).toEqual({
      Articles: ["A quiet street", "Rain in my shoes", "A letter from Busan"],
      Subtitles: ["Cooking, first episode"],
      Generated: ["Small talk"],
      Songs: ["My bus sings - Team Dubu", "The cat pays rent"],
    });
    expect(heading()).toHaveTextContent("2 of 7 lessons");
    expect(document.title).toBe("Songs - Library - Sona");
    expect(window.location.search).toBe("?show=songs");
  });

  it("opens from its address", async () => {
    await openLibrary("?show=songs");
    expect(names()).toEqual(["My bus sings - Team Dubu", "The cat pays rent"]);
    expect(filter("Songs")).toHaveAttribute("aria-pressed", "true");
  });

  it("the row of a song says Song, and counts lines", async () => {
    await openLibrary();
    expect(within(row("My bus sings - Team Dubu")).getByText(/^Song,/)).toHaveTextContent("Song, 초급");
    expect(within(row("My bus sings - Team Dubu")).getByText("38 lines")).toBeVisible();
    expect(within(row("The cat pays rent")).getByText("1 line")).toBeVisible();
    expect(within(row("Cooking, first episode")).getByText("30 sentences")).toBeVisible();
    expect(within(row("Rain in my shoes")).getByText(/^Article,/)).toBeVisible();
  });

  it("without a song says how to get one, and the button opens the way", async () => {
    const { user } = await openLibrary("?show=songs", {}, LESSONS.slice(0, 3));
    expect(screen.getByText("No songs yet.")).toBeVisible();
    expect(screen.getByText("Paste a song, or open the menu of a lesson and choose “Move to Songs”.")).toBeVisible();
    expect(heading()).toHaveTextContent("0 of 3 lessons");

    await user.type(screen.getByRole("textbox", { name: "Search library" }), "x{Enter}");
    expect(await screen.findByText("No lessons and no lines found for “x”.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Paste a song" })).toBeNull();
    await user.clear(screen.getByRole("textbox", { name: "Search library" }));

    await user.click(await screen.findByRole("button", { name: "Paste a song" }));
    expect(await screen.findByRole("textbox", { name: "Song text" })).toBeVisible();
    expect(window.location.pathname).toBe("/library/add/song");
    await user.click(screen.getByRole("link", { name: "Back to Library" }));
    expect(await screen.findByText("No songs yet.")).toBeVisible();
  });
});

describe("the menu", () => {
  const optionsOf = async (user: ReturnType<typeof userEvent.setup>, title: string) => {
    await user.click(dots(title));
    const names = screen.getAllByRole("menuitem").map(({ textContent }) => textContent);
    await user.keyboard("{Escape}");
    return names;
  };

  it("has the move for an article, a subtitle and a song, and not for a lesson that Sona made", async () => {
    const { user } = await openLibrary();
    expect(await optionsOf(user, "Rain in my shoes")).toEqual(["Edit", "Move to Songs", "Delete"]);
    expect(await optionsOf(user, "Cooking, first episode")).toEqual(["Edit", "Move to Songs", "Delete"]);
    expect(await optionsOf(user, "The cat pays rent")).toEqual(["Edit", "Take out of Songs", "Delete"]);
    expect(await optionsOf(user, "Small talk")).toEqual(["Edit", "Delete"]);
  });

  it("works with the arrow keys, and Enter moves", async () => {
    const { sent, user } = await openLibrary();
    dots("Rain in my shoes").focus();
    await user.keyboard("{Enter}{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Move to Songs" })).toHaveFocus();
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowUp}{ArrowUp}{Enter}");
    await waitFor(() => expect(sent()).toEqual([["rain", true]]));
  });

  it.each([[141, true], [142, false]])("with %d px below, it opens upward: %s", async (room, isUp) => {
    const { user } = await openLibrary();
    const main = document.createElement("main");
    document.body.append(main);
    const at = dots("Rain in my shoes");
    vi.spyOn(at, "closest").mockReturnValue(main);
    vi.spyOn(at, "getBoundingClientRect").mockReturnValue({ bottom: 100 } as DOMRect);
    vi.spyOn(main, "getBoundingClientRect").mockReturnValue({ bottom: 100 + room } as DOMRect);
    await user.click(at);
    expect(screen.getByRole("menu").className.includes("bottom-full")).toBe(isUp);
    main.remove();
  });
});

describe("a move under All", () => {
  it("leaves the row in its place, with its new kind and Moved, and the focus on the three dots", async () => {
    const { choose, sent, user } = await openLibrary();
    const before = names();
    await choose("Rain in my shoes", "Move to Songs");

    expect(await within(row("Rain in my shoes")).findByText("Moved")).toBeVisible();
    expect(names()).toEqual(before);
    expect(within(row("Rain in my shoes")).getByText(/^Song,/)).toBeVisible();
    expect(heading()).toHaveTextContent("7 lessons");
    expect(undo()).toBeNull();
    expect(dots("Rain in my shoes")).toHaveFocus();
    expect(sent()).toEqual([["rain", true]]);

    // A screen reader hears the sentence, and not "Moved".
    expect(said()).toBe("“Rain in my shoes” is in Songs now.");
    expect(screen.getByRole("link", { name: "Open Rain in my shoes" })).toHaveAccessibleDescription("3 of 28 Song, 초급");

    await user.click(dots("Rain in my shoes"));
    await user.click(screen.getByRole("menuitem", { name: "Take out of Songs" }));
    await waitFor(() => expect(said()).toBe("“Rain in my shoes” is not in Songs any more."));
    expect(within(row("Rain in my shoes")).getByText(/^Article,/)).toBeVisible();
  });

  it("Moved goes away with another move, another filter or another page, and not by itself", async () => {
    const { choose, user } = await openLibrary();
    const isMoved = () => screen.queryAllByText("Moved").map((text) => text.closest("li")!.querySelector("a")!.title);
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(isMoved()).toEqual(["Rain in my shoes"]));
    await user.selectOptions(screen.getByRole("combobox"), "Name A to Z");
    expect(isMoved()).toEqual(["Rain in my shoes"]);

    await choose("A quiet street", "Move to Songs");
    await waitFor(() => expect(isMoved()).toEqual(["A quiet street"]));
    await user.click(filter("Songs"));
    expect(names()).toContain("A quiet street");
    await user.click(filter("All"));
    expect(isMoved()).toEqual([]);
    expect(said()).toBe("");

    await choose("A letter from Busan", "Move to Songs");
    await waitFor(() => expect(isMoved()).toEqual(["A letter from Busan"]));
    await user.click(screen.getByRole("link", { name: "Open Small talk" }));
    await user.click(await screen.findByRole("link", { name: "Back to Library" }));
    await screen.findByRole("link", { name: "Open A letter from Busan" });
    expect(isMoved()).toEqual([]);
  });

  it("a row with Moved can be deleted", async () => {
    const { choose, user } = await openLibrary();
    await choose("Rain in my shoes", "Move to Songs");
    await screen.findByText("Moved");
    await choose("Rain in my shoes", "Delete");
    expect(screen.getByText(/^The lesson and its 28 lines go away\./)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Delete lesson" }));
    await waitFor(() => expect(names()).not.toContain("Rain in my shoes"));
    expect(screen.queryByText("Moved")).toBeNull();
  });
});

describe("a move that takes the row away", () => {
  it.each([
    ["?show=articles", "Rain in my shoes", "Move to Songs", "is in Songs now.", "2 of 7 lessons", "3 of 7 lessons"],
    ["?show=subtitles", "Cooking, first episode", "Move to Songs", "is in Songs now.", "0 of 7 lessons", "1 of 7 lessons"],
    ["?show=songs", "My bus sings - Team Dubu", "Take out of Songs", "is not in Songs any more.", "1 of 7 lessons", "2 of 7 lessons"],
  ])("%s: a line with Undo stands there, and Undo brings the row back", async (address, title, option, text, after, before) => {
    const { choose, sent, user } = await openLibrary(address);
    const shown = names();
    const isSong = option === "Move to Songs";
    await choose(title, option);

    await waitFor(() => expect(undo()).toHaveFocus());
    expect(names()).toEqual(shown.filter((name) => name !== title));
    expect(heading()).toHaveTextContent(after);
    expect(line()).toHaveTextContent(`“${title}” ${text}`);
    expect([...line().parentElement!.children].indexOf(line())).toBe(shown.indexOf(title));
    expect(said()).toBe(`“${title}” ${text}`);
    expect(screen.queryByText(/^No /)).toBeNull();

    await user.click(undo()!);
    await waitFor(() => expect(names()).toEqual(shown));
    expect(undo()).toBeNull();
    expect(screen.queryByText("Moved")).toBeNull();
    expect(heading()).toHaveTextContent(before);
    expect(dots(title)).toHaveFocus();
    expect(said()).toBe("");
    const { id } = LESSONS.find((lesson) => lesson.title === title)!;
    expect(sent()).toEqual([[id, isSong], [id, !isSong]]);
  });

  it("an empty filter has its text the next time", async () => {
    const { choose, user } = await openLibrary("?show=subtitles");
    await choose("Cooking, first episode", "Move to Songs");
    await waitFor(() => expect(undo()).toBeVisible());
    await user.click(filter("Articles"));
    expect(undo()).toBeNull();
    await user.click(filter("Subtitles"));
    expect(screen.getByText("No subtitles yet.")).toBeVisible();
  });

  it("the line stands where the row would, also after another sort, and a search can hide it", async () => {
    const { choose, user } = await openLibrary("?show=articles");
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(undo()).toBeVisible());
    const at = () => [...line().parentElement!.children].indexOf(line());
    expect(at()).toBe(1);
    await user.selectOptions(screen.getByRole("combobox"), "Name A to Z");
    expect(at()).toBe(2);

    const search = screen.getByRole("textbox", { name: "Search library" });
    await user.type(search, "letter");
    await waitFor(() => expect(undo()).toBeNull());
    await user.clear(search);
    await waitFor(() => expect(undo()).toBeVisible());
    // The learner still writes.
    expect(search).toHaveFocus();
  });

  it("another move takes the line away, and the focus of the learner is not taken", async () => {
    const { choose, user } = await openLibrary("?show=articles");
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(undo()).toHaveFocus());
    await choose("A quiet street", "Move to Songs");
    await waitFor(() => expect(line()).toHaveTextContent("“A quiet street” is in Songs now."));
    expect(screen.getAllByRole("button", { name: "Undo" })).toHaveLength(1);
    await user.click(filter("Songs"));
    expect(names()).toEqual(["A quiet street", "Rain in my shoes", "My bus sings - Team Dubu", "The cat pays rent"]);
  });
});

describe("a move that fails", () => {
  it.each([["an error", new Refusal(500, "x")], ["no answer", new Error("stopped")], ["an older server", new Refusal(404, "This address does not exist in Sona.")]])(
    "with %s: the row stays as it was, and the next try works",
    async (_name, answer) => {
      const { answers, choose } = await openLibrary("?show=articles", { "content/setSong": () => answer });
      await choose("Rain in my shoes", "Move to Songs");
      expect(await within(row("Rain in my shoes")).findByText(FAILED)).toBeVisible();
      expect(within(row("Rain in my shoes")).getByText(/^Article,/)).toBeVisible();
      expect(within(row("Rain in my shoes")).getByText("3 of 28")).toBeVisible();
      expect(heading()).toHaveTextContent("3 of 7 lessons");
      expect(dots("Rain in my shoes")).toHaveFocus();
      expect(said()).toBe(FAILED);

      answers["content/setSong"] = () => undefined;
      await choose("Rain in my shoes", "Move to Songs");
      await waitFor(() => expect(undo()).toBeVisible());
      expect(screen.queryByText(FAILED, { selector: "li *" })).toBeNull();
    },
  );

  it("Undo that fails leaves the line, with the reason in it", async () => {
    const { answers, choose, user } = await openLibrary("?show=articles");
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(undo()).toBeVisible());
    const move = answers["content/setSong"]!;
    answers["content/setSong"] = () => new Refusal(500, "x");
    await user.click(undo()!);
    expect(await within(line()).findByText(FAILED)).toBeVisible();
    expect(line()).toHaveTextContent("“Rain in my shoes” is in Songs now.");
    expect(undo()).toHaveFocus();
    expect(said()).toBe(FAILED);

    answers["content/setSong"] = move;
    await user.click(undo()!);
    await waitFor(() => expect(names()).toContain("Rain in my shoes"));
  });

  it("a lesson that was deleted on the other device goes away, and the next row has the focus", async () => {
    const { choose } = await openLibrary("?show=articles", {
      "content/setSong": () => new Refusal(409, "This lesson was already deleted."),
      "content/listLibraryItems": vi.fn(() => LESSONS.slice(2)).mockReturnValueOnce(LESSONS),
    });
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(names()).toEqual(["A letter from Busan"]));
    expect(screen.getByRole("link", { name: "Open A letter from Busan" })).toHaveFocus();
    expect(said()).toBe("This lesson was already deleted.");
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it("an ended login opens the login page", async () => {
    const { choose, openedPages } = await openLibrary("", { "content/setSong": () => loginEnded });
    await choose("Rain in my shoes", "Move to Songs");
    await waitFor(() => expect(openedPages.length).toBeGreaterThan(0));
    expect(screen.queryByText("Moved")).toBeNull();
  });
});

describe("a slow server", () => {
  it("two taps are one move, and an answer after the filter changed shows no message", async () => {
    const waiting: Array<() => void> = [];
    const { choose, sent, user } = await openLibrary("?show=articles", {
      "content/setSong": () => new Promise((resolve) => waiting.push(() => resolve(undefined))),
    });
    await choose("Rain in my shoes", "Move to Songs");
    await choose("Rain in my shoes", "Move to Songs");
    expect(sent()).toEqual([["rain", true]]);

    await user.click(filter("Songs"));
    await act(async () => waiting.forEach((finish) => finish()));
    await waitFor(() => expect(names()).toContain("Rain in my shoes"));
    expect([undo(), said()]).toEqual([null, ""]);
    await user.click(filter("Articles"));
    expect(undo()).toBeNull();
  });
});
