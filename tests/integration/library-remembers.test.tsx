// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { libraryLesson } from "../setup/library.js";
import { endPretendServer, Refusal } from "../setup/pretend-server.js";
import { named } from "../setup/text.js";
import { address, arrow, back, forward, openWholeSona, settle, type WholeSona } from "../setup/whole-sona.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

const LESSONS = Array.from({ length: 30 }, (_, index) =>
  libraryLesson(`many:${index + 10}`, `Rain number ${index + 10}`, { createdAt: index, ...(index < 2 ? { sourceType: "generated" as const } : {}) }),
);
const open = (from = "/library", change = {}) => openWholeSona(from, { lessons: LESSONS, change });
const field = () => screen.findByRole("textbox", { name: "Search library" });
const order = () => screen.findByRole("combobox", { name: "Sort library" });
const list = () => screen.getByRole("main");
const rows = () => screen.queryAllByRole("link", { name: /^Open / });
const scrollTo = (top: number) => {
  list().scrollTop = top;
  fireEvent.scroll(list());
};
/** A search, an order and a place. */
async function change({ user }: WholeSona, { top = 500 } = {}) {
  await user.type(await field(), "number 1");
  await user.selectOptions(await order(), "title-asc");
  scrollTo(top);
}
async function isAsBefore(top = 500) {
  expect(await field()).toHaveValue("number 1");
  expect(await order()).toHaveValue("title-asc");
  await waitFor(() => expect(rows()).toHaveLength(10));
  expect(list().scrollTop).toBe(top);
}
async function isFresh() {
  await waitFor(() => expect(rows()).toHaveLength(30));
  expect(await field()).toHaveValue("");
  expect(await order()).toHaveValue("last-read");
  expect(list().scrollTop).toBe(0);
}

describe("the search, the order and the place are there again", () => {
  it.each(["Settings", "Today"])("after %s and Back, also when the click came at once", async (name) => {
    const sona = await open();
    await change(sona);
    await sona.menu(name);
    await back();
    expect(address()).toBe("/library");
    await isAsBefore();
  });

  it.each(["the arrow", "Back"])("after a lesson and %s, with the focus on its row", async (way) => {
    const sona = await open();
    await change(sona);
    await sona.open("Rain number 15");
    await (way === "Back" ? back() : sona.user.click(await arrow()));
    await settle();
    await isAsBefore();
    await waitFor(() => expect(screen.getByRole("link", { name: named("Open Rain number 15") })).toHaveFocus());
  });

  it("after Add a lesson", async () => {
    const sona = await open();
    await change(sona);
    await sona.press("Add a lesson");
    await sona.user.click(await arrow());
    await settle();
    await isAsBefore();
  });

  it("after a refresh, and after Back and Forward", async () => {
    const sona = await open();
    await change(sona);
    // The note is written a moment after the last change.
    await act(() => new Promise((resolve) => setTimeout(resolve, 250)));
    sona.unmount();
    endPretendServer();
    await openWholeSona(null, { lessons: LESSONS });
    await settle();
    await isAsBefore();
    await back();
    expect(address()).toBe("/settings");
    await forward();
    await isAsBefore();
  });

  it("each Library in the history has its own", async () => {
    const sona = await open("/library?show=articles");
    await change(sona);
    await sona.menu("Library");
    expect(address()).toBe("/library");
    await isFresh();
    await sona.user.type(await field(), "number 3");
    scrollTo(40);
    await sona.menu("Settings");
    await back();
    expect(await field()).toHaveValue("number 3");
    expect(list().scrollTop).toBe(40);
    await back();
    expect(address()).toBe("/library?show=articles");
    expect(await field()).toHaveValue("number 1");
    expect(await order()).toHaveValue("title-asc");
    await waitFor(() => expect(list().scrollTop).toBe(500));
    await forward();
    expect(await field()).toHaveValue("number 3");
  });
});

describe("the place waits for the rows", () => {
  it("of a slow server, and a learner who scrolls first keeps the own place", async () => {
    let answer = () => {};
    const sona = await open();
    await change(sona);
    await sona.menu("Settings");
    sona.answers["content/listLibraryItems"] = () => new Promise((resolve) => (answer = () => resolve(LESSONS)));
    await back();
    expect(rows()).toHaveLength(0);
    expect(list().scrollTop).toBe(0);
    await act(async () => answer());
    await isAsBefore();

    await sona.menu("Settings");
    await back();
    scrollTo(70);
    await act(async () => answer());
    await settle();
    await isAsBefore(70);
  });

  it("and is not lost when the learner goes away before they are there", async () => {
    const sona = await open();
    await change(sona);
    await sona.menu("Settings");
    sona.answers["content/listLibraryItems"] = () => new Promise(() => {});
    await back();
    await sona.menu("Settings");
    sona.answers["content/listLibraryItems"] = () => LESSONS;
    await back();
    await isAsBefore();
  });

  it("and comes after 'Try again' when the list could not load", async () => {
    const sona = await open();
    await change(sona);
    await sona.menu("Settings");
    sona.answers["content/listLibraryItems"] = () => new Refusal(500, "No.");
    await back();
    expect(await field()).toHaveValue("number 1");
    sona.answers["content/listLibraryItems"] = () => LESSONS;
    await sona.press("Try again");
    await isAsBefore();
  });

  it("a list that is empty by now gives no error", async () => {
    const sona = await open();
    await change(sona);
    await sona.menu("Settings");
    sona.answers["content/listLibraryItems"] = () => [];
    await back();
    expect(await screen.findByRole("heading", { name: "No lessons yet" })).toBeVisible();
  });
});

describe("'Library' in the menu starts fresh", () => {
  it("from another page", async () => {
    const sona = await open();
    await change(sona);
    await sona.menu("Settings");
    await sona.menu("Library");
    await isFresh();
  });

  it("while it is open without a filter: no new step", async () => {
    const sona = await open();
    await change(sona);
    const length = window.history.length;
    await sona.menu("Library");
    await isFresh();
    expect(window.history.length).toBe(length);
    // Also the next time.
    await sona.menu("Settings");
    await back();
    await isFresh();
    await back();
    expect(address()).toBe("/settings");
  });

  it("while it is open with a filter: one new step, and Back brings all of it back", async () => {
    const sona = await open("/library?show=articles");
    await change(sona);
    await sona.menu("Library");
    expect(address()).toBe("/library");
    await isFresh();
    await back();
    expect(address()).toBe("/library?show=articles");
    expect(await field()).toHaveValue("number 1");
    await waitFor(() => expect(list().scrollTop).toBe(500));
  });
});

it("another filter keeps the search and adds no step", async () => {
  const sona = await open();
  await change(sona);
  const length = window.history.length;
  await sona.press("Articles");
  expect(address()).toBe("/library?show=articles");
  expect(await field()).toHaveValue("number 1");
  expect(window.history.length).toBe(length);
});

it("the search is in no address and in no request", async () => {
  const sona = await open();
  await change(sona);
  const addresses = [address()];
  await sona.open("Rain number 15");
  addresses.push(address(), (await arrow()).getAttribute("href")!);
  await back();
  await sona.menu("Settings");
  addresses.push(address());
  expect(addresses.join()).not.toMatch(/number/);
  expect(JSON.stringify(sona.requests)).not.toContain("number 1");
});
