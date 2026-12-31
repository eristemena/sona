// @vitest-environment jsdom

import { screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";

import { endAway, openApp } from "../setup/away.js";
import { closePages } from "../setup/real-pages.js";
import { reviewAnswers, reviewCard } from "../setup/review-cards.js";

afterEach(() => {
  endAway();
  closePages();
});

const OLD_MENU = ["dashboard", "library", "review", "settings"].map((id, index) => ({ id, label: id, order: index + 1 }));

/** After a deploy went back, an open page can be newer than its server. */
const oldServer = {
  "shell/getBootstrapState": () => ({ themePreference: "system", navigation: OLD_MENU, defaultDestination: "dashboard" }),
  "shell/getHomeDashboard": () => ({
    ...(reviewAnswers([reviewCard("c0", "빵", "bread")]).answers["shell/getHomeDashboard"]!({}) as object),
    hasLinesToBuild: true,
    hasMeaningsToBuild: true,
    recentVocabulary: [{ reviewCardId: "c0", surface: "빵", meaning: "bread", language: "en", createdAt: 1, sourceContentItemId: "l" }],
  }),
};

it("a new page works with a server from before", async () => {
  await openApp("/", { change: oldServer });
  expect(await screen.findByRole("heading", { name: "빵" })).toBeVisible();
  const menu = within(screen.getByRole("navigation", { name: "Main menu" }));
  expect(menu.getAllByRole("button").map(({ textContent }) => textContent)).toEqual(["Today", "Library", "Settings"]);
  expect(screen.getAllByRole("button", { name: "Start" })).toHaveLength(2);
  expect(screen.queryByText(/^(bunyi|arti|sound|meaning)$/)).toBeNull();
  expect(screen.queryByText("Words you saved last")).toBeNull();
});

it("a new page works with a server that knows only the round of Build from meaning", async () => {
  await openApp("/", {
    change: {
      "shell/getHomeDashboard": () => ({ ...(oldServer["shell/getHomeDashboard"]() as object), waitingRound: { line: 3, lineCount: 5 } }),
    },
  });
  expect(await screen.findByRole("button", { name: "Continue", description: "Build from meaning line 3 of 5" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Start", description: "Listen and build" })).toBeVisible();
});

it("the address /review still works, also without a card", async () => {
  await openApp("/review", { cards: 0 });
  expect(await screen.findByRole("heading", { name: "No words to review now." })).toBeVisible();
  expect(document.title).toBe("Cards - Sona");
  expect(screen.getByRole("heading", { name: "At the bakery" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Today" })).toHaveAttribute("aria-current", "page");
});
