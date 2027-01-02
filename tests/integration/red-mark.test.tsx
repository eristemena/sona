// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ReviewScreen } from "../../apps/renderer/components/review/review-screen.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { endPretendServer, pretendServer } from "../setup/pretend-server.js";
import type { WordType } from "../../packages/domain/src/content/word-type.js";
import { reviewAnswers, reviewCalls, reviewCard } from "../setup/review-cards.js";

afterEach(() => {
  cleanup();
  endPretendServer();
});

function pretend(surface: string, canonicalForm: string, sentenceContext: string, wordType: WordType | null = null) {
  const card = reviewCard("c1", surface, "meaning");
  const { answers } = reviewAnswers([{ ...card, front: { ...card.front, canonicalForm }, back: { ...card.back, sentenceContext, wordType } }]);
  pretendServer({ ...answers, "content/listLibraryItems": () => [], "settings/getThemePreference": () => "system" });
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
}

/** The line on Today, with the marked letters in [ ]. */
async function readToday() {
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await screen.findByRole("heading", { level: 2, name: "Cards" });
  const line = document.querySelector('p[lang="ko"]')!;
  const text = Array.from(line.childNodes, (node) => (node instanceof Element ? `[${node.textContent}]` : node.textContent)).join("");
  cleanup();
  return text;
}

/** Both sides of the card in the round, with the squares of each circle in [ ]. */
async function readRound() {
  const read = () =>
    Array.from(document.querySelector("[data-sentence] [aria-hidden]")!.children, (part) =>
      part.querySelector(".draw-circle") ? `[${part.textContent}]` : part.textContent,
    ).join("");
  render(<ReviewScreen {...reviewCalls()} />);
  const button = await screen.findByRole("button", { name: /^Show the meaning/ });
  const front = read();
  await userEvent.click(button);
  await screen.findByText("meaning");
  return { front, back: read() };
}

it.each([
  ["물", "물", "선물로 물 주세요", "선물로 [물] 주세요"],
  ["우산을", "우산", "새우산보다 우산이 좋아요", "새우산보다 [우산]이 좋아요"],
  ["비가 와요", "비가 와요", "오늘 비가 와요.", "오늘 [비가 와요]."],
  ["물", "물", "선물 주세요", "선물 주세요"],
  ["먹어요", "먹다", "빵을 먹었어요", "빵을 먹었어요"],
])("the card %s (%s) has the same mark on Today and on both sides in the round: %s", async (word, basicForm, sentence, expected) => {
  pretend(word, basicForm, sentence);
  expect(await readToday()).toBe(expected);
  expect(await readRound()).toEqual({ front: expected, back: expected });
});

it("a word that goes over two rows has a circle in each", async () => {
  pretend("비가 와요", "비가 와요", "어제는 산에 갔는데 오늘은 다시 비가 와요");
  const expected = "어제는 산에 갔는데 오늘은 다시 [비가][와요]";
  expect(await readRound()).toEqual({ front: expected, back: expected });
});

it.each<[string, WordType["kind"], string, string, string]>([
  ["우산을", "noun", "우산", "우산꽂이 옆에 우산이 있어요", "우산꽂이 옆에 [우산]이 있어요"],
  ["우산을", "noun", "우산", "우산이 좋아서 우산을 사요", "우산이 좋아서 [우산을] 사요"],
  ["우산을", "noun", "우산", "우산꽂이를 사요", "우산꽂이를 사요"],
  ["물을", "noun", "물", "물이 좋아요", "물이 좋아요"],
  ["먹었어요", "verb", "먹다", "빵을 먹어요", "빵을 먹어요"],
])("after an edit, the card %s (%s %s) has the same mark everywhere: %s", async (word, kind, basicForm, sentence, expected) => {
  pretend(word, word, sentence, { kind, basicForm, meaning: null });
  expect(await readToday()).toBe(expected);
  expect(await readRound()).toEqual({ front: expected, back: expected });
});
