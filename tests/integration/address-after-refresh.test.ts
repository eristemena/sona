// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from "vitest";

/** Sona as it starts in a tab, also after a refresh: the history stays, and everything else is new. */
let stop = () => {};
async function start() {
  stop();
  vi.resetModules();
  const add = vi.spyOn(window, "addEventListener");
  const sona = await import("../../apps/renderer/lib/address.js");
  const listener = add.mock.calls.findLast(([type]) => type === "popstate")![1] as EventListener;
  stop = () => window.removeEventListener("popstate", listener, true);
  return sona;
}
const settle = () => new Promise((resolve) => setTimeout(resolve, 30));
const path = () => window.location.pathname;

beforeEach(() => window.history.replaceState(null, "", "/"));

describe("after a refresh", () => {
  it("a round still knows that Today is one step back", async () => {
    (await start()).go("/review");
    const { leaveFor } = await start();
    const length = window.history.length;
    leaveFor("/");
    await settle();
    expect(path()).toBe("/");
    expect(window.history.length).toBe(length);
    window.history.forward();
    await settle();
    expect(path()).toBe("/review");
  });

  it("the step of the form is still known, so it can be closed", async () => {
    const before = await start();
    before.go("/review");
    before.openFormStep();
    const sona = await start();
    expect(window.history.state).toMatchObject({ sonaForm: true, sonaStep: 2 });
    sona.closeFormStep();
    sona.closeFormStep();
    await settle();
    expect(path()).toBe("/review");
    expect(window.history.state).toMatchObject({ sonaForm: false, sonaStep: 1, sonaBefore: "/" });
  });

  it("from the form, it still goes two steps back to Today", async () => {
    const before = await start();
    before.go("/review");
    before.openFormStep();
    (await start()).leaveFor("/");
    await vi.waitFor(() => expect(path()).toBe("/"));
    expect(window.history.state).toMatchObject({ sonaStep: 0 });
  });

  it("a history of the version before has no such marks, and Today takes the place of the round", async () => {
    window.history.pushState({ sonaStep: 1 }, "", "/review");
    const { leaveFor } = await start();
    leaveFor("/");
    await settle();
    expect(path()).toBe("/");
    expect(window.history.state).toMatchObject({ sonaStep: 1 });
  });
});

describe("the way back", () => {
  it("without a page before it, it is the Library", async () => {
    const sona = await start();
    expect(sona.wayBack()).toEqual({ address: "/library", name: "Library" });
    sona.go("/library/add");
    // Not a page to come back to, and nothing was before it.
    window.history.replaceState(null, "", "/lessons/1");
    expect((await start()).wayBack().name).toBe("Library");
  });

  it.each([
    ["/", "Today"],
    ["/library?show=songs", "Library"],
    ["/listen", "Listen and build"],
    ["/build", "Build from meaning"],
  ])("from %s it is %s, also after a refresh and behind other pages", async (from, name) => {
    window.history.replaceState(null, "", from);
    let sona = await start();
    for (const page of ["/library/add", "/library/add/text", "/lessons/1", "/lessons/1/edit"]) {
      sona.go(page);
      expect(sona.wayBack()).toEqual({ address: from, name });
      sona = await start();
      expect(sona.wayBack()).toEqual({ address: from, name });
    }
    sona.leavePage();
    await settle();
    expect(path() + window.location.search).toBe(from);
  });

  it("Edit lesson that was opened by its address: the lesson and then the Library take its place", async () => {
    window.history.replaceState(null, "", "/lessons/1/edit");
    const sona = await start();
    const length = window.history.length;
    sona.goBack("/lessons/1");
    expect(path()).toBe("/lessons/1");
    expect(sona.wayBack().name).toBe("Library");
    sona.leavePage();
    expect(path()).toBe("/library");
    expect(window.history.length).toBe(length);
  });

  it("a history of the version before knows only the page before", async () => {
    window.history.pushState({ sonaStep: 1, sonaBefore: "/", sonaForm: false }, "", "/lessons/1");
    expect((await start()).wayBack().name).toBe("Today");
    window.history.pushState({ sonaStep: 2, sonaBefore: "/review", sonaForm: false }, "", "/lessons/1");
    expect((await start()).wayBack().name).toBe("Library");
    window.history.pushState({ sonaStep: 3 }, "", "/lessons/1");
    expect((await start()).wayBack().name).toBe("Library");
  });

  it("notes that the version before copied to a new page are not used", async () => {
    const sona = await start();
    sona.go("/lessons/1");
    // It copies what it does not know, and writes its own three.
    window.history.pushState({ ...window.history.state, sonaStep: 2, sonaBefore: "/library" }, "", "/lessons/2");
    expect((await start()).wayBack()).toEqual({ address: "/library", name: "Library" });
  });

  it("the list of the Library is remembered, and not by another page", async () => {
    window.history.replaceState(null, "", "/library");
    let sona = await start();
    sona.rememberList({ search: "rain", sort: "title-asc", top: 400 });
    sona = await start();
    // The note can be from before the word search.
    expect(sona.rememberedList()).toEqual({ search: "rain", sort: "title-asc", top: 400, open: [], opened: null });
    expect(path() + window.location.search).toBe("/library");
    sona.go("/settings");
    expect(sona.rememberedList()).toBeNull();
    sona.rememberList({ search: "no", sort: "title-asc", top: 1 });
    sona.go("/library");
    expect(sona.rememberedList()).toBeNull();
    window.history.pushState({ ...window.history.state, sonaStep: 7, sonaList: { at: 6, search: "old", sort: "x", top: 1 } }, "", "/library");
    expect((await start()).rememberedList()).toBeNull();
  });
});
