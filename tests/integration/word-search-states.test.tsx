// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forgetLines } from "../../apps/renderer/lib/lesson-lines.js";
import { count, LESSONS, LINES, linesAnswer, nameRows, shownLines } from "../setup/found-lines.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { address, openWholeSona, settle } from "../setup/whole-sona.js";

beforeEach(forgetLines);
afterEach(() => {
  cleanup();
  endPretendServer();
});

const field = () => screen.findByRole("textbox", { name: "Search library" });
const open = (change = {}, options = {}) =>
  openWholeSona("/library", { lessons: LESSONS, change: { "content/listLines": () => linesAnswer(), ...change }, ...options });
const nothing = () => screen.queryByText(/^(No lessons|Nothing)/)?.textContent;

describe("the lines are on their way", () => {
  it("names are there at once, and nothing says that nothing was found", async () => {
    let answer!: () => void;
    const sona = await open({ "content/listLines": () => new Promise((resolve) => (answer = () => resolve(linesAnswer()))) });
    expect(sona.asked("content/listLines")).toHaveLength(0);
    await sona.user.type(await field(), "우산");
    expect(nameRows()).toEqual(["냉장고 속 우산 - Team Dubu"]);
    await screen.findByText("Loading");
    expect(nothing()).toBeUndefined();
    expect(count()).toBe("5 lessons");
    answer();
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    expect(count()).toBe("3 of 5 lessons");
    expect(sona.asked("content/listLines")).toHaveLength(1);
  });

  it("goes back to the whole list when the word can still come", async () => {
    let answer!: () => void;
    const sona = await open({ "content/listLines": () => new Promise((resolve) => (answer = () => resolve(linesAnswer()))) });
    await sona.user.type(await field(), "빠");
    await screen.findByText("Loading");
    answer();
    await waitFor(() => expect(nameRows()).toHaveLength(5));
    expect(nothing()).toBeUndefined();
  });
});

describe("no server", () => {
  it("lessons by name still work, and Try again keeps the word", async () => {
    const sona = await open({ "content/listLines": () => new TypeError("no network") });
    await sona.user.type(await field(), "우산");
    expect(await screen.findByText("Sona cannot reach the server. Check that it is running.")).toBeVisible();
    expect(screen.getByText("You can still search by lesson name.")).toBeVisible();
    expect(nameRows()).toEqual(["냉장고 속 우산 - Team Dubu"]);
    expect(count()).toBe("1 of 5 lessons");
    expect(nothing()).toBeUndefined();
    sona.answers["content/listLines"] = () => linesAnswer();
    await sona.press("Try again");
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    expect(await field()).toHaveValue("우산");
  });
});

describe("nothing", () => {
  it("in this tab, but in another one", async () => {
    const sona = await open();
    await sona.press("Songs");
    await sona.user.type(await field(), "고양이{Enter}");
    await waitFor(() => expect(nothing()).toBe("Nothing found in Songs for “고양이”."));
    await sona.press("Search all lessons");
    expect(address()).toBe("/library");
    expect(shownLines().title).toBe("2 lines with 고양이");
    expect(await field()).toHaveValue("고양이");
  });

  it("without a lesson there is no field", async () => {
    const sona = await open({}, { lessons: [] });
    expect(await screen.findByRole("heading", { name: "No lessons yet" })).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(sona.asked("content/listLines")).toHaveLength(0);
  });
});

describe("a lesson changes", () => {
  it("a deleted one has no lines any more", async () => {
    const sona = await open();
    await sona.user.type(await field(), "우산{Enter}");
    await waitFor(() => expect(shownLines().groups).toHaveLength(3));
    const { "song:1": _, ...others } = LINES;
    sona.answers["content/listLines"] = () => linesAnswer(others);
    await sona.press("More options for 냉장고 속 우산 - Team Dubu");
    await sona.user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    await sona.user.click(await screen.findByRole("button", { name: /^Delete/ }));
    await waitFor(() => expect(shownLines()).toMatchObject({ title: "2 lines with 우산", groups: { length: 2 } }));
    expect(sona.asked("content/listLines")).toHaveLength(2);
  });

  it("the Library asks again each time it opens, and the old lines stay until then", async () => {
    const sona = await open();
    await sona.user.type(await field(), "우산{Enter}");
    await waitFor(() => expect(shownLines().title).toBe("7 lines with 우산"));
    await sona.menu("Settings");
    sona.answers["content/listLines"] = () => linesAnswer({ ...LINES, "cat:4": ["우산이 많아요."] });
    await act(async () => window.history.back());
    await settle();
    await waitFor(() => expect(shownLines().title).toBe("8 lines with 우산"));
  });
});

describe("on a phone", () => {
  it("the search key and a scroll close the keyboard", async () => {
    const sona = await open({}, { isPhone: true });
    const input = await field();
    await sona.user.click(input);
    expect(input).toHaveAttribute("enterkeyhint", "search");
    await sona.user.type(input, "우산{Enter}");
    expect(input).not.toHaveFocus();
    await sona.user.click(input);
    expect(input).toHaveFocus();
    fireEvent.touchMove(screen.getByRole("main"));
    expect(input).not.toHaveFocus();
  });
});
