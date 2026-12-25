// @vitest-environment jsdom

import { act, cleanup, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReadingAudioControls } from "../../apps/renderer/components/reading/reading-audio-controls";
import { howToChangeKey, ThemeSettings } from "../../apps/renderer/components/settings/theme-settings";
import { useReadingSession } from "../../apps/renderer/lib/use-reading-session";
import { useReviewSentenceAudio } from "../../apps/renderer/lib/use-review-sentence-audio";
import { useWordLookup } from "../../apps/renderer/lib/use-word-lookup";
import { createWebSonaApi } from "../../apps/renderer/lib/web-api";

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
    dailyGoal: 20,
    koreanLevel: "topik-i-core",
    maxLlmCallsPerSession: 12,
    annotationCacheDays: 14,
  },
  "reading/getReadingSession": {
    contentItemId: "lesson",
    itemTitle: "Lesson",
    provenanceLabel: "",
    provenanceDetail: "",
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
});

describe("the limit is explained", () => {
  it("for a word and its grammar", async () => {
    const { result } = renderHook(() => useWordLookup());
    const target = { anchorElement: document.body, blockId: "block", token: "안녕", tokenIndex: 0, sentenceContext: "안녕" };

    await act(() => result.current.openLookup(target));
    expect(result.current.result?.sentenceTranslation).toBe(LIMIT);
    await act(() => result.current.requestGrammarExplanation());
    expect(result.current.result?.grammarExplanation).toBe(LIMIT);
  });

  it("for a clip in reading", async () => {
    const { result } = renderHook(() => useReadingSession("lesson"));
    await waitFor(() => expect(result.current.audioAsset?.failureMessage).toBe(LIMIT));

    render(
      <ReadingAudioControls
        currentTimeMs={0} disabled durationMs={0} isUnavailable playbackRate={1} playbackState="idle"
        onPause={vi.fn()} onPlay={vi.fn()} onRateChange={vi.fn()} onReplay={vi.fn()} onSeek={vi.fn()}
        unavailableReason={result.current.audioAsset?.failureMessage}
      />,
    );
    expect(screen.getByText(LIMIT)).toBeInTheDocument();
  });

  it("for a clip in review", async () => {
    const card = { front: { id: "card" }, back: { sentenceContext: "안녕" } } as Parameters<typeof useReviewSentenceAudio>[0];
    const { result } = renderHook(() => useReviewSentenceAudio(card, true));
    await waitFor(() => expect(result.current.failureMessage).toBe(LIMIT));
  });

  it("for the voice preview in Settings", async () => {
    render(<ThemeSettings />);
    await userEvent.setup().click(await screen.findByRole("button", { name: "Preview" }));
    expect(await screen.findByText(LIMIT)).toBeInTheDocument();
    expect(screen.getByText(/npm run web:setup/)).toBeInTheDocument();
    expect(howToChangeKey("sona.example.com")).toContain("npm run server:claude-key");
    expect(howToChangeKey("sona.example.com")).not.toContain("web:setup");
  });
});
