// @vitest-environment jsdom

import { cleanup, createEvent, fireEvent, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { endPretendServer } from "../setup/pretend-server.js";
import { address, arrow, isAt, openWholeSona, settle } from "../setup/whole-sona.js";

/** What the browser would open by itself. jsdom cannot open a page. */
let opened: string[] = [];
const catchLink = (event: MouseEvent) => {
  const link = (event.target as Element).closest("a");
  if (link && !event.defaultPrevented) {
    opened.push(link.getAttribute("href")!);
    event.preventDefault();
  }
};
beforeEach(() => {
  opened = [];
  window.addEventListener("click", catchLink);
});
afterEach(() => {
  window.removeEventListener("click", catchLink);
  cleanup();
  endPretendServer();
});

const menuItem = (name: string) => async () =>
  within(await screen.findByRole("navigation", { name: "Main menu" })).getByRole("link", { name });
const link = (name: string) => async () => screen.findByRole("link", { name });

/** Before the lesson is there, another page has the arrow. */
const lessonArrow = async () => {
  await screen.findByText("2 of 3");
  return arrow();
};

const LINKS: Array<[name: string, from: string, find: () => Promise<HTMLElement>, href: string, options?: { isPhone: boolean }]> = [
  ["a lesson in the Library", "/library", link("Open In the park"), "/lessons/1"],
  ["Today in the menu", "/library", menuItem("Today"), "/"],
  ["Library in the menu", "/settings", menuItem("Library"), "/library"],
  ["Settings in the menu", "/library", menuItem("Settings"), "/settings"],
  ["the arrow of a lesson", "/lessons/1", lessonArrow, "/library"],
  ["the arrow of Add a lesson", "/library/add", arrow, "/library"],
  ["the arrow of a page that is gone", "/lessons/12", arrow, "/library"],
  ["Open the Library", "/lessons/12", link("Open the Library"), "/library"],
  ["Open Today", "/lessen", link("Open Today"), "/"],
];

describe.each(LINKS)("%s", (_, from, find, href, options) => {
  it("has its address, and a click or Enter stays in this page", async () => {
    const { user } = await openWholeSona(from, options);
    const element = await find();
    expect(element).toHaveAttribute("href", href);
    await user.click(element);
    await isAt(href);

    cleanup();
    endPretendServer();
    const again = await openWholeSona(from, options);
    (await find()).focus();
    await again.user.keyboard(" ");
    await settle();
    expect(address()).toBe(from);
    await again.user.keyboard("{Enter}");
    await isAt(href);
    expect(opened).toEqual([]);
  });

  it("Cmd, Ctrl, Shift and the middle button belong to the browser", async () => {
    await openWholeSona(from, options);
    const element = await find();
    for (const key of ["metaKey", "ctrlKey", "shiftKey"]) {
      fireEvent.click(element, { [key]: true });
    }
    expect(opened).toEqual([href, href, href]);
    const middle = createEvent("auxclick", element, { bubbles: true, cancelable: true, button: 1 });
    fireEvent(element, middle);
    expect(middle.defaultPrevented).toBe(false);
    await settle();
    expect(address()).toBe(from);
  });
});

it("the arrow to the ways on a phone is a link too", async () => {
  const { press, user } = await openWholeSona("/library", { isPhone: true });
  await press("Add a lesson");
  await press(/Paste Korean text/);
  const element = await arrow();
  expect(element).toHaveAttribute("href", "/library/add");
  await user.click(element);
  await isAt("/library/add");
});

it("with new text, a Cmd+click on the arrow asks nothing and changes nothing", async () => {
  const { user } = await openWholeSona("/library/add");
  const field = await screen.findByRole("textbox", { name: "What should it be about?" });
  await user.type(field, "subway");
  fireEvent.click(await arrow(), { metaKey: true });
  expect(opened).toEqual(["/library"]);
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(field).toHaveValue("subway");
});

it("the links have a filter in their address, and never the search", async () => {
  const { open, user } = await openWholeSona("/library?show=articles");
  await user.type(await screen.findByRole("textbox", { name: "Search library" }), "park");
  await open("In the park");
  expect(await arrow()).toHaveAttribute("href", "/library?show=articles");
});

it("a second tap that Sona stops opens no link", async () => {
  await openWholeSona("/review");
  const spot = { detail: 1, clientX: 200, clientY: 780 };
  await screen.findByRole("heading", { name: "빵" });
  fireEvent.click(screen.getAllByRole("button", { name: /^Show the meaning/ })[0]!, spot);
  await screen.findByText("meaning 0");
  await new Promise((resolve) => setTimeout(resolve, 750));
  fireEvent.click(screen.getAllByRole("button", { name: /^Good/ })[0]!, { ...spot, clientX: 600 });
  const today = await menuItem("Today")();
  fireEvent.click(today, { ...spot, clientX: 610 });
  await settle();
  expect(opened).toEqual([]);
  expect(address()).toBe("/review");
});
