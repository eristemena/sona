// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";
import { endClip } from "../setup/media";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Lesson = Awaited<ReturnType<typeof openLesson>>;
const asked = (lesson: Lesson) => lesson.reading.ensureBlockAudio.mock.calls.map(([blockId, speed]) => `${blockId} ${speed}`);
const clip = (name: string, more = {}) => ({
  blockId: "s1", state: "ready", audioUrl: `/audio/${name}.mp3`, durationMs: 1000, modelId: "m", voice: "v", fromCache: true, timings: [], ...more,
});

describe("Slow and Normal in a lesson", () => {
  it("are one choice: a click starts the sentence again with its other clip, and saves it for all lessons", async () => {
    const lesson = await openLesson();
    lesson.reading.ensureBlockAudio.mockImplementation(async (blockId, speed) => clip(`${blockId}-${speed}`));
    expect(screen.getByRole("button", { name: "Slow" })).toHaveAttribute("aria-pressed", "true");
    await lesson.press("Play");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s1-slow.mp3");
    lesson.audio.currentTime = 0.6;

    await lesson.press("Normal");
    expect(lesson.saveReadingPreferences).toHaveBeenCalledWith({ speed: "normal" });
    expect(lesson.audio).toHaveAttribute("src", "/audio/s1-normal.mp3");
    expect(lesson.audio.currentTime).toBe(0);
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    expect(asked(lesson)).toEqual(["s1 slow", "s2 slow", "s1 normal", "s2 normal"]);

    // Back: both clips are here already.
    await lesson.press("Slow");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s1-slow.mp3");
    expect(asked(lesson)).toHaveLength(4);
    await endClip(lesson.audio);
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2-slow.mp3");
  });

  it("do not start a voice that does not play, and make nothing", async () => {
    const lesson = await openLesson();
    await lesson.press("Normal");
    expect(asked(lesson)).toEqual([]);
    expect(lesson.saved()).toEqual([]);

    await lesson.press("Play");
    lesson.audio.currentTime = 0.6;
    await lesson.press("Pause");
    lesson.media.play.mockClear();
    await lesson.press("Slow");
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(lesson.saved().at(-1)).toEqual(["s1", "idle", 0]);
  });

  it("play the newest choice when the clip of the first one is still on its way", async () => {
    const lesson = await openLesson({ isSlow: true });
    const waiting: Array<() => void> = [];
    lesson.reading.ensureBlockAudio.mockImplementation((blockId, speed) =>
      new Promise((resolve) => waiting.push(() => resolve(clip(`${blockId}-${speed}`)))),
    );
    await lesson.press("Play");
    await lesson.press("Normal");
    expect(asked(lesson)).toEqual(["s1 slow"]);
    await act(async () => waiting.shift()!());
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(asked(lesson)).toEqual(["s1 slow", "s1 normal"]);
    await act(async () => waiting.shift()!());
    expect(lesson.audio).toHaveAttribute("src", "/audio/s1-normal.mp3");
  });

  it("can be tried when the other one has no audio", async () => {
    const lesson = await openLesson();
    lesson.reading.ensureBlockAudio.mockImplementation(async (blockId, speed) =>
      speed === "slow" ? clip("no", { state: "unavailable", audioUrl: null, failureMessage: "No voice now." }) : clip(`${blockId}-${speed}`),
    );
    await lesson.press("Play");
    expect(await screen.findByRole("alert")).toHaveTextContent("No voice now.");
    await lesson.press("Normal");
    expect(screen.queryByRole("alert")).toBeNull();
    await lesson.press("Play");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s1-normal.mp3");
  });

  it("work also when the choice is not saved", async () => {
    const lesson = await openLesson();
    lesson.saveReadingPreferences.mockRejectedValue(new Error("stopped"));
    await lesson.press("Normal");
    expect(screen.getByRole("button", { name: "Normal" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("the player", () => {
  it("slows only a clip of the HD voice, and never the next one too", async () => {
    const lesson = await openLesson();
    lesson.reading.ensureBlockAudio.mockImplementation(async (blockId) => clip(blockId, blockId === "s1" ? { playbackRate: 0.75 } : {}));
    await lesson.press("Play");
    expect(lesson.audio.playbackRate).toBe(0.75);
    await endClip(lesson.audio);
    expect(lesson.audio.playbackRate).toBe(1);
  });

  it("does not use the speed that a lesson had before, and saves it as it was", async () => {
    const lesson = await openLesson({ progress: { playbackRate: 0.75 } });
    await lesson.press("Play");
    expect(lesson.audio.playbackRate).toBe(1);
    await lesson.press("Pause");
    expect(lesson.reading.saveReadingProgress).toHaveBeenLastCalledWith(expect.objectContaining({ playbackRate: 0.75 }));
  });

  it("starts the sentence at its beginning when the saved place is after the end of this clip", async () => {
    const lesson = await openLesson({ progress: { playbackState: "paused", currentTimeMs: 1300 } });
    await lesson.press("Play");
    expect(lesson.audio.currentTime).toBe(0);
  });

  it("marks a word when its sound starts, and plays also when it cannot look into the clip", async () => {
    const samples = Float32Array.from({ length: 44_100 }, (_, at) => (at > 13_230 ? Math.sin(at / 8) / 2 : 0));
    const decode = vi.fn(async () => ({ sampleRate: 44_100, getChannelData: () => samples }));
    vi.stubGlobal("OfflineAudioContext", vi.fn(function pretend() { return { decodeAudioData: decode }; }));
    const get = vi.fn(async () => new Response(new ArrayBuffer(8)));
    vi.stubGlobal("fetch", get);
    const timings = [{ tokenIndex: 0, surface: "첫", startMs: 50, endMs: 1000 }];

    const lesson = await openLesson({ keepPlaying: false });
    lesson.reading.ensureBlockAudio.mockImplementation(async (blockId) => clip(blockId, { timings }));
    await lesson.press("Play");
    lesson.audio.currentTime = 0.2;
    await act(async () => void await new Promise((done) => setTimeout(done, 60)));
    expect(lesson.yellow()).toBeNull();
    lesson.audio.currentTime = 0.4;
    await vi.waitFor(() => expect(lesson.yellow()).toBe("첫"));

    get.mockRejectedValue(new Error("offline"));
    await lesson.press("Next sentence");
    lesson.audio.currentTime = 0.2;
    await vi.waitFor(() => expect(lesson.yellow()).not.toBeNull());
  });
});
