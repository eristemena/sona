// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TextSquares } from "../../apps/renderer/components/ui/text-squares";
import { findWordPlace } from "../../packages/domain/src/content/word-place.js";
import { localJsSegmenter } from "../../packages/domain/src/tokenizer/local-js-segmenter.js";
import { endAway } from "../setup/away.js";
import { openLesson } from "../setup/lesson";
import { openListen, roundOf } from "../setup/listen-page.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { says } from "../setup/text";

afterEach(() => {
  cleanup();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const LINE = "저는 coffee를 마셔요.";
const box = (text = "coffee") => [...document.querySelectorAll<HTMLElement>("[data-start]")].find((square) => square.textContent === text)!;

/** What a copy from one square to another one gives. */
function copy(from: Element, to: Element) {
  const range = document.createRange();
  range.setStart(from.firstChild!, 0);
  range.setEnd(to.firstChild!, 1);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  const setData = vi.fn();
  fireEvent.copy(from, { clipboardData: { setData } });
  window.getSelection()!.removeAllRanges();
  return setData.mock.calls[0]?.[1];
}

it("a line is divided into words with the English word whole and with its particle", () => {
  expect(localJsSegmenter.tokenize("K-pop을 듣고 coffee를 마셔요, don't worry!")).toEqual(["K-pop을", "듣고", "coffee를", "마셔요", "don't", "worry"]);
  // As before.
  expect(localJsSegmenter.tokenize("TV로 OK라고 했어요, KTX 2편을")).toEqual(["TV", "로", "OK", "라고", "했어요", "KTX", "2", "편을"]);
});

describe("an English word in the squares of a lesson", () => {
  it("is one box, and a tap on it or on its particle opens the word", async () => {
    const lesson = await openLesson({ sentences: [LINE] });
    expect(parseFloat(box().style.width)).toBe(2 * (parseFloat(box("저").style.width) - 1) + 1);
    await lesson.user.click(box());
    expect(await screen.findByText(says("meaning of coffee를"))).toBeInTheDocument();
    expect(lesson.reading.lookupWord).toHaveBeenCalledWith(expect.objectContaining({ token: "coffee를" }));

    const word = screen.getByRole("button", { name: "coffee를" });
    expect(word).toContainElement(box("를"));
    expect(word.querySelector("svg")).not.toBeNull();
  });

  it("has one line under it when it belongs to a card", async () => {
    await openLesson({ sentences: [LINE], cardWords: [["coffee를"]] });
    const word = screen.getByRole("button", { name: "coffee를, from your cards" });
    expect(word).toContainElement(box());
    expect(word.querySelectorAll("svg")).toHaveLength(1);
  });

  it("is yellow with its particle while the voice says it", async () => {
    const lesson = await openLesson({ sentences: [LINE] });
    await lesson.press("Play");
    act(() => {
      Object.defineProperty(lesson.audio, "currentTime", { configurable: true, value: 0.5 });
      fireEvent.timeUpdate(lesson.audio);
    });
    await vi.waitFor(() => expect(lesson.yellow()).toBe("coffee를"));
    expect(box().className).toContain("bg-(--hl)");
    expect(box("를").className).toContain("bg-(--hl)");
  });

  it("is copied as normal text", async () => {
    await openLesson({ sentences: [LINE, "네, 좋아요."] });
    expect(copy(box("는"), box("마"))).toBe("는 coffee를 마");
    expect(copy(box(), box("네"))).toBe("coffee를 마셔요.\n네");
  });
});

it("review and Today have the same box, with one circle and a normal copy", () => {
  render(<TextSquares mark={findWordPlace(LINE, ["coffee를"])} sentence={LINE} width={900} />);
  const circled = box().parentElement!;
  expect(circled).toHaveTextContent("coffee를");
  expect(circled.querySelectorAll("svg")).toHaveLength(1);
  const size = parseFloat(box("저").style.width);
  expect(parseFloat(box().style.width)).toBe(2 * (size - 1) + 1);
  // 저는 _ coffee를 _ 마셔요. is 11 squares wide.
  expect(parseFloat(document.querySelector<HTMLElement>("[data-sentence]")!.style.width)).toBe(11 * (size - 1) + 1);
  expect(copy(box("저"), box("를"))).toBe("저는 coffee를");
});

it("Listen and build has the same box on its paper and in its line", async () => {
  const page = await openListen({ rounds: [roundOf([LINE])] });
  await page.press("Play the line");
  await page.end();
  await page.build(LINE);
  const placed = document.querySelector<HTMLElement>('[data-place="coffee를"]')!;
  const written = [...placed.querySelectorAll<HTMLElement>("[aria-hidden]")].filter((square) => square.textContent);
  expect(written.map((square) => square.textContent)).toEqual(["coffee", "를"]);
  expect(parseFloat(written[0]!.style.width)).toBeCloseTo(2 * (parseFloat(written[1]!.style.width) - 1) + 1);

  await page.press(/^Check/);
  expect(document.querySelector(`[data-sentence="${LINE}"]`)).not.toBeNull();
  expect(box()).toBeInTheDocument();
  expect(copy(box("저"), box())).toBe("저는 coffee");
});
