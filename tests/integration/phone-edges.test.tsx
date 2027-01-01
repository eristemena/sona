// @vitest-environment jsdom

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { openAddress } from "../setup/address.js";
import { libraryLesson, libraryServer, pretendWindow } from "../setup/library.js";
import { endPretendServer } from "../setup/pretend-server.js";
import { reviewAnswers, reviewCard } from "../setup/review-cards.js";

const RENDERER = path.resolve(import.meta.dirname, "../../apps/renderer");
const read = (file: string) => readFileSync(path.join(RENDERER, file), "utf8");
const CSS = read("app/globals.css");

/** What stands between the braces after this text. */
function block(css: string, start: string) {
  const from = css.indexOf("{", css.indexOf(start));
  let depth = 0;
  for (let at = from; at < css.length; at += 1) {
    depth += css[at] === "{" ? 1 : css[at] === "}" ? -1 : 0;
    if (depth === 0) {
      return css.slice(from + 1, at);
    }
  }
  return "";
}

const OWN_WINDOW = "@media (display-mode: standalone)";

describe("the page and the edges of a phone", () => {
  it("uses the full screen", () => {
    expect(read("app/layout.tsx")).toMatch(/viewport: Viewport = \{[^}]*viewportFit: 'cover'/);
  });

  it("adds room at the bottom only in its own window, so a browser tab stays the same", () => {
    expect(CSS).toContain(OWN_WINDOW);
    expect(block(CSS, OWN_WINDOW)).toContain("--edge-bottom: env(safe-area-inset-bottom");
    expect(block(CSS, ":root {")).toMatch(/--edge-bottom: 0px;/);
    expect(CSS.match(/safe-area-inset-bottom/g)).toHaveLength(1);
    // Safari does the sides itself, until the page uses the full screen.
    expect(CSS).toContain("env(safe-area-inset-left");
    expect(CSS).toContain("env(safe-area-inset-right");
  });

  it("gives the top strip the paper colour only in its own window", () => {
    expect(block(CSS, OWN_WINDOW)).toMatch(/:has\(\[data-top='paper'\]\)[^{]*\{\s*background: var\(--paper\)/);
    expect(CSS.match(/data-top/g)!.length).toBe(block(CSS, OWN_WINDOW).match(/data-top/g)!.length);
  });

  it.each([
    ["the menu", "components/shell/main-menu.tsx"],
    ["the pages that scroll, and the cards", "components/shell/app-shell.tsx"],
    ["the audio bar", "components/reading/audio-bar.tsx"],
    ["Save changes", "components/reading/content-edit-view.tsx"],
    ["the end of Review", "components/review/review-end.tsx"],
    ["Add a lesson", "components/library/add-lesson-page.tsx"],
    ["a question", "components/ui/dialog.tsx"],
  ])("keeps the buttons away from the bottom strip: %s", (_name, file) => {
    expect(read(file)).toContain("--edge-bottom");
  });

  // 64 px and the strip of 34 px make 98 px. Without a strip a bar has its old height.
  it("puts a row of 64 px on the strip, and never makes a bar lower than in a browser", () => {
    expect(CSS).toContain("--bar-row: max(64px, 78px - var(--edge-bottom));");
    expect(CSS).toMatch(/@media \(width >= 641px\) \{\s*:root \{\s*--bar-row: max\(64px, 88px - var\(--edge-bottom\)\);/);
    expect(read("components/shell/main-menu.tsx")).toContain("h-(--bar-row)");
    expect(read("components/reading/audio-bar.tsx")).toContain("h-(--bar-row)");
    expect(read("components/review/review-end.tsx")).toContain("var(--bar-row)");
  });

  // Chrome on Android can forget to change `dvh`. Then the menu stood 56 px under the end of the screen.
  it("takes the height of its own window from the window, and only the shell knows the height", () => {
    expect(block(CSS, ":root {")).toContain("--window-height: 100dvh;");
    const notApple = block(block(CSS, OWN_WINDOW), "@supports not (-webkit-touch-callout: none)");
    expect(notApple).toContain("--window-height: 100%;");
    expect(notApple).toMatch(/html,\s*body \{\s*height: 100%;/);

    expect(read("components/shell/app-shell.tsx")).toContain("h-(--window-height)");
    for (const file of ["reading/reading-view", "reading/content-edit-view", "library/lesson-frame"]) {
      expect(read(`components/${file}.tsx`), file).not.toContain("h-dvh");
    }
  });

  it.each([
    ["the buttons of a card", "components/shell/app-shell.tsx", "pb-[max(12px,var(--edge-bottom))]"],
    ["Save changes", "components/reading/content-edit-view.tsx", "pb-[max(16px,var(--edge-bottom))]"],
  ])("lets the strip take the place of the room under a button: %s", (_name, file, room) => {
    expect(read(file)).toContain(room);
  });

  it("has no colour for the strip in the build, because the choice in Settings is not known there", () => {
    expect(read("app/layout.tsx")).not.toMatch(/themeColor|theme-color|status-bar/);
  });
});

describe("the colour of the top strip", () => {
  afterEach(() => {
    cleanup();
    endPretendServer();
  });

  const top = () => document.querySelector("[data-top]")?.getAttribute("data-top") ?? null;

  it.each([
    ["/", "Today", "desk"],
    ["/library", "Library", "paper-on-phone"],
    ["/settings", "Settings", "paper-on-phone"],
    // The line with "Library" stands on the desk, and the sheet starts below it.
    ["/library/add", "Add a lesson", "desk"],
    ["/lessons/1", "a lesson", "paper"],
    ["/lessons/1/edit", "Edit lesson", "paper"],
    ["/review", "a card", "desk"],
    ["/nothing", "a page that does not exist", "desk"],
  ])("%s, %s: %s", async (address, _name, expected) => {
    libraryServer([libraryLesson("lesson:1", "At the bakery")], {
      ...reviewAnswers([reviewCard("c1", "빵", "bread")]).answers,
      "shell/getBootstrapState": () => ({}),
    });
    pretendWindow({ isPhone: false });
    openAddress(address);
    render(<ThemeProvider><AppShell /></ThemeProvider>);
    await waitFor(() => expect(document.querySelectorAll("main a, main button").length).toBeGreaterThan(0));
    expect(top()).toBe(expected);
  });
});

// iOS 26 looks at the background of the page. An older iPhone wants to be told.
describe("the colour for an iPhone before iOS 26", () => {
  const html = document.documentElement;
  const colour = () => document.querySelector('meta[name="theme-color"]')?.getAttribute("content") ?? null;

  function openIn({ isOwnWindow }: { isOwnWindow: boolean }) {
    libraryServer([libraryLesson("lesson:1", "At the bakery")], { "shell/getBootstrapState": () => ({}) });
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: isOwnWindow && query === "(display-mode: standalone)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    html.style.background = "rgb(1, 2, 3)";
    openAddress("/library");
    render(<ThemeProvider><AppShell /></ThemeProvider>);
    return screen.findByText("At the bakery");
  }

  afterEach(() => {
    cleanup();
    endPretendServer();
    html.removeAttribute("style");
    delete html.dataset.theme;
    document.querySelector('meta[name="theme-color"]')?.remove();
  });

  it("is the background of the page, also on the next page and after another choice in Settings", async () => {
    await openIn({ isOwnWindow: true });
    expect(colour()).toBe("rgb(1, 2, 3)");

    html.style.background = "rgb(4, 5, 6)";
    fireEvent.click(screen.getByRole("link", { name: "Settings" }));
    await waitFor(() => expect(colour()).toBe("rgb(4, 5, 6)"));

    html.style.background = "rgb(7, 8, 9)";
    html.dataset.theme = "dark";
    await waitFor(() => expect(colour()).toBe("rgb(7, 8, 9)"));
    expect(document.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });

  it("is not there in a browser tab, so the tab stays the same", async () => {
    await openIn({ isOwnWindow: false });
    expect(colour()).toBeNull();
  });
});

const out = path.join(RENDERER, "out/index.html");

// Needs `npm run build` first.
describe.skipIf(!existsSync(out))("the built page", () => {
  it("has one viewport line, with the full screen", () => {
    const lines = readFileSync(out, "utf8").match(/<meta name="viewport"[^>]*>/g);
    expect(lines).toHaveLength(1);
    expect(lines![0]).toContain('content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"');
  });
});
