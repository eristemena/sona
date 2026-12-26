// @vitest-environment jsdom

import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReadingView } from "../../apps/renderer/components/reading/reading-view";
import { howToChangeKey, ThemeSettings } from "../../apps/renderer/components/settings/theme-settings";
import { useReviewSentenceAudio } from "../../apps/renderer/lib/use-review-sentence-audio";
import { useWordLookup } from "../../apps/renderer/lib/use-word-lookup";
import { useWordSound } from "../../apps/renderer/lib/use-word-sound";
import { createWebSonaApi } from "../../apps/renderer/lib/web-api";
import { findPlay, pretendMedia } from "../setup/media";

vi.mock("../../apps/renderer/lib/use-theme-preference", () => ({
  useThemePreference: () => ({ themePreference: "system", setThemePreference: vi.fn() }),
}));

const LIMIT = "You reached the limit for new AI and audio requests. Try again in 12 minutes.";
const key = { configured: true, lastValidatedAt: null, lastValidationState: "idle" };
const saved: Record<string, unknown> = {
  "settings/getStudyPreferences": {
    voiceKeyStatus: key,
    textKeyStatus: key,
    voiceName: "Hyunsu",
    roundSize: 20,
    koreanLevel: "topik-i-core",
    annotationCacheDays: 14,
    squares: true,
    keepPlaying: true,
  },
  "reading/getReadingSession": {
    contentItemId: "lesson",
    itemTitle: "Lesson",
    provenanceLabel: "",
    provenanceDetail: "",
    squares: true,
    keepPlaying: true,
    blocks: [{ id: "block", contentItemId: "lesson", korean: "안녕", sentenceOrdinal: 1, tokens: [] }],
    progress: { activeBlockId: "block", playbackState: "idle", playbackRate: 1, currentTimeMs: 0, highlightedTokenIndex: null },
  },
  "reading/saveReadingProgress": null,
};

/** The server is at its limit: saved things work, all that costs money answers 429. */
beforeEach(() => {
  vi.stubGlobal("fetch", async (url: string) => {
    const method = url.replace("/api/", "");
    return method in saved
      ? Response.json({ result: saved[method] })
      : Response.json({ error: { message: LIMIT } }, { status: 429 });
  });
  window.sona = createWebSonaApi();
});
afterEach(() => {
  cleanup();
  delete (window as Partial<Window>).sona;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the limit is explained", () => {
  it("for a word and its grammar", async () => {
    const { result } = renderHook(() => useWordLookup());
    const target = { anchorElement: document.body, blockId: "block", token: "안녕", tokenIndex: 0, sentenceContext: "안녕" };

    await act(() => result.current.openLookup(target));
    expect(result.current.lookupFailure).toBe(LIMIT);
    await act(() => result.current.requestGrammarExplanation());
    expect(result.current.grammarFailure).toBe(LIMIT);
  });

  it("for the word alone", async () => {
    pretendMedia();
    const { result } = renderHook(() => useWordSound({ blockId: "block", tokenIndex: 0 }));
    await act(() => result.current.play());
    expect(result.current.failureMessage).toBe(LIMIT);
  });

  it("for a clip in reading", async () => {
    pretendMedia();
    const user = userEvent.setup();
    render(<ReadingView contentItemId="lesson" onBack={vi.fn()} />);
    await user.click(await findPlay());
    expect(await screen.findByText(LIMIT)).toBeInTheDocument();
    expect(screen.getByText("Saved audio still plays.")).toBeInTheDocument();
    // Another try does not help now.
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Close this message" }));
    expect(screen.queryByText(LIMIT)).toBeNull();
  });

  it("for a clip in review", async () => {
    const card = { front: { id: "card" }, back: { sentenceContext: "안녕" } } as Parameters<typeof useReviewSentenceAudio>[0];
    const { result } = renderHook(() => useReviewSentenceAudio(card, true));
    await waitFor(() => expect(result.current.failureMessage).toBe(LIMIT));
  });

  it("for the voice preview in Settings", async () => {
    render(<ThemeSettings />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Listen" }));
    expect(await screen.findByText(LIMIT)).toBeInTheDocument();
    expect(howToChangeKey("localhost", "claude", false)).toContain("npm run web:setup");
    expect(howToChangeKey("sona.example.com", "claude", true)).toContain("npm run server:claude-key");
    expect(howToChangeKey("sona.example.com", "claude", true)).not.toContain("web:setup");
  });
});
