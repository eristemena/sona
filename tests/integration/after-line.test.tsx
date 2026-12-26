// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { openLesson } from "../setup/lesson";
import { endClip } from "../setup/media";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const change = () => click(/^After each line/);
const after = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
const hide = () => vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");

/** The lesson plays its first sentence, with a pretend clock. */
async function play(options: Parameters<typeof openLesson>[0]) {
  const lesson = await openLesson(options);
  vi.useFakeTimers();
  await click("Play");
  lesson.media.play.mockClear();
  return lesson;
}

describe("the button for the end of a line", () => {
  it("goes through the three choices, saves each one, and says it for 2 seconds", async () => {
    const lesson = await openLesson();
    vi.useFakeTimers();
    for (const [value, label, text] of [
      [false, "Stop", "Stop after this line"],
      ["repeat", "Repeat", "Repeat this line"],
      [true, "Go on", "Go on to the next line"],
    ]) {
      await change();
      expect(screen.getByRole("button", { name: `After each line: ${label}. Change it` })).toBeEnabled();
      expect(lesson.saveReadingPreferences).toHaveBeenLastCalledWith({ keepPlaying: value });
      expect(screen.getByText(String(text))).toBeInTheDocument();
    }
    await after(1900);
    expect(screen.getByText("Go on to the next line")).toBeInTheDocument();
    await after(200);
    expect(screen.queryByText("Go on to the next line")).toBeNull();
    expect(lesson.asked()).toEqual([]);
    expect(lesson.saved()).toEqual([]);
  });

  it("shows the text above an open word note, so it covers no button", async () => {
    const lesson = await openLesson();
    await change();
    expect(screen.getByText("Stop after this line")).toHaveStyle({ marginBottom: "8px" });

    // A small screen: the note is a sheet on the bar.
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
    const real = window.getComputedStyle;
    vi.spyOn(window, "getComputedStyle").mockImplementation((element, pseudo) =>
      element.tagName === "ASIDE" ? ({ position: "absolute" } as CSSStyleDeclaration) : real(element, pseudo),
    );
    await lesson.press("첫");
    await change();
    expect(screen.getByText("Repeat this line")).toHaveStyle({ marginBottom: "308px" });
  });

  it("counts from the end of the line that plays, and asks for no clip on the way through", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await change();
    await after(500);
    await change();
    await after(5000);
    expect(lesson.asked()).toEqual(["s1"]);
    await endClip(lesson.audio);
    await after(5000);
    expect(lesson.current()).toBe("s1");
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
  });

  it("asks for the next clip when Go on stays", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await change();
    expect(lesson.asked()).toEqual(["s1"]);
    await after(1000);
    expect(lesson.asked()).toEqual(["s1", "s2"]);
  });
});

describe("Repeat", () => {
  it("plays the same line again after 1 second, makes no other clip, and saves no place each time", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    for (let time = 1; time <= 3; time++) {
      await endClip(lesson.audio);
      expect(lesson.yellow()).toBeNull();
      expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
      await after(900);
      expect(lesson.media.play).toHaveBeenCalledTimes(time - 1);
      expect(screen.queryByText("Loading...")).toBeNull();
      await after(100);
      expect(lesson.media.play).toHaveBeenCalledTimes(time);
    }
    expect(lesson.current()).toBe("s1");
    expect(lesson.asked()).toEqual(["s1"]);
    expect(lesson.saved()).toEqual([]);
  });

  it("stops with Pause, also in the silence, and Play starts the line again", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    lesson.audio.currentTime = 1;
    await endClip(lesson.audio);
    await click("Pause");
    await after(5000);
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(lesson.saved()).toEqual([["s1", "paused", 0]]);
    await click("Play");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    expect(lesson.audio.currentTime).toBe(0);
  });

  it("repeats the new line after Next, also in the silence", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await endClip(lesson.audio);
    await click("Next sentence");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2.mp3");
    await endClip(lesson.audio);
    await after(1000);
    expect(lesson.current()).toBe("s2");
    expect(lesson.media.play).toHaveBeenCalledTimes(2);
    expect(lesson.asked()).toEqual(["s1", "s2"]);
  });

  it("can change to Stop in the silence, without a step to the next line", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await endClip(lesson.audio);
    await after(800);
    await change();
    await after(800);
    await change();
    await after(1000);
    expect(lesson.current()).toBe("s1");
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
  });

  it("can change to Go on in the silence", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await endClip(lesson.audio);
    await change();
    await after(1000);
    expect(lesson.current()).toBe("s2");
    expect(lesson.audio).toHaveAttribute("src", "/audio/s2.mp3");
  });

  it("goes on at the last line until the learner stops it", async () => {
    const lesson = await play({ keepPlaying: "repeat", sentences: ["하나."] });
    await endClip(lesson.audio);
    await after(1000);
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("finished")).toBeNull();

    await change();
    await change();
    await endClip(lesson.audio);
    expect(screen.getAllByText("finished").length).toBeGreaterThan(0);
  });

  it("ends in a page that nobody sees, and Go on does not", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    hide();
    await endClip(lesson.audio);
    await after(5000);
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Play" })).toBeEnabled();
    expect(lesson.saved()).toEqual([["s1", "idle", 0]]);

    cleanup();
    vi.useRealTimers();
    const other = await openLesson();
    await other.press("Play");
    await endClip(other.audio);
    expect(other.current()).toBe("s2");
    expect(other.audio).toHaveAttribute("src", "/audio/s2.mp3");
  });

  it("ends when the page is hidden in the silence, and when the lesson closes", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await endClip(lesson.audio);
    hide();
    await after(1000);
    expect(lesson.media.play).not.toHaveBeenCalled();

    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    await click("Play");
    lesson.media.play.mockClear();
    await endClip(lesson.audio);
    lesson.unmount();
    await after(5000);
    expect(lesson.media.play).not.toHaveBeenCalled();
  });
});

describe("Previous", () => {
  it("starts the line again after more than 1 second, and a second click goes to the line before", async () => {
    const lesson = await openLesson({ progress: { activeBlockId: "s2" } });
    vi.useFakeTimers();
    await click("Play");
    lesson.audio.currentTime = 1.5;
    await after(100);
    await click("Previous sentence");
    expect(lesson.current()).toBe("s2");
    expect(lesson.audio.currentTime).toBe(0);
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();
    await click("Previous sentence");
    expect(lesson.current()).toBe("s1");
  });

  it("works on the first line as soon as it started, and does not start a voice that stands", async () => {
    const lesson = await openLesson();
    vi.useFakeTimers();
    const previous = screen.getByRole("button", { name: "Previous sentence" });
    expect(previous).toBeDisabled();
    await click("Play");
    expect(previous).toBeEnabled();
    lesson.audio.currentTime = 0.6;
    await click("Pause");
    lesson.media.play.mockClear();
    await click("Previous sentence");
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(lesson.saved().at(-1)).toEqual(["s1", "idle", 0]);
    expect(previous).toBeDisabled();
  });
});
