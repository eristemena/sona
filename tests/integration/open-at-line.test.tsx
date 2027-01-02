// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { forgetLines } from "../../apps/renderer/lib/lesson-lines.js";
import { createMeanings, type Meanings } from "../setup/meanings.js";
import { closePages, openPages } from "../setup/real-pages.js";
import { address, back, forward, settle } from "../setup/whole-sona.js";

const LINES = ["비가 와요.", "우산이 있어요.", "문이 열려요.", "바람이 불어요.", "우산을 펴요.", "집에 가요."];

// The whole app with the real server needs some seconds on a busy computer.
describe("a lesson that opens at a line", { timeout: 20_000 }, () => {
  let server: Meanings;
  let id: string;
  let blocks: string[];
  beforeEach(async () => {
    forgetLines();
    server = await createMeanings();
    ({ id, blockIds: blocks } = server.lesson(LINES));
  });
  afterEach(async () => {
    closePages();
    await server.close();
  });

  const place = () => server.rowsOf("reading_progress");
  const savePlace = (line: number, playbackState = "paused") =>
    server.api("reading/saveReadingProgress", {
      contentItemId: id, activeBlockId: blocks[line - 1], playbackState, playbackRate: 1, currentTimeMs: 300, highlightedTokenIndex: null,
    });
  const line = async (number: number) =>
    waitFor(() => expect(document.querySelector("[aria-current=true][data-block-id]")?.getAttribute("data-sentence")).toBe(LINES[number - 1]));
  const open = async (at: string) => {
    const page = await openPages(server, at);
    await screen.findByRole("group", { name: "Lesson text" });
    await waitFor(() => expect(screen.getByRole("button", { name: "Play" })).toBeEnabled());
    await settle();
    return page;
  };
  const at = (number: number | string) => `/lessons/${id}?line=${number}`;
  const note = () => screen.queryByText(/^Your place is still line/)?.textContent;

  it("is only a look: closing, hiding, the speed, a word, Edit and a refresh save nothing", async () => {
    await savePlace(2);
    const before = place();
    let page = await open(at(5));
    await line(5);
    expect(address()).toBe(at(5));
    await waitFor(() => expect(note()).toBe("Your place is still line 2."));

    await page.user.click(screen.getByRole("button", { name: "Normal" }));
    await page.user.click(within(screen.getByRole("group", { name: "Lesson text" })).getByRole("button", { name: "집에" }));
    fireEvent(window, new Event("pagehide"));
    await settle();
    await page.user.click(screen.getByRole("button", { name: /^Edit/ }));
    await settle();
    expect(address()).toBe(`/lessons/${id}/edit`);
    await back();
    await line(5);
    expect(address()).toBe(at(5));

    cleanup();
    page = await open(at(5));
    await line(5);
    await act(async () => page.go("/settings"));
    await settle();
    expect(place()).toEqual(before);
    // No sound was asked for.
    expect(page.calls.map(({ method }) => method)).not.toContain("reading/ensureBlockAudio");
    expect(page.calls.map(({ method }) => method)).not.toContain("reading/saveReadingProgress");
  });

  it.each([
    ["Play, also without a sound", async (page: any) => page.user.click(screen.getByRole("button", { name: "Play" })), 5],
    ["a click on the same line", async () => void fireEvent.click(document.querySelector("[aria-current=true]")!), 5],
    ["a click on another line", async () => void fireEvent.click(document.querySelectorAll("[data-block-id]")[3]!), 4],
    ["the next line", async (page: any) => page.user.click(screen.getByRole("button", { name: /^Next/ })), 6],
  ])("%s is the new place, and the number leaves the address", async (_what, press, expected) => {
    await savePlace(2);
    const page = await open(at(5));
    await line(5);
    const steps = window.history.length;
    await press(page);
    await settle();
    expect(address()).toBe(`/lessons/${id}`);
    expect(window.history.length).toBe(steps);
    await waitFor(() => expect(place()).toMatchObject([{ active_block_id: blocks[expected - 1] }]));
    expect(note()).toBeUndefined();
    await line(expected);
  });

  it.each(["99", "0", "-1", "x", "", "5x"])("?line=%s opens the saved place, and leaves the address", async (number) => {
    await savePlace(2);
    await open(at(number));
    await line(2);
    await waitFor(() => expect(address()).toBe(`/lessons/${id}`));
    expect(note()).toBeUndefined();
  });

  it("says nothing of a place in a new lesson, in a finished one, and at the same line", async () => {
    await open(at(5));
    await line(5);
    expect(note()).toBeUndefined();
    expect(place()).toEqual([]);
    cleanup();

    await savePlace(5);
    await open(at(5));
    await line(5);
    expect(note()).toBeUndefined();
    cleanup();

    await savePlace(6, "ended");
    await open(at(5));
    await line(5);
    expect(note()).toBeUndefined();
  });

  it("the same lesson two times in the history has two lines", async () => {
    const page = await open(at(5));
    await line(5);
    await act(async () => page.go(at(3)));
    await line(3);
    await act(async () => page.go("/settings"));
    await settle();
    await back();
    await line(3);
    await act(async () => window.history.go(-1));
    await settle();
    await line(5);
    await forward();
    await line(3);
  });
});
