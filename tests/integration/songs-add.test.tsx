// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { ContentLibraryScreen } from "../../apps/renderer/components/library/content-library-screen.js";
import { splitSongLines } from "../../packages/domain/src/content/song-lines.js";
import type { LibraryLesson } from "../../packages/domain/src/contracts/content-library.js";
import { go } from "../../apps/renderer/lib/address.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";
import { roleOf } from "../setup/links.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const LESSONS = [
  libraryLesson("text", "Rain in my shoes"),
  libraryLesson("song", "My bus sings - Team Dubu", { isSong: true }),
  libraryLesson("made", "Small talk", { sourceType: "generated" }),
];
const HINT = "You can move that lesson: choose “Move to Songs” in its menu in the Library.";
const HELP = "Each line stays one line. An empty line makes a space.";

async function openPage(change: Record<string, (input: any) => unknown> = {}, { isPhone = false, lessons = LESSONS as LibraryLesson[] } = {}) {
  const server = libraryServer(lessons, {
    "content/createArticleFromPaste": () => ({ ok: true, item: libraryLesson("added", "A new song", { isSong: true }), blocks: [] }),
    ...change,
  });
  pretendWindow({ isPhone });
  const user = userEvent.setup();
  openAddress("/library/add");
  // As the learner does it on a phone.
  go("/library/add/song");
  render(<ContentLibraryScreen />);
  await screen.findByRole("textbox", { name: "Song text" });
  await waitFor(() => expect(server.asked("content/listLibraryItems")).toHaveLength(1));
  return { ...server, user };
}

const field = () => screen.getByRole("textbox", { name: "Song text" });
const write = (value: string) => fireEvent.change(field(), { target: { value } });
const button = (name: string) => screen.getByRole(roleOf(name), { name });
const same = (...matchingItemIds: string[]) => ({
  "content/createArticleFromPaste": ({ confirmDuplicate }: { confirmDuplicate: boolean }) =>
    confirmDuplicate
      ? { ok: true, item: libraryLesson("added", "x"), blocks: [] }
      : { ok: false, reason: "duplicate-warning", message: "You already have this lesson.", matchingItemIds },
});

describe("Paste a song", () => {
  it("has an address and a name of its own, and its fields", async () => {
    await openPage();
    expect(document.title).toBe("Paste a song - Sona");
    expect(within(screen.getByRole("group", { name: "Ways to add a lesson" })).getByRole("button", { name: /^Paste a song/ })).toHaveAttribute(
      "aria-pressed", "true",
    );
    expect(screen.getByRole("textbox", { name: "Title (optional)" })).toHaveAttribute("placeholder", "Uses the first line");
    expect(screen.getByRole("textbox", { name: "Title (optional)" })).toHaveAccessibleDescription("For example: Title - Singer");
    expect(screen.getByRole("radiogroup", { name: "Level" })).toBeVisible();
    expect(button("Save the song")).toBeDisabled();
    expect(screen.getByText(HELP).textContent).toBe(HELP);
  });

  it.each([
    ["우산은 집에 있고\r\n\r\n나는 여기 있어. 정말.\n \nRain in my shoes\nRain on my way home", "4 lines, 2 spaces."],
    ["물이 끓어\n\n\n비가 와\n\n", "2 lines, 1 space."],
    ["빵", "1 line."],
  ])("counts the lines as the server does: %j", async (text, count) => {
    await openPage();
    write(text);
    expect(await screen.findByText(count)).toBeVisible();
    expect(screen.getByText(count).parentElement).toHaveTextContent(`${count} ${HELP}`);
    expect(count).toMatch(new RegExp(`^${splitSongLines(text).length} `));
  });

  it("a text with only signs that nobody sees cannot be saved", async () => {
    await openPage();
    write(" \n\u200b\n");
    expect(button("Save the song")).toBeDisabled();
  });

  it("sends the text as a song, and opens it", async () => {
    const { asked, user } = await openPage();
    write("첫 줄\n둘째 줄");
    await user.click(screen.getByRole("radio", { name: /중급/ }));
    await user.type(screen.getByRole("textbox", { name: "Title (optional)" }), "Slow bus - Team Dubu");
    await user.click(button("Save the song"));
    await screen.findByRole("region", { name: "Reading view" });
    expect(asked("content/createArticleFromPaste").map(({ input }) => input)).toEqual([
      { text: "첫 줄\n둘째 줄", title: "Slow bus - Team Dubu", difficulty: 2, confirmDuplicate: false, isSong: true },
    ]);
  });

  it("says that it saves, and why it did not", async () => {
    let refuse = () => {};
    const { user } = await openPage({
      "content/createArticleFromPaste": () => new Promise((resolve) => (refuse = () => resolve(new Refusal(500, "x")))),
    });
    write("첫 줄");
    await user.click(button("Save the song"));
    expect(await screen.findByRole("button", { name: "Saving..." })).toBeVisible();
    refuse();
    expect(await screen.findByRole("alert")).toHaveTextContent("The song was not saved.");
    expect(field()).toHaveValue("첫 줄");
    expect(button("Save the song")).toBeEnabled();
  });
});

describe("the same text", () => {
  it.each([
    ["an article", ["text"], "Rain in my shoes", true],
    ["a song", ["song"], "My bus sings - Team Dubu", false],
    ["a lesson that Sona made", ["made"], "Small talk", false],
    ["an article and a song", ["text", "song"], "My bus sings - Team Dubu", false],
    ["a lesson of Sona and an article", ["made", "text"], "Rain in my shoes", true],
  ])("in %s: names it, and says how to move it only when that is possible", async (_name, ids, title, hasHint) => {
    const { asked, user } = await openPage(same(...ids));
    write("첫 줄");
    await user.click(button("Save the song"));
    expect(await screen.findByText(`You have this text already, in the lesson “${title}”.`)).toBeVisible();
    expect(screen.queryAllByText(HINT)).toHaveLength(hasHint ? 1 : 0);

    await user.click(button("Save it again"));
    await screen.findByRole("region", { name: "Reading view" });
    expect(asked("content/createArticleFromPaste").map(({ input }) => [input.confirmDuplicate, input.isSong])).toEqual([
      [false, true], [true, true],
    ]);
  });

  it("the way for a normal text has no hint, and sends no mark", async () => {
    const { asked, user } = await openPage(same("text"));
    await user.click(screen.getByRole("button", { name: /^Paste Korean text/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Korean text" }), { target: { value: "빵" } });
    await user.click(button("Save the text"));
    expect(await screen.findByText(/^You have this text already/)).toBeVisible();
    expect(screen.queryByText(HINT)).toBeNull();
    expect(asked("content/createArticleFromPaste")[0]!.input).toEqual({ text: "빵", difficulty: 1, confirmDuplicate: false });
  });
});

describe("the text on the page", () => {
  it("stays when the way changes, and each way counts in its own way", async () => {
    const { user } = await openPage();
    write("물이 끓어요. 차를 마셔요.");
    expect(await screen.findByText("1 line.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Paste Korean text/ }));
    expect(screen.getByRole("textbox", { name: "Korean text" })).toHaveValue("물이 끓어요. 차를 마셔요.");
    expect(await screen.findByText("2 sentences.")).toBeVisible();
    await user.click(screen.getByRole("button", { name: /^Paste a song/ }));
    expect(field()).toHaveValue("물이 끓어요. 차를 마셔요.");
  });

  it("is not lost without a question", async () => {
    const { user } = await openPage();
    write("첫 줄");
    await user.click(button("Back to Library"));
    expect(screen.getByRole("dialog", { name: "Leave without saving?" })).toBeVisible();
  });

  it("on a phone, the way is a page of its own", async () => {
    const { user } = await openPage({}, { isPhone: true });
    expect(screen.getByRole("heading", { level: 1, name: "Paste a song" })).toBeVisible();
    write("첫 줄");
    await user.click(button("Back to Add a lesson"));
    await user.click(await screen.findByRole("button", { name: /^Paste a song/ }));
    expect(field()).toHaveValue("첫 줄");
  });
});
