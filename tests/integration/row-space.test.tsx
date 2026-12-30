// @vitest-environment jsdom

import { cleanup } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const classesOf = (element: Element) => element.className.split(" ");

// 812 px: 41 px squares. 797 px, the same window with a scroll bar: 40.8 px. 738 px, a window of 1200 px: 37.9 px. 362 px: a phone.
it.each([812, 797, 738, 362])("the rows stand 8 px apart on a phone and 11 px from 641 px, whatever the size of the squares (%i px)", async (width) => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(width);
  const { container } = await openLesson({ sentences: ["물이 끓어.", "차를 마셔."], spacesBefore: [2] });
  const squares = [...container.querySelectorAll<HTMLElement>("[data-block-id] p > span span[aria-hidden], [data-block-id] p > span[aria-hidden]")].filter(
    ({ style }) => style.height,
  );
  expect(squares.length).toBeGreaterThanOrEqual(20);
  for (const square of squares) {
    expect(classesOf(square)).toEqual(expect.arrayContaining(["mb-2", "tablet:mb-[11px]"]));
    expect(square.style.marginBottom).toBe("");
  }
  expect(classesOf(container.querySelector("[data-space]")!)).toEqual(["h-[45px]", "tablet:h-[52px]"]);
});
