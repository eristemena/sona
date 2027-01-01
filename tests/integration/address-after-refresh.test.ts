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
