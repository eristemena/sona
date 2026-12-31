// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import type { LibraryLesson } from "../../packages/domain/src/contracts/content-library.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, place } from "../setup/library.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  endPretendServer();
});

async function openLibrary(lessons: LibraryLesson[], change: Record<string, (input: any) => unknown> = {}) {
  const server = libraryServer(lessons, change);
  const user = userEvent.setup();
  openAddress("/library");
  render(<ContentLibraryScreen />);
  await waitFor(() => expect(server.asked("content/listLibraryItems")).toHaveLength(1));
  await screen.findByRole("region", { name: "Lessons" });
  return { ...server, user };
}

const names = () => screen.queryAllByRole("listitem").map((row) => within(row).getByRole("button", { name: /^Open / }).title);
const row = (title: string) => screen.getByRole("button", { name: `Open ${title}` }).closest("li")!;
const LESSONS = [
  libraryLesson("new", "A new one", { createdAt: 9 }),
  libraryLesson("started", "At the bakery", { sourceType: "generated", difficulty: 2, difficultyBadge: "중급", place: place(7, 50) }),
  libraryLesson("done", "After school", { sourceType: "srt", blockCount: 1, place: place(1, 90, true) }),
];

describe("the rows", () => {
  it("start with the last read lesson and show how far each one is", async () => {
    await openLibrary(LESSONS);

    await screen.findByRole("button", { name: "Open At the bakery" });
    expect(names()).toEqual(["After school", "At the bakery", "A new one"]);
    expect(screen.getByRole("combobox", { name: "Sort library" })).toHaveDisplayValue("Last read");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("3 lessons");

    expect(within(row("At the bakery")).getByText("7 of 30")).toBeVisible();
    expect(within(row("At the bakery")).getByText(/^Generated,/)).toHaveTextContent("Generated, 중급");
    expect(within(row("After school")).getByText("finished")).toBeVisible();
    expect(within(row("A new one")).getByText("30 sentences")).toBeVisible();
    // Nothing of the side panel is left.
    expect(screen.queryByRole("region", { name: "The chosen lesson" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/minutes/);
  });

  it("say the place with the button, so a screen reader hears it too", async () => {
    await openLibrary(LESSONS);
    expect(await screen.findByRole("button", { name: "Open At the bakery" })).toHaveAccessibleDescription("7 of 30 Generated, 중급");
  });

  it("have one bar above 80 sentences", async () => {
    await openLibrary([
      libraryLesson("80", "Eighty", { blockCount: 80 }),
      libraryLesson("81", "Eighty-one", { blockCount: 81, place: place(41) }),
    ]);
    await screen.findByText("Eighty");
    expect(row("Eighty").querySelectorAll("i")).toHaveLength(80);
    expect(row("Eighty-one").querySelectorAll("i")).toHaveLength(0);
  });
});

describe("two lessons with the same name", () => {
  const date = (year: number) => new Date(year, 7, 3, 12).getTime();
  const thisYear = new Date().getFullYear();

  it("both show when they were added, also while searching, and no other row does", async () => {
    const { user } = await openLibrary([
      libraryLesson("1", "Slow morning", { createdAt: date(thisYear) }),
      libraryLesson("2", " slow Morning ", { createdAt: date(2020), sourceType: "generated" }),
      libraryLesson("3", "The long walk"),
    ]);
    await screen.findByText("The long walk");
    expect(screen.getByText("added 3 August")).toBeVisible();
    expect(screen.getByText("added 3 August 2020")).toBeVisible();
    expect(screen.getAllByText(/^added/)).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "Generated" }));
    await waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(1));
    expect(screen.getByText("added 3 August 2020")).toBeVisible();
  });

  it("have the time too when they were added on the same day", async () => {
    await openLibrary([
      libraryLesson("1", "Slow morning", { createdAt: new Date(thisYear, 7, 3, 9, 5).getTime() }),
      libraryLesson("2", "Slow morning", { createdAt: new Date(thisYear, 7, 3, 14, 30).getTime() }),
    ]);
    expect(await screen.findByText("added 3 August, 09:05")).toBeVisible();
    expect(screen.getByText("added 3 August, 14:30")).toBeVisible();
  });
});

describe("one click on a row", () => {
  it("opens the lesson at its place, and saves nothing", async () => {
    const { asked, user } = await openLibrary(LESSONS);
    await user.click(await screen.findByRole("button", { name: "Open At the bakery" }));

    const reading = await screen.findByRole("region", { name: "Reading view" });
    await waitFor(() => expect(reading.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2"));

    await user.click(within(reading).getByRole("button", { name: "Back to library" }));
    await screen.findByRole("button", { name: "Open At the bakery" });
    expect(asked("reading/saveReadingProgress")).toEqual([]);
    expect(asked("reading/ensureBlockAudio")).toEqual([]);
  });

  it("and the way back shows the new place, also when it is saved slowly", async () => {
    let finishSave = () => {};
    const { asked, list, user } = await openLibrary(LESSONS, {
      "reading/saveReadingProgress": () =>
        new Promise((resolve) => {
          finishSave = () => {
            list.lessons = list.lessons.map((lesson) => (lesson.id === "new" ? { ...lesson, place: place(3, 99) } : lesson));
            resolve(null);
          };
        }),
    });
    await user.click(await screen.findByRole("button", { name: "Open A new one" }));
    await user.click(await screen.findByRole("button", { name: "Next sentence" }));
    await user.click(screen.getByRole("button", { name: "Back to library" }));

    await waitFor(() => expect(asked("reading/saveReadingProgress")).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(asked("content/listLibraryItems")).toHaveLength(1);
    // Not the old places.
    expect(screen.queryByText("7 of 30")).toBeNull();

    finishSave();
    await screen.findByText("3 of 30");
    expect(names()[0]).toBe("A new one");
    // The keyboard goes on where it was.
    await waitFor(() => expect(screen.getByRole("button", { name: "Open A new one" })).toHaveFocus());
  });

  it("a place that could not be saved does not keep the Library away", async () => {
    const { user } = await openLibrary(LESSONS, { "reading/saveReadingProgress": () => new Refusal(500, "No.") });
    await user.click(await screen.findByRole("button", { name: "Open A new one" }));
    await user.click(await screen.findByRole("button", { name: "Next sentence" }));
    await user.click(screen.getByRole("button", { name: "Back to library" }));
    expect(await screen.findByText("7 of 30")).toBeVisible();
  });
});

describe("the three dots", () => {
  const openMenu = async (user: ReturnType<typeof userEvent.setup>, title: string) =>
    user.click(await screen.findByRole("button", { name: `More options for ${title}` }));

  it("Edit opens Edit lesson, and both ways out go back to the Library", async () => {
    const saved = vi.fn(({ title }: { title: string }) => ({ ok: true, item: libraryLesson("started", title), blocks: [] }));
    const { user } = await openLibrary(LESSONS, { "content/updateContent": saved });

    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByDisplayValue(/둘째 문장\./)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Stop editing" }));

    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    await user.type(await screen.findByRole("textbox", { name: "Title" }), "!");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByRole("button", { name: "Open At the bakery" })).toBeVisible();
    expect(saved).toHaveBeenCalledOnce();
  });

  it("Edit from Reading goes back to Reading", async () => {
    const { user } = await openLibrary(LESSONS);
    await user.click(await screen.findByRole("button", { name: "Open At the bakery" }));
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await screen.findByDisplayValue(/둘째 문장\./);
    await user.click(screen.getByRole("button", { name: "Stop editing" }));
    await waitFor(() => expect(screen.getByRole("region", { name: "Reading view" })).toBeVisible());
  });

  it("Edit says why the sentences cannot be loaded, and has a way back", async () => {
    const { answers, user } = await openLibrary(LESSONS, { "content/getContentBlocks": () => new Error("stopped") });
    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Edit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sona cannot reach the server.");
    expect(screen.getByRole("button", { name: "Back to library" })).toBeVisible();

    answers["content/getContentBlocks"] = () => [];
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("region", { name: "Edit lesson" })).toBeVisible();
  });

  it("Delete asks first, and a refusal keeps the lesson", async () => {
    const { answers, asked, user } = await openLibrary(LESSONS);
    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Keep it" }));
    expect(asked("content/deleteContent")).toEqual([]);

    const remove = answers["content/deleteContent"]!;
    answers["content/deleteContent"] = () => new Refusal(409, "This lesson has review cards, so it cannot be deleted.");
    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete lesson" }));
    expect(await screen.findByText("This lesson has review cards, so it cannot be deleted.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Close" }));
    expect(names()).toContain("At the bakery");

    answers["content/deleteContent"] = remove;
    await openMenu(user, "At the bakery");
    await user.click(screen.getByRole("menuitem", { name: "Delete" }));
    await user.click(screen.getByRole("button", { name: "Delete lesson" }));
    await waitFor(() => expect(names()).toEqual(["After school", "A new one"]));
    // The keyboard goes on from a row next to it.
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName(/^Open (After school|A new one)$/));
  });

  it("work with only the keyboard", async () => {
    const { user } = await openLibrary(LESSONS);
    const dots = await screen.findByRole("button", { name: "More options for At the bakery" });
    dots.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Delete" })).toHaveFocus();
    await user.keyboard("{ArrowDown}");
    expect(screen.getByRole("menuitem", { name: "Edit" })).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).toBeNull();
    expect(dots).toHaveFocus();
  });
});

describe("nothing to show", () => {
  it("a search keeps its text and can be cleared; an empty tab has no button", async () => {
    const { user } = await openLibrary([libraryLesson("1", "The long walk")]);
    await user.type(await screen.findByRole("textbox", { name: "Search library" }), "subway");
    expect(await screen.findByText("No lessons found for “subway”.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("0 of 1 lesson");
    expect(screen.getByRole("textbox", { name: "Search library" })).toHaveValue("subway");
    await user.click(within(screen.getByRole("region", { name: "Lessons" })).getAllByRole("button", { name: "Clear search" }).at(-1)!);
    expect(await screen.findByText("The long walk")).toBeVisible();

    await user.click(screen.getByRole("button", { name: "Subtitles" }));
    expect(await screen.findByText("No subtitles yet.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Clear search" })).toBeNull();
  });

  it("no lessons, and a server that does not answer, are two things", async () => {
    const { answers, user } = await openLibrary([], { "content/listLibraryItems": () => new Error("stopped") });
    expect(await screen.findByText("Your lessons will show when the server runs again.")).toBeVisible();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(/^Lessons$/);
    expect(screen.queryByText("No lessons yet")).toBeNull();

    answers["content/listLibraryItems"] = () => [];
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("No lessons yet")).toBeVisible();
  });
});
