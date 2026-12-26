// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";

/** The second word is shorter than the time between two reports of the browser. */
const times = [[0, 300], [300, 420], [420, 1000]] as const;
const words = ["네", "정말", "좋아요"];
let frames: FrameRequestCallback[] = [];

beforeEach(() => {
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => { frames = []; });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** `playbackRate`: a clip of the HD voice, which the player slows down itself. */
const open = async (playbackRate?: number) => {
  const lesson = await openLesson({ sentences: ["네 정말 좋아요"] });
  lesson.reading.ensureBlockAudio.mockResolvedValue({
    blockId: "s1", state: "ready", audioUrl: "/audio/s1.mp3", durationMs: 1000, modelId: "m", voice: "v", fromCache: true, ...(playbackRate ? { playbackRate } : {}),
    timings: words.map((surface, tokenIndex) => ({ tokenIndex, surface, startMs: times[tokenIndex]![0], endMs: times[tokenIndex]![1] })),
  });
  return lesson;
};

describe("the highlight while a clip plays", () => {
  it.each([0.75, undefined])("is on every word in turn, also on a short one (clip with %s)", async (playbackRate) => {
    const rate = playbackRate ?? 1;
    const lesson = await open(playbackRate);
    let seconds = 0;
    Object.defineProperty(lesson.audio, "currentTime", { get: () => seconds, set: () => undefined });
    await lesson.press("Play");
    expect(lesson.audio.playbackRate).toBe(rate);

    // 60 pictures a second, and never a report of the browser itself.
    const shown: Array<string | null> = [];
    for (; seconds < 1; seconds += rate / 60) {
      act(() => frames.splice(0).forEach((frame) => frame(0)));
      shown.push(lesson.yellow());
    }
    expect(shown.filter((word, at) => word !== shown[at - 1])).toEqual(words);
  });

  it("does no work when the clip does not play", async () => {
    const lesson = await open();
    expect(frames).toHaveLength(0);
    await lesson.press("Play");
    expect(frames).toHaveLength(1);
    await lesson.press("Pause");
    expect(frames).toHaveLength(0);
    await lesson.press("Play");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    lesson.unmount();
    expect(frames).toHaveLength(0);
  });
});
