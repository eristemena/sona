// @vitest-environment jsdom

import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useKaraokeSync } from "../../apps/renderer/lib/use-karaoke-sync";
import { useReadingPlayback } from "../../apps/renderer/lib/use-reading-playback";

const words = ["네", "정말", "좋아요"];
/** The second word is shorter than the time between two reports of the browser. */
const times = [[0, 300], [300, 420], [420, 1000]] as const;
const timings = words.map((surface, tokenIndex) => ({ tokenIndex, surface, startMs: times[tokenIndex]![0], endMs: times[tokenIndex]![1] }));
const block = { id: "b", tokens: words.map((surface, index) => ({ index, surface })) } as never;
const asset = { blockId: "b", state: "ready", durationMs: 1000, timings } as never;

let frames: FrameRequestCallback[] = [];
let shown: Array<number | null> = [];
const onTimeChange = vi.fn();

function Player({ rate, time }: { rate: number; time: number }) {
  const { audioRef } = useReadingPlayback({
    audioUrl: "/audio/x.mp3", initialTimeMs: 0, playbackRate: rate, fallbackDurationMs: 1000, onTimeChange, onPlaybackStateChange: vi.fn(),
  });
  shown.push(useKaraokeSync(block, asset, time).highlightedTokenIndex);
  return <audio ref={audioRef} />;
}

beforeEach(() => {
  frames = [];
  shown = [];
  onTimeChange.mockReset();
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.stubGlobal("cancelAnimationFrame", () => { frames = []; });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("the highlight while a clip plays", () => {
  it.each([0.75, 1, 1.5])("is on every word in turn, also on a short one (speed %s)", (rate) => {
    const { container, rerender } = render(<Player rate={rate} time={0} />);
    const audio = container.querySelector("audio")!;
    onTimeChange.mockImplementation((time: number) => rerender(<Player rate={rate} time={time} />));
    let seconds = 0;
    Object.defineProperty(audio, "currentTime", { get: () => seconds, set: () => undefined });
    act(() => void audio.dispatchEvent(new Event("playing")));

    // 60 pictures a second, and never a report of the browser itself.
    for (; seconds < 1; seconds += rate / 60) {
      act(() => frames.splice(0).forEach((frame) => frame(0)));
    }
    expect(audio.playbackRate).toBe(rate);
    expect(shown.filter((index, at) => index !== shown[at - 1])).toEqual([0, 1, 2]);
    expect(onTimeChange.mock.calls.length).toBeLessThanOrEqual(20);
  });

  it("does no work when the clip does not play", () => {
    const { container, unmount } = render(<Player rate={1} time={0} />);
    const audio = container.querySelector("audio")!;
    expect(frames).toHaveLength(0);
    audio.dispatchEvent(new Event("playing"));
    expect(frames).toHaveLength(1);
    audio.dispatchEvent(new Event("pause"));
    expect(frames).toHaveLength(0);
    audio.dispatchEvent(new Event("playing"));
    unmount();
    expect(frames).toHaveLength(0);
  });
});
