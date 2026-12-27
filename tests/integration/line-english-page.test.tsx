// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson, SENTENCES, writtenEnglish } from "../setup/lesson";
import { says } from "../setup/text";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const NAME = "Meaning of this line";
const SAVED = ["It is good.", "The second one.", "The third one."];
const button = () => screen.getByRole("button", { name: NAME });
const note = () => screen.queryByRole("complementary", { name: NAME });
const wordNote = () => screen.getByRole("complementary", { name: "Word note" });
const key = (init: KeyboardEventInit, target: Element = document.body) =>
  act(async () => void fireEvent.keyDown(target, init));

/** A pretend wait for Claude. */
function slowEnglish(reading: Awaited<ReturnType<typeof openLesson>>["reading"]) {
  let finish!: (value: ReturnType<typeof writtenEnglish>) => void;
  let stop!: (error: Error) => void;
  reading.ensureLineText.mockImplementation(
    () => new Promise((resolve, reject) => void ((finish = resolve), (stop = reject))),
  );
  return {
    finish: (value = writtenEnglish(SENTENCES)) => act(async () => finish(value)),
    stop: (error: Error) => act(async () => stop(error)),
  };
}

describe("the button and the key", () => {
  it("opens and closes the English of the current line, without a request when it is saved", async () => {
    const { press, reading } = await openLesson({ english: SAVED, progress: { activeBlockId: "s2" } });
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(note()).toBeNull();
    await press(NAME);
    expect(button()).toHaveAttribute("aria-pressed", "true");
    expect(within(note()!).getByText("The second one.")).toBeVisible();
    await press(NAME);
    expect(note()).toBeNull();
    expect(wordNote()).toHaveTextContent("Click a word to see what it means.");
    expect(wordNote()).toHaveTextContent("Press E to see what the line means.");
    expect(reading.ensureLineText).not.toHaveBeenCalled();
  });

  it("closes with X and with Esc, and the focus goes to the button only when it was in the note", async () => {
    const { press, user } = await openLesson({ english: SAVED });
    await press(NAME);
    await press("Close the meaning");
    expect(note()).toBeNull();
    expect(button()).toHaveFocus();

    const play = screen.getByRole("button", { name: "Play" });
    await key({ key: "e" });
    play.focus();
    await user.keyboard("{Escape}");
    expect(note()).toBeNull();
    expect(play).toHaveFocus();
  });

  it("works with E, also on a Korean keyboard and with the focus on a word", async () => {
    await openLesson({ english: SAVED });
    for (const init of [{ key: "e" }, { key: "E" }, { key: "ㄷ" }, { key: "Process", code: "KeyE" }]) {
      await key(init);
      expect(note()).not.toBeNull();
      await key(init);
      expect(note()).toBeNull();
    }
    const word = screen.getByRole("button", { name: "첫" });
    word.focus();
    await key({ key: "e" }, word);
    expect(note()).not.toBeNull();
    expect(word).toHaveFocus();
  });

  it("does nothing with Ctrl, Cmd, Alt, a held key, in a text field or in a question", async () => {
    await openLesson({ english: SAVED });
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { repeat: true }]) {
      await key({ key: "e", ...init });
    }
    const field = document.body.appendChild(document.createElement("input"));
    await key({ key: "e" }, field);
    field.remove();
    const question = document.body.appendChild(document.createElement("div"));
    question.setAttribute("role", "alertdialog");
    await key({ key: "e" });
    question.remove();
    expect(note()).toBeNull();
  });
});

describe("the word note and the English", () => {
  it("replace each other", async () => {
    const { press, user } = await openLesson({ english: SAVED });
    await press("첫");
    await screen.findByText(says("meaning of 첫"));
    await press(NAME);
    expect(note()).toHaveTextContent("It is good.");
    expect(screen.queryByText(says("meaning of 첫"))).toBeNull();
    await press("문장");
    expect(note()).toBeNull();
    expect(button()).toHaveAttribute("aria-pressed", "false");
    expect(await screen.findByText(says("meaning of 문장"))).toBeVisible();

    // The focus was in the note that goes away.
    screen.getByRole("button", { name: "Add to deck" }).focus();
    await user.keyboard("e");
    expect(button()).toHaveFocus();
  });

  it("shows the English of the current line, not of the line of the word", async () => {
    const { press } = await openLesson({ english: SAVED });
    await press("둘째");
    await press(NAME);
    expect(note()).toHaveTextContent("It is good.");
  });

  it("closes when another line becomes the current one, and does not come back with the old one", async () => {
    const { press } = await openLesson({ english: SAVED });
    await press(NAME);
    screen.getByRole("button", { name: "Close the meaning" }).focus();
    await act(async () => void fireEvent.click(document.querySelector('[data-block-id="s2"]')!));
    expect(note()).toBeNull();
    expect(button()).toHaveFocus();
    await press("Previous sentence");
    expect(note()).toBeNull();
  });

  it("the word note shows the English of its line, and saves it on the card", async () => {
    const { press, reading } = await openLesson({ english: [null, SAVED[1]!] });
    reading.addToDeck.mockResolvedValue({ disposition: "created", reviewCardId: "c1", message: "" });
    await press("둘째");
    expect(await screen.findByText("The second one.")).toBeVisible();
    await press("Explain grammar");
    expect(await screen.findByText("The grammar.")).toBeVisible();
    expect(screen.getByText("The second one.")).toBeVisible();
    await press("Add to deck");
    expect(reading.addToDeck.mock.calls[0]![0]).toMatchObject({ sentenceTranslation: "The second one." });

    // Without a saved one, it is the text that came with the word.
    await press("첫");
    expect(await screen.findByText("The sentence.")).toBeVisible();
  });

  it("the text of an open word note does not change", async () => {
    const { press, reading } = await openLesson();
    const claude = slowEnglish(reading);
    await press(NAME);
    await press("첫");
    await screen.findByText("The sentence.");
    await claude.finish();
    expect(screen.getByText("The sentence.")).toBeVisible();
    await press("문장");
    expect(await screen.findByText("English 1.")).toBeVisible();
  });
});

describe("the first time in a lesson", () => {
  it("shows two grey lines after half a second, and then the English of all lines without another request", async () => {
    const { press, reading } = await openLesson();
    const claude = slowEnglish(reading);
    vi.useFakeTimers();
    await key({ key: "e" });
    expect(reading.ensureLineText).toHaveBeenCalledWith("s1", "en");
    expect(note()).not.toHaveTextContent("Claude writes");
    await act(async () => void vi.advanceTimersByTime(600));
    expect(note()).toHaveTextContent("Claude writes the meaning of each line.");
    expect(note()).toHaveTextContent("This takes some seconds, only the first time.");
    await claude.finish();
    expect(note()).toHaveTextContent("English 1.");
    expect(note()).not.toHaveTextContent("Claude writes");
    vi.useRealTimers();
    await press("Next sentence");
    await press(NAME);
    expect(note()).toHaveTextContent("English 2.");
    expect(reading.ensureLineText).toHaveBeenCalledTimes(1);
  });

  it("goes on when the note is closed, and asks once", async () => {
    const { press, reading } = await openLesson();
    const claude = slowEnglish(reading);
    await press(NAME);
    await press(NAME);
    await press(NAME);
    await press(NAME);
    expect(reading.ensureLineText).toHaveBeenCalledTimes(1);
    await claude.finish();
    expect(note()).toBeNull();
    await press(NAME);
    expect(note()).toHaveTextContent("English 1.");
    expect(reading.ensureLineText).toHaveBeenCalledTimes(1);
  });

  it("does not show the English of another Korean text", async () => {
    const { press, reading } = await openLesson();
    reading.ensureLineText.mockResolvedValue([{ blockId: "s1", korean: "다른 문장.", text: "Another one." }]);
    await press(NAME);
    expect(await within(note()!).findByRole("alert")).toHaveTextContent("This line was changed. Reload the page.");
    expect(note()).not.toHaveTextContent("Another one.");
    // The page keeps the old Korean, so asking again cannot help.
    expect(within(note()!).getByRole("button", { name: "Reload" })).toBeEnabled();
    expect(within(note()!).queryByRole("button", { name: "Try again" })).toBeNull();
    await press(NAME);
    await press(NAME);
    expect(note()).toHaveTextContent("This line was changed. Reload the page.");
    expect(reading.ensureLineText).toHaveBeenCalledTimes(1);
  });
});

describe("no English", () => {
  it("gives the reason, and Try again asks again", async () => {
    const { press, reading } = await openLesson();
    reading.ensureLineText.mockRejectedValueOnce(new Error("secret"));
    await press(NAME);
    expect(await within(note()!).findByRole("alert")).toHaveTextContent("The meaning could not be made.");
    expect(note()).toHaveTextContent("The lesson and the voice still work.");
    await press("Try again");
    expect(note()).toHaveTextContent("English 1.");
    expect(within(note()!).queryByRole("alert")).toBeNull();
    // The button that had the focus is gone.
    expect(button()).toHaveFocus();
  });

  it("keeps a reason with its own line, and asks again after closing", async () => {
    const { press, reading } = await openLesson();
    reading.ensureLineText.mockRejectedValueOnce(new Error("x"));
    await press(NAME);
    await within(note()!).findByRole("alert");
    await press("Next sentence");
    await press(NAME);
    expect(note()).toHaveTextContent("English 2.");
    expect(reading.ensureLineText).toHaveBeenLastCalledWith("s2", "en");
  });

  it("says that a line has no Korean, and asks nothing", async () => {
    const { press, reading } = await openLesson({ sentences: ["Oh, what a day!", "비가 와요."] });
    await press(NAME);
    expect(note()).toHaveTextContent("This line has no Korean.");
    expect(reading.ensureLineText).not.toHaveBeenCalled();
  });
});

describe("a sheet at the bottom", () => {
  it("does not cover the current line", async () => {
    const { container, press } = await openLesson({ english: SAVED, progress: { activeBlockId: "s3" } });
    const scrollBy = vi.fn();
    const line = container.querySelector<HTMLElement>('[data-block-id="s3"]')!;
    const scroller = container.querySelector<HTMLElement>(".overflow-y-auto")!;
    scroller.scrollBy = scrollBy as never;
    const box = (top: number, bottom: number) => () => ({ top, bottom, left: 0, right: 0, width: 0, height: bottom - top }) as DOMRect;
    scroller.getBoundingClientRect = box(60, 700);
    line.getBoundingClientRect = box(600, 680);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(200);
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
      element.tagName === "ASIDE" ? ({ position: "absolute" } as CSSStyleDeclaration) : real(element, pseudo),
    );
    await press(NAME);
    // The sheet starts at 500, with 24 px of air.
    expect(scrollBy).toHaveBeenCalledWith({ top: 204 });
  });
});

describe("the speed on a phone", () => {
  it("stands in the three dots, is the same setting, and the menu stays open", async () => {
    const { container, saveReadingPreferences, user } = await openLesson();
    const more = container.querySelector<HTMLElement>('[aria-label="More"]')!;
    more.closest<HTMLElement>(".tablet\\:hidden")!.classList.remove("tablet:hidden");
    await user.click(more);
    const speed = screen.getByRole("radiogroup", { name: "Speed" });
    expect(within(speed).getByRole("radio", { name: "Slow" })).toBeChecked();
    await user.click(within(speed).getByRole("radio", { name: "Normal" }));
    expect(saveReadingPreferences).toHaveBeenLastCalledWith({ speed: "normal" });
    expect(screen.getByRole("radio", { name: "Normal" })).toBeChecked();
    expect(screen.getByText("Edit lesson")).toBeInTheDocument();
  });
});

describe("the squares of the audio bar", () => {
  const openWithWidth = async (width: number, count: number) => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
    const { container } = await openLesson({ sentences: Array.from({ length: count }, (_, index) => `문장 ${index}.`) });
    await waitFor(() => expect(container.querySelector('[role="slider"]')).not.toBeNull());
    return container.querySelectorAll("[data-square]").length;
  };

  it("are one normal bar when each one has less than 4 px", async () => {
    expect(await openWithWidth(90, 30)).toBe(0);
    cleanup();
    expect(await openWithWidth(120, 30)).toBe(30);
    cleanup();
    expect(await openWithWidth(900, 81)).toBe(0);
  });
});
