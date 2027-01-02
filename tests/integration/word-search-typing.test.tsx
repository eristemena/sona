// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { forgetLines } from "../../apps/renderer/lib/lesson-lines.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { count, LESSONS, linesAnswer, nameRows, shownLines } from "../setup/found-lines.js";
import { libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer } from "../setup/pretend-server.js";

beforeEach(async () => {
  forgetLines();
  vi.useFakeTimers();
  libraryServer(LESSONS, {
    "content/listLines": () => linesAnswer(),
    "content/getCardLesson": () => ({ status: "idle" }),
    "settings/getThemePreference": () => "system",
  });
  pretendWindow({ isPhone: false });
  openAddress("/library");
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await wait(50);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  endPretendServer();
});

const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const field = () => screen.getByRole("textbox", { name: "Search library" });
/** What a Korean keyboard puts into the field, also while the syllable is open. */
const type = (value: string) => void fireEvent.change(field(), { target: { value } });
const press = (key: string, more = {}) => void fireEvent.keyDown(field(), { key, code: key, ...more });
const page = () => ({ count: count(), names: nameRows(), title: shownLines().title, nothing: screen.queryByText(/^(No lessons|Nothing)/)?.textContent });
const ALL = { count: "5 lessons", names: { length: 5 }, title: undefined, nothing: undefined };
const UMBRELLA = { count: "3 of 5 lessons", names: ["냉장고 속 우산 - Team Dubu"], title: "7 lines with 우산", nothing: undefined };

describe("while the learner types", () => {
  it("the page follows the drawing", async () => {
    expect(field()).toHaveAttribute("placeholder", "Lesson or word");
    type("ㅇ");
    await wait(5000);
    expect(page()).toMatchObject(ALL);

    type("우");
    await wait(0);
    expect(page().names).toEqual(UMBRELLA.names);
    await wait(600);
    expect(page()).toMatchObject({ count: "1 of 5 lessons", names: UMBRELLA.names, title: undefined });

    type("우사");
    await wait(60_000);
    expect(page()).toMatchObject({ count: "1 of 5 lessons", names: UMBRELLA.names, nothing: undefined });

    type("우산");
    await wait(450);
    expect(page().title).toBeUndefined();
    await wait(60);
    expect(page()).toEqual(UMBRELLA);

    for (const same of ["우산ㅇ", "우산이", "우산이ㅇ"]) {
      type(same);
      await wait(0);
      expect(page()).toEqual(UMBRELLA);
      await wait(5000);
      expect(page()).toEqual(UMBRELLA);
    }
  });

  it("a full list stays while a word can still come", async () => {
    for (const half of ["ㅃ", "빠"]) {
      type(half);
      await wait(3000);
      expect(page()).toMatchObject(ALL);
    }
    type("빵");
    await wait(510);
    expect(page()).toMatchObject({ names: [], title: "1 line with 빵" });
  });

  it("a word on the way to another one does not flash up", async () => {
    type("물");
    await wait(300);
    type("물ㄱ");
    await wait(300);
    type("물고");
    await wait(300);
    expect(page()).toMatchObject(ALL);
  });

  it("nothing found comes after one second, when nothing begins like this", async () => {
    type("기린");
    await wait(950);
    expect(page()).toMatchObject(ALL);
    await wait(60);
    expect(page()).toEqual({ count: "0 of 5 lessons", names: [], title: undefined, nothing: "No lessons and no lines found for “기린”." });
  });
});

describe("Enter", () => {
  it("shows the lines at once, also while the syllable is open, and a second one changes nothing", async () => {
    type("우산");
    press("Process", { code: "Enter", isComposing: true, keyCode: 229 });
    await wait(0);
    expect(page()).toEqual(UMBRELLA);
    press("Enter");
    await wait(1000);
    expect(page()).toEqual(UMBRELLA);
  });

  it("says nothing found, also when a word could still come", async () => {
    type("우사");
    press("Enter");
    await wait(0);
    expect(page().nothing).toBe("No lessons and no lines found for “우사”.");
    type("우산");
    await wait(510);
    expect(page()).toEqual(UMBRELLA);
  });
});

it.each(["Escape", "the button in the field", "Clear search"])("%s brings the whole list back at once", async (way) => {
  type("기린");
  press("Enter");
  await wait(0);
  if (way === "Escape") {
    press("Escape");
  } else {
    const buttons = screen.getAllByRole("button", { name: "Clear search" });
    fireEvent.click(buttons[way === "Clear search" ? 1 : 0]!);
  }
  await wait(0);
  expect(field()).toHaveValue("");
  expect(page()).toMatchObject(ALL);
});
