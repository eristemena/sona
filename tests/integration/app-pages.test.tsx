// @vitest-environment jsdom

import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { AppShell } from "../../apps/renderer/components/shell/app-shell.js";
import { ThemeProvider } from "../../apps/renderer/lib/theme-provider.js";
import { createWebSonaApi, SERVER_UNREACHABLE_MESSAGE } from "../../apps/renderer/lib/web-api.js";

// The real pages with the real web client. Only the server is made up.
const LESSON = {
  id: "lesson-1",
  title: "At the bakery",
  sourceType: "article",
  difficulty: 1,
  difficultyBadge: "초급",
  provenanceLabel: "Article paste",
  provenanceDetail: "Pasted text",
  createdAt: 1,
  blockCount: 1,
};
const BLOCK = {
  id: "block-1",
  contentItemId: LESSON.id,
  korean: "빵 주세요",
  romanization: null,
  audioOffset: null,
  sentenceOrdinal: 1,
  tokens: [
    { index: 0, surface: "빵" },
    { index: 1, surface: "주세요" },
  ],
};
const KEY = { configured: true, lastValidatedAt: null, lastValidationState: "idle" };

const ANSWERS: Record<string, unknown> = {
  "shell/getHomeDashboard": {
    generatedAt: 1,
    dueCount: 0,
    roundSize: 5,
    firstCard: null,
    recentVocabulary: [],
    lesson: {
      contentItemId: LESSON.id,
      title: LESSON.title,
      sentence: BLOCK.korean,
      sentenceNumber: 1,
      sentenceCount: 1,
    },
    studyDays: { today: "2026-12-25", thisMonth: [], last: null, total: 0 },
  },
  "content/listLibraryItems": [LESSON],
  "content/getContentBlocks": [{ ...BLOCK, annotations: {}, difficulty: 1, sourceType: "article", createdAt: 1 }],
  "reading/getReadingSession": {
    contentItemId: LESSON.id,
    itemTitle: LESSON.title,
    provenanceLabel: LESSON.provenanceLabel,
    provenanceDetail: LESSON.provenanceDetail,
    blocks: [BLOCK],
    progress: {
      activeBlockId: BLOCK.id,
      playbackState: "idle",
      playbackRate: 1,
      currentTimeMs: 0,
      highlightedTokenIndex: null,
    },
  },
  "reading/ensureBlockAudio": {
    blockId: BLOCK.id,
    state: "unavailable",
    audioUrl: null,
    durationMs: null,
    timings: [],
    fromCache: false,
    failureMessage: "Sona has no key for the voice service yet.",
  },
  "review/getQueue": { dueCount: 0, roundSize: 5, cards: [] },
  "review/getKnownWordOnboardingStatus": { shouldShow: false },
  "settings/getThemePreference": "system",
  "settings/getStudyPreferences": {
    voiceKeyStatus: KEY,
    textKeyStatus: KEY,
    voiceName: "Hyunsu",
    roundSize: 5,
    koreanLevel: "topik-i-core",
    annotationCacheDays: 14,
  },
};

let isServerRunning = true;
let asked: string[] = [];

beforeEach(() => {
  isServerRunning = true;
  asked = [];
  vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
  vi.stubGlobal("fetch", async (url: string) => {
    if (!isServerRunning) {
      throw new TypeError("Failed to fetch");
    }
    const method = url.replace("/api/", "");
    asked.push(method);
    return Response.json({ result: ANSWERS[method] ?? null });
  });
  window.sona = createWebSonaApi();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  delete (window as Partial<Window>).sona;
});

async function openPage(name: string) {
  const user = userEvent.setup();
  render(
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>,
  );
  await screen.findByRole("heading", { name: isServerRunning ? /Here is your lesson/ : "Today" });
  if (name !== "Today") {
    await user.click(within(screen.getByRole("navigation")).getByRole("button", { name: new RegExp(name) }));
  }
  return user;
}

async function openLesson() {
  const user = await openPage("Library");
  await user.click(await screen.findByRole("button", { name: "Open At the bakery" }));
  const lesson = await screen.findByLabelText("The chosen lesson");
  await user.click(within(lesson).getByRole("button", { name: "Open" }));
  await screen.findByRole("button", { name: "주세요" });
  return user;
}

describe("the server has stopped", () => {
  it.each([
    ["Today", "No words to review now. Here is your lesson.", /No words|Welcome/],
    ["Library", "1 lesson", /No lessons yet|0 lessons/],
    ["Review", "No words to review now.", /0 cards|No words/],
    ["Settings", "First cards on Today", /The key is not set/],
  ])("%s gives the reason in the page, and 'Try again' works", async (name, content, untrue) => {
    isServerRunning = false;
    const user = await openPage(name);

    const reason = await screen.findByText(SERVER_UNREACHABLE_MESSAGE);
    expect(screen.getByRole("main")).toContainElement(reason);
    expect(screen.queryAllByText(untrue)).toEqual([]);

    isServerRunning = true;
    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect((await screen.findAllByText(content)).length).toBeGreaterThan(0);
    expect(screen.queryByText(SERVER_UNREACHABLE_MESSAGE)).not.toBeInTheDocument();
  });

  it("Reading gives the reason, and 'Try again' opens the lesson", async () => {
    const user = await openPage("Library");
    await user.click(await screen.findByRole("button", { name: "Open At the bakery" }));
    const lesson = await screen.findByLabelText("The chosen lesson");
    await within(lesson).findByText(BLOCK.korean);

    isServerRunning = false;
    await user.click(within(lesson).getByRole("button", { name: "Open" }));
    expect(await screen.findByText(SERVER_UNREACHABLE_MESSAGE)).toBeInTheDocument();

    isServerRunning = true;
    await user.click(screen.getAllByRole("button", { name: "Try again" })[0]!);
    await waitFor(() => expect(screen.queryByText(SERVER_UNREACHABLE_MESSAGE)).not.toBeInTheDocument());
    expect(screen.getByRole("button", { name: "주세요" })).toBeInTheDocument();
  });
});

describe("the names in the browser tab", () => {
  it.each(["Today", "Library", "Review", "Settings"])("%s", async (name) => {
    await openPage(name);
    await waitFor(() => expect(document.title).toBe(`${name} - Sona`));
  });

  it("a lesson has its own name, no menu and a way back", async () => {
    const user = await openLesson();
    expect(document.title).toBe("At the bakery - Sona");
    expect(screen.queryByRole("navigation", { name: "Main menu" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Edit/ }));
    expect(await screen.findByRole("button", { name: /Save changes/ })).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Main menu" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Stop editing/ }));
    await user.click(await screen.findByRole("button", { name: /library/i }));
    expect(await screen.findByRole("navigation", { name: "Main menu" })).toBeInTheDocument();
    expect(document.title).toBe("Library - Sona");
  });
});

describe("Log out", () => {
  it("stands in Settings and ends the login", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined); // jsdom cannot open the login page.
    const user = await openPage("Settings");
    await user.click(await screen.findByRole("button", { name: "Log out" }));
    await waitFor(() => expect(asked).toContain("logout"));
  });

  it("is not there in the desktop app, which has no login", async () => {
    delete (window.sona as { account?: unknown }).account;
    await openPage("Settings");
    await screen.findByText("First cards on Today");
    expect(screen.queryByRole("button", { name: "Log out" })).not.toBeInTheDocument();
  });
});
