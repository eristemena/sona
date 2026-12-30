// @vitest-environment jsdom

import { cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";

afterEach(() => {
  cleanup();
  window.getSelection()!.removeAllRanges();
  vi.restoreAllMocks();
});

const SENTENCES = ["물이 끓어.", "차를 마셔.", "비가 와.", "추워."];
const spaces = (container: HTMLElement) => [...container.querySelectorAll<HTMLElement>("[data-space]")];

/** What a copy gives, or nothing when the browser does it. */
function copy(from: Element, start: number, to: Element, end: number) {
  const range = document.createRange();
  range.setStart(from.firstChild!, start);
  range.setEnd(to.firstChild!, end);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  const setData = vi.fn();
  fireEvent.copy(screen.getByRole("group", { name: "Lesson text" }), { clipboardData: { setData } });
  return setData.mock.calls[0]?.[1];
}

describe("a space in Reading", () => {
  it.each([true, false])("stands only before a paragraph, and the numbers go on (squares: %s)", async (squares) => {
    const { container } = await openLesson({ sentences: SENTENCES, spacesBefore: [3], squares });
    const [space, ...others] = spaces(container);
    expect(others).toEqual([]);
    expect(space!.nextElementSibling).toHaveAttribute("data-block-id", "s3");
    expect(space!.previousElementSibling).toHaveAttribute("data-block-id", "s2");
    // Nothing in it, also not for a screen reader.
    expect(space).toBeEmptyDOMElement();
    expect(space).toHaveAttribute("aria-hidden", "true");
    expect([...container.querySelectorAll("[data-block-id] > button")].map((button) => button.textContent)).toEqual(["1", "2", "3", "4"]);
  });

  it("a tap in it does nothing", async () => {
    const lesson = await openLesson({ sentences: SENTENCES, spacesBefore: [3] });
    fireEvent.click(spaces(lesson.container)[0]!);
    expect(lesson.current()).toBe("s1");
    expect(lesson.saved()).toEqual([]);
    expect(lesson.asked()).toEqual([]);
  });

  it("a lesson without paragraphs has none", async () => {
    const { container } = await openLesson({ sentences: SENTENCES });
    expect(spaces(container)).toEqual([]);
  });
});

describe("copied text", () => {
  const square = (container: HTMLElement, id: string, start: number) =>
    container.querySelector(`[data-block-id="${id}"] [data-start="${start}"]`)!;

  it("has an empty line at a space, with squares", async () => {
    const { container } = await openLesson({ sentences: SENTENCES, spacesBefore: [3] });
    expect(copy(square(container, "s1", 3), 0, square(container, "s4", 1), 1)).toBe("끓어.\n차를 마셔.\n\n비가 와.\n추워");
    // It starts at the paragraph, so there is nothing before it.
    expect(copy(square(container, "s3", 0), 0, square(container, "s4", 0), 1)).toBe("비가 와.\n추");
  });

  it("has an empty line at a space, without squares", async () => {
    const { container } = await openLesson({ sentences: SENTENCES, spacesBefore: [3], squares: false });
    const word = (name: string) => [...container.querySelectorAll("[data-token-index]")].find(({ textContent }) => textContent === name)!;
    expect(copy(word("마셔"), 0, word("추워"), 2)).toBe("마셔.\n\n비가 와.\n추워");
    // Without a space in it, the browser copies as always.
    expect(copy(word("끓어"), 0, word("마셔"), 2)).toBeUndefined();
    expect(copy(word("비가"), 0, word("추워"), 2)).toBeUndefined();
  });
});
