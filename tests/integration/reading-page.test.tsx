// @vitest-environment jsdom

import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson, SENTENCES } from "../setup/lesson";
import { says } from "../setup/text";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const squaresOf = (container: HTMLElement) => container.querySelectorAll("[data-start]").length;

describe("the text of a lesson", () => {
  it("has one square for each letter and sign, and normal lines when Squares is off", async () => {
    const lesson = await openLesson();
    expect(squaresOf(lesson.container)).toBe(SENTENCES.join("").length);
    // One word is one button with the whole word as its name.
    expect(screen.getByRole("button", { name: "문장" })).toBeInTheDocument();

    await lesson.user.click(screen.getByRole("switch", { name: "Squares" }));
    expect(lesson.saveReadingPreferences).toHaveBeenCalledWith({ squares: false });
    expect(squaresOf(lesson.container)).toBe(0);
    expect(lesson.container.querySelector('[data-block-id="s1"] p')).toHaveTextContent(SENTENCES[0]!);
  });

  it("opens without squares when that was the last choice", async () => {
    const lesson = await openLesson({ squares: false });
    expect(screen.getByRole("switch", { name: "Squares" })).not.toBeChecked();
    expect(squaresOf(lesson.container)).toBe(0);
  });

  it("has a normal line for a sentence without Korean, and its words still open", async () => {
    const lesson = await openLesson({ sentences: ["정말 좋아요.", "Oh my love"] });
    expect(lesson.container.querySelector('[data-block-id="s2"]')!.querySelector("[data-start]")).toBeNull();
    await lesson.press("love");
    expect(await screen.findByText("meaning of love")).toBeInTheDocument();
  });

  it("opens the word when its sign is clicked", async () => {
    const lesson = await openLesson();
    const comma = [...lesson.container.querySelectorAll("[data-start]")].find((square) => square.textContent === ",")!;
    await lesson.user.click(comma);
    expect(await screen.findByText(says("meaning of 문장"))).toBeInTheDocument();
  });

  it("copies normal text, also over two sentences", async () => {
    const lesson = await openLesson();
    const group = screen.getByRole("group", { name: "Lesson text" });
    const range = document.createRange();
    range.setStart(lesson.container.querySelector('[data-block-id="s1"] [data-start="2"]')!.firstChild!, 0);
    range.setEnd(lesson.container.querySelector('[data-block-id="s2"] [data-start="1"]')!.firstChild!, 1);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);

    const setData = vi.fn();
    fireEvent.copy(group, { clipboardData: { setData } });
    expect(setData).toHaveBeenCalledWith("text/plain", "문장, 좋아요.\n둘째");

    // Nothing is marked: the clipboard keeps what it has.
    range.collapse(true);
    fireEvent.copy(group, { clipboardData: { setData } });
    expect(setData).toHaveBeenCalledTimes(1);
    window.getSelection()!.removeAllRanges();
  });

  it("chooses a sentence without playing it, and plays it from its number", async () => {
    const lesson = await openLesson();
    fireEvent.click(lesson.container.querySelector('[data-block-id="s2"]')!);
    expect(lesson.current()).toBe("s2");
    expect(lesson.asked()).toEqual([]);
    expect(lesson.saved()).toEqual([["s2", "idle", 0]]);

    fireEvent.click(screen.getByLabelText("Play sentence 3"));
    expect(lesson.current()).toBe("s3");
    expect(await screen.findByRole("button", { name: "Pause" })).toBeInTheDocument();
  });
});

describe("the keyboard", () => {
  it("has one Tab stop for the whole text, and arrows for words and sentences", async () => {
    const lesson = await openLesson({ progress: { activeBlockId: "s2" } });
    const stops = () => [...lesson.container.querySelectorAll('[data-token-index][tabindex="0"]')];
    expect(stops().map((word) => word.getAttribute("aria-label"))).toEqual(["둘째"]);

    (stops()[0] as HTMLElement).focus();
    await lesson.user.keyboard("{ArrowRight}");
    expect(screen.getAllByRole("button", { name: "문장이에요" })[0]).toHaveFocus();
    await lesson.user.keyboard("{ArrowUp}");
    expect(screen.getByRole("button", { name: "첫" })).toHaveFocus();
    expect(stops()).toHaveLength(1);

    await lesson.user.keyboard("{Enter}");
    expect(await screen.findByText(says("meaning of 첫"))).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "첫" })).toHaveFocus();
    await lesson.user.keyboard("{Escape}");
    expect(screen.queryByText(says("meaning of 첫"))).toBeNull();
  });

  it("goes to a sentence on the bar with the arrows, Home and End", async () => {
    const lesson = await openLesson();
    const slider = screen.getByRole("slider", { name: "Sentence" });
    expect(slider).toHaveAttribute("aria-valuetext", "sentence 1 of 3");
    slider.focus();
    await lesson.user.keyboard("{ArrowRight}");
    expect(lesson.current()).toBe("s2");
    await lesson.user.keyboard("{End}");
    expect(slider).toHaveAttribute("aria-valuetext", "sentence 3 of 3");
    await lesson.user.keyboard("{Home}{ArrowLeft}");
    expect(lesson.current()).toBe("s1");
    fireEvent.click(slider.querySelector('[data-square="1"]')!);
    expect(lesson.current()).toBe("s2");
  });
});

describe("the word note", () => {
  it("says what to do, shows and hides the grammar, and asks for it once", async () => {
    const lesson = await openLesson();
    const note = screen.getByRole("complementary", { name: "Word note" });
    expect(note).toHaveTextContent("Click a word to see what it means.");

    await lesson.press("좋아요");
    await within(note).findByText(says("meaning of 좋아요"));
    await lesson.press("Explain grammar");
    expect(within(note).getByText("The grammar.")).toBeInTheDocument();
    await lesson.press("Hide grammar");
    expect(within(note).queryByText("The grammar.")).toBeNull();
    await lesson.press("Explain grammar");
    expect(within(note).getByText("The grammar.")).toBeInTheDocument();
    expect(lesson.reading.explainGrammar).toHaveBeenCalledTimes(1);
  });

  it("stays open while the audio plays", async () => {
    const lesson = await openLesson();
    await lesson.press("좋아요");
    await lesson.press("Play");
    await lesson.press("Next sentence");
    expect(screen.getByRole("heading", { name: "좋아요" })).toBeInTheDocument();
  });
});
