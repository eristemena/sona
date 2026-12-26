// @vitest-environment jsdom

import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

type Lesson = Awaited<ReturnType<typeof openLesson>>;
/** What was started, in order. */
const played = (lesson: Lesson) => lesson.media.play.mock.contexts.map((audio) => (audio as HTMLAudioElement).getAttribute("src"));

/** The clip of a word that comes when the test says so. */
function slowWord(lesson: Lesson) {
  let finish!: (clip: unknown) => void;
  lesson.reading.ensureWordAudio.mockImplementationOnce(() => new Promise((resolve) => (finish = resolve)));
  return (audioUrl = "/audio/late.mp3") => act(async () => finish({ state: "ready", audioUrl }));
}

describe("Listen in the word note", () => {
  it("plays only the word, and asks for it only once", async () => {
    const lesson = await openLesson({ speed: "normal" });
    await lesson.press("문장");
    expect(lesson.reading.ensureWordAudio).not.toHaveBeenCalled();
    await lesson.press("Listen to 문장");
    await lesson.press("Listen to 문장");
    expect(lesson.reading.ensureWordAudio.mock.calls).toEqual([[{ blockId: "s1", tokenIndex: 1 }]]);
    expect(played(lesson)).toEqual(["/audio/s1-word-1.mp3", "/audio/s1-word-1.mp3"]);
    expect(lesson.asked()).toEqual([]);
    expect(lesson.saved()).toEqual([]);
    expect(lesson.yellow()).toBeNull();
  });

  it("pauses the line at its place, and Play goes on there", async () => {
    const lesson = await openLesson();
    await lesson.press("Play");
    lesson.audio.currentTime = 0.6;
    await lesson.press("좋아요");
    expect(screen.getByRole("button", { name: "Pause" })).toBeInTheDocument();
    await lesson.press("Listen to 좋아요");
    expect(lesson.saved()).toEqual([["s1", "paused", 600]]);
    expect(played(lesson)).toEqual(["/audio/s1.mp3", "/audio/s1-word-2.mp3"]);

    lesson.media.pause.mockClear();
    await lesson.press("Play");
    // The word stops, and not the line.
    expect(lesson.media.pause.mock.contexts).not.toContain(lesson.audio);
    expect(lesson.media.pause).toHaveBeenCalled();
    expect(lesson.audio.currentTime).toBe(0.6);
    expect(played(lesson).at(-1)).toBe("/audio/s1.mp3");
  });

  it("does not play a word that comes after Play, another word, or a closed note", async () => {
    const lesson = await openLesson();
    for (const leave of ["Play", "문장", "Close word note"]) {
      await lesson.press("첫");
      const finish = slowWord(lesson);
      await lesson.press("Listen to 첫");
      await lesson.press(leave);
      await finish();
      expect(played(lesson)).not.toContain("/audio/late.mp3");
    }
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("says so when it takes a moment, and one more click asks nothing new", async () => {
    const lesson = await openLesson();
    await lesson.press("첫");
    const finish = slowWord(lesson);
    await lesson.press("Listen to 첫");
    await lesson.press("Listen to 첫");
    expect(await screen.findByText("Loading...")).toBeInTheDocument();
    await finish();
    expect(screen.queryByText("Loading...")).toBeNull();
    expect(lesson.reading.ensureWordAudio).toHaveBeenCalledTimes(1);
    expect(played(lesson)).toEqual(["/audio/late.mp3"]);
  });

  it("gives the reason when there is no audio, for this word only, and can try again", async () => {
    const lesson = await openLesson();
    await lesson.press("첫");
    lesson.reading.ensureWordAudio.mockResolvedValueOnce({ state: "unavailable", audioUrl: null, failureMessage: "The voice does not answer." });
    await lesson.press("Listen to 첫");
    expect(screen.getByRole("alert")).toHaveTextContent("The voice does not answer.");
    lesson.media.play.mockRejectedValueOnce(new DOMException("no", "NotSupportedError"));
    await lesson.press("Listen to 첫");
    expect(screen.getByRole("alert")).toHaveTextContent("Audio is unavailable right now.");
    await lesson.press("Listen to 첫");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(lesson.reading.ensureWordAudio).toHaveBeenCalledTimes(3);

    lesson.reading.ensureWordAudio.mockRejectedValueOnce(new Error("strange"));
    await lesson.press("문장");
    await lesson.press("Listen to 문장");
    expect(screen.getByRole("alert")).toHaveTextContent("Audio is unavailable right now.");
    await lesson.press("좋아요");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
