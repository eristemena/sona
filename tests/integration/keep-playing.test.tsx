// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";
import { endClip } from "../setup/media";
import { says } from "../setup/text";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const FIVE = ["하나.", "둘.", "셋.", "넷.", "다섯."];

describe("audio is asked only when somebody wants to hear it", () => {
  it("asks and saves nothing when a lesson opens, and nothing when a word is clicked", async () => {
    const lesson = await openLesson({ progress: { activeBlockId: "s2", playbackState: "paused", currentTimeMs: 400 } });
    await lesson.press("첫");
    expect(await screen.findByText(says("meaning of 첫"))).toBeInTheDocument();
    expect(lesson.current()).toBe("s2");
    expect(lesson.yellow()).toBeNull();

    lesson.unmount();
    expect(lesson.asked()).toEqual([]);
    expect(lesson.saved()).toEqual([]);
  });

  it("asks only for the next sentence ahead, and only while it plays", async () => {
    const lesson = await openLesson({ sentences: FIVE });
    await lesson.press("Next sentence");
    expect(lesson.asked()).toEqual([]);

    await lesson.press("Play");
    expect(lesson.asked()).toEqual(["s2", "s3"]);
    await lesson.press("Pause");
    await lesson.press("Play");
    expect(lesson.asked()).toEqual(["s2", "s3"]);
  });

  it("does not ask ahead when it stops after each line", async () => {
    const lesson = await openLesson({ keepPlaying: false });
    await lesson.press("Play");
    await endClip(lesson.audio);
    expect(lesson.asked()).toEqual(["s1"]);
    expect(lesson.current()).toBe("s1");
    expect(lesson.yellow()).toBeNull();
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
  });

  it("makes at most the first and the last clip after many fast clicks on Next", async () => {
    const lesson = await openLesson({ sentences: FIVE, isSlow: true });
    await lesson.press("Play");
    for (let click = 0; click < 4; click++) {
      await lesson.press("Next sentence");
    }
    expect(lesson.current()).toBe("s5");
    expect(lesson.asked()).toEqual(["s1"]);

    await lesson.finishClip("s1");
    expect(lesson.asked()).toEqual(["s1", "s5"]);
    expect(lesson.media.play).not.toHaveBeenCalled();
    await lesson.finishClip("s5");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s5.mp3");
    expect(lesson.asked()).toEqual(["s1", "s5"]);
  });

  it("uses the clip that is already on its way", async () => {
    const lesson = await openLesson({ sentences: FIVE, isSlow: true });
    await lesson.press("Play");
    await lesson.finishClip("s1");
    expect(lesson.asked()).toEqual(["s1", "s2"]);

    await lesson.press("Next sentence");
    expect(lesson.asked()).toEqual(["s1", "s2"]);
    await lesson.finishClip("s2");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2.mp3");
    expect(lesson.asked()).toEqual(["s1", "s2", "s3"]);
  });
});

describe("one sentence after the other", () => {
  it("goes on by itself, saves each new sentence at its start, and finishes at the last one", async () => {
    const lesson = await openLesson();
    await lesson.press("Play");
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s2");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2.mp3");
    await endClip(lesson.audio);
    await endClip(lesson.audio);

    expect(lesson.current()).toBe("s3");
    expect(lesson.saved()).toEqual([["s2", "idle", 0], ["s3", "idle", 0], ["s3", "ended", 0]]);
    expect(screen.getAllByText("finished").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Next sentence" })).toBeDisabled();
    expect(lesson.yellow()).toBeNull();

    // Play starts again at sentence 1.
    await lesson.press("Play");
    expect(lesson.current()).toBe("s1");
    expect(screen.queryByText("finished")).toBeNull();
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("waits for a slow clip with nothing yellow, and says so after a moment", async () => {
    const lesson = await openLesson({ isSlow: true });
    await lesson.press("Play");
    await lesson.finishClip("s1");
    vi.useFakeTimers();
    await endClip(lesson.audio);

    expect(lesson.current()).toBe("s2");
    expect(lesson.yellow()).toBeNull();
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
    expect(screen.queryByText("Loading...")).toBeNull();
    act(() => vi.advanceTimersByTime(500));
    expect(screen.getAllByText("Loading...").length).toBeGreaterThan(0);
    expect(screen.queryByText("New audio can take up to 20 seconds.")).toBeNull();
    act(() => vi.advanceTimersByTime(4500));
    expect(screen.getByText("New audio can take up to 20 seconds.")).toBeInTheDocument();

    await lesson.finishClip("s2");
    expect(screen.queryByText("New audio can take up to 20 seconds.")).toBeNull();
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2.mp3");
  });

  it("does not start later when the learner pressed Pause while it waited", async () => {
    const lesson = await openLesson({ isSlow: true });
    await lesson.press("Play");
    await lesson.press("Pause");
    await lesson.finishClip("s1");
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(lesson.asked()).toEqual(["s1"]);

    // The clip is there now, so Play does not ask again.
    await lesson.press("Play");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    expect(lesson.asked()).toEqual(["s1", "s2"]);
  });

  it("stops at a failure, and says it only when that sentence should play", async () => {
    const lesson = await openLesson({ failures: { s2: Object.assign(new Error("The voice does not answer."), { status: 503 }) } });
    await lesson.press("Play");
    expect(lesson.asked()).toEqual(["s1", "s2"]);
    expect(screen.queryByRole("alert")).toBeNull();

    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s2");
    expect(lesson.asked()).toEqual(["s1", "s2", "s2"]);
    expect(await screen.findByRole("alert")).toHaveTextContent("Saved audio still plays.");
    expect(screen.getByRole("button", { name: "Play" })).toBeDisabled();
    expect(lesson.asked()).toEqual(["s1", "s2", "s2"]);

    // The other sentences still work.
    await lesson.press("Next sentence");
    expect(screen.queryByRole("alert")).toBeNull();
    await lesson.press("Play");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s3.mp3");
  });

  it("shows Play when the browser does not play without a new tap", async () => {
    const lesson = await openLesson();
    lesson.media.play.mockRejectedValueOnce(new DOMException("no", "NotAllowedError"));
    await lesson.press("Play");
    expect(await screen.findByRole("button", { name: "Play" })).toBeEnabled();
    expect(lesson.yellow()).toBeNull();
    await lesson.press("Play");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
  });

  it("saves the place when the headphones stop the voice", async () => {
    const lesson = await openLesson();
    await lesson.press("Play");
    lesson.audio.currentTime = 0.6;
    await act(async () => void lesson.audio.dispatchEvent(new Event("pause")));
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument();
    expect(lesson.saved()).toEqual([["s1", "paused", 600]]);
  });
});
