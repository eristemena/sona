// @vitest-environment jsdom

import { act, cleanup, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { away, endAway, MINUTE, openApp, wait } from "../setup/away.js";
import { roundToBuild, UMBRELLA } from "../setup/build-page.js";
import { KOREAN, openListen, roundOf } from "../setup/listen-page.js";
import { endPretendServer } from "../setup/pretend-server.js";

let mark: HTMLMetaElement;
beforeEach(() => {
  mark = Object.assign(document.createElement("meta"), { name: "sona-version", content: "old" });
  document.head.append(mark);
  sessionStorage.clear();
});
afterEach(() => {
  cleanup();
  mark.remove();
  endAway();
  vi.restoreAllMocks();
  endPretendServer();
});

const SHORT = 10_000;
const heading = (name: string) => screen.findByRole("heading", { name });

describe("a new version on the server", () => {
  it("loads Today again when Sona comes back, also after a short time, and only once", async () => {
    const { version } = await openApp("/");
    await heading("빵");
    version.current = "old";
    await away(SHORT);
    expect(version.loads).toBe(0);

    version.current = "new";
    await away(SHORT);
    expect(version.loads).toBe(1);
    // The page did not get the version of the server. It does not try for ever.
    await away(SHORT);
    expect(version.loads).toBe(1);

    version.current = "newer";
    await away(SHORT);
    expect(version.loads).toBe(2);
  });

  it("still gets fresh numbers when loading again did not help", async () => {
    const { asked, version } = await openApp("/");
    version.current = "new";
    await away(SHORT);
    await away(5 * MINUTE);
    expect(version.loads).toBe(1);
    expect(asked("shell/getHomeDashboard")).toHaveLength(2);
  });

  it("leaves a lesson open, and loads the next page again after the place is saved", async () => {
    let saved = () => {};
    const { answers, asked, container, user, version } = await openApp("/lessons/1");
    await waitFor(() => expect(container.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2"));
    version.current = "new";
    await away(20 * 60 * MINUTE);
    expect(version.loads).toBe(0);
    expect(container.querySelector("[aria-current]")).toHaveAttribute("data-block-id", "s2");

    answers["reading/saveReadingProgress"] = () => new Promise((resolve) => (saved = () => resolve(null)));
    await user.click(screen.getByRole("button", { name: "Next sentence" }));
    await user.click(screen.getByRole("button", { name: "Back to library" }));
    await wait(500);
    expect(asked("reading/saveReadingProgress").at(-1)!.input.activeBlockId).toBe("s3");
    expect(version.loads).toBe(0);

    saved();
    await wait(50);
    expect(version.loads).toBe(1);
  });

  it("does not load again for another filter of the Library", async () => {
    const { user, version } = await openApp("/library");
    await screen.findByRole("button", { name: "Open At the bakery" });
    version.current = "new";
    await away(SHORT);
    await user.click(screen.getByRole("button", { name: "Articles" }));
    await wait(50);
    expect(window.location.search).toBe("?show=articles");
    expect(version.loads).toBe(0);
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await wait(50);
    expect(version.loads).toBe(1);
  });

  it("never throws new text away", async () => {
    const { user, version } = await openApp("/lessons/1/edit");
    await user.type(await screen.findByRole("textbox", { name: "Title" }), " and more");
    version.current = "new";
    await away(20 * 60 * MINUTE);
    expect(version.loads).toBe(0);
    expect(screen.getByRole("textbox", { name: "Title" })).toHaveValue("At the bakery and more");
  });

  it("never stops a round, and waits for the page after it", async () => {
    const { user, version } = await openApp("/review", { cards: 2 });
    await heading("빵");
    await user.keyboard(" ");
    await user.keyboard("3");
    await heading("물");
    version.current = "new";
    await away(20 * 60 * MINUTE);
    expect(screen.getByText("card 2 of 2")).toBeVisible();
    await user.keyboard(" ");
    await user.keyboard("3");
    await screen.findByText("Two words done.");
    expect(version.loads).toBe(0);

    await user.click(screen.getByRole("button", { name: "Done for today" }));
    await wait(50);
    expect(version.loads).toBe(1);
  });

  it("never stops a round of lines, and waits for the page after it", async () => {
    const page = await openListen({ rounds: [roundOf(KOREAN.slice(0, 1))] });
    await page.hearFirst();
    page.version.current = "new";
    await away(20 * 60 * MINUTE);
    expect(page.tray()).toHaveLength(3);
    await page.showAndGoOn(/^Finish/);
    await screen.findByText("One line done.");
    expect(page.version.loads).toBe(0);
    await page.press("Back to Today");
    await wait(50);
    expect(page.version.loads).toBe(1);
  });

  it.each([
    ["/listen", () => screen.getByRole("button", { name: /^Play the line/ })],
    ["/build", () => screen.getByText(UMBRELLA.meaning)],
  ])("does not load a round on %s again that opened while the place in a lesson was saved", async (address, find) => {
    let saved = () => {};
    const page = await openListen({
      address: "/lessons/1",
      change: {
        "reading/saveReadingProgress": () => new Promise((resolve) => (saved = () => resolve(null))),
        "build/getRound": () => roundToBuild([UMBRELLA]),
      },
    });
    page.version.current = "new";
    await away(20 * 60 * MINUTE);
    await page.press("Next sentence");
    act(() => window.history.pushState(null, "", address));
    act(() => void window.dispatchEvent(new PopStateEvent("popstate", { state: null })));
    await wait(500);
    expect(find()).toBeVisible();
    saved();
    await wait(50);
    expect(page.version.loads).toBe(0);
    expect(find()).toBeVisible();
  });
});

describe("no version to compare", () => {
  it("never loads again when the server or the page does not say one", async () => {
    const { user, version } = await openApp("/");
    await away(SHORT);
    expect(version.loads).toBe(0);

    version.current = "new";
    mark.remove();
    await away(SHORT);
    await user.click(screen.getByRole("button", { name: "Settings" }));
    await wait(50);
    expect(version.loads).toBe(0);
  });

  it("never loads again when the browser cannot remember that it did", async () => {
    vi.spyOn(Object.getPrototypeOf(sessionStorage), "setItem").mockImplementation(() => {
      throw new DOMException("full", "QuotaExceededError");
    });
    const { version } = await openApp("/");
    version.current = "new";
    await away(SHORT);
    expect(version.loads).toBe(0);
  });
});
