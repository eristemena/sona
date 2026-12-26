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

const SAVED = ["It is good.", "The second one.", "The third one."];
const STOPS = "The voice stops after this line.";
const WAITS = "The voice waits here. Play goes on to the next line.";
const note = () => screen.queryByRole("complementary", { name: "English of this line" });
const click = (name: string | RegExp) => act(async () => void fireEvent.click(screen.getByRole("button", { name })));
const english = () => click("English of this line");
const after = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

/** The lesson plays its first sentence, with a pretend clock. */
async function play(options: Parameters<typeof openLesson>[0] = {}) {
  const lesson = await openLesson({ english: SAVED, ...options });
  vi.useFakeTimers();
  await click("Play");
  lesson.media.play.mockClear();
  return lesson;
}

/** The voice waits after the first line. */
async function wait(options: Parameters<typeof openLesson>[0] = {}) {
  const lesson = await play(options);
  await english();
  await endClip(lesson.audio);
  return lesson;
}

const fullSquares = (container: HTMLElement) =>
  [...container.querySelectorAll<HTMLElement>("[data-square] span span")].map(({ style }) => style.width);

describe("with Go on", () => {
  it("the voice ends the line, waits, and Play goes to the next line", async () => {
    const lesson = await play();
    await english();
    expect(note()).toHaveTextContent(STOPS);
    expect(lesson.media.pause).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Pause" })).toBeEnabled();

    await endClip(lesson.audio);
    await after(5000);
    expect(lesson.current()).toBe("s1");
    expect(note()).toHaveTextContent(WAITS);
    expect(lesson.yellow()).toBeNull();
    expect(fullSquares(lesson.container)).toEqual(["100%"]);
    expect(lesson.saved().at(-1)).toEqual(["s1", "idle", 0]);
    // The next line is ready, so Play has no extra wait.
    expect(lesson.asked()).toEqual(["s1", "s2"]);

    await click("Play");
    expect(lesson.current()).toBe("s2");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    expect(note()).toBeNull();
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s3");
  });

  it("waits also while Claude writes, and with a reason in the note", async () => {
    const lesson = await play({ english: [] });
    let stop!: (error: Error) => void;
    lesson.reading.ensureLineEnglish.mockImplementation(() => new Promise((_resolve, reject) => void (stop = reject)));
    await english();
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s1");
    await act(async () => stop(new Error("x")));
    expect(screen.getByRole("alert")).toBeVisible();
    await click("Play");
    expect(lesson.current()).toBe("s2");
  });

  it("does not wait when the note is closed or a word is tapped before the end", async () => {
    const lesson = await play();
    await english();
    await english();
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s2");
    await english();
    await click("셋째");
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s3");
  });

  it("does not wait at a line without Korean", async () => {
    const lesson = await play({ sentences: ["Oh, what a day!", "비가 와요."], english: [] });
    await english();
    expect(note()).not.toHaveTextContent(STOPS);
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s2");
  });

  it("stays quiet when the note is closed while the voice waits", async () => {
    const lesson = await wait();
    await english();
    await after(5000);
    expect(lesson.current()).toBe("s1");
    expect(lesson.media.play).not.toHaveBeenCalled();
    await english();
    expect(note()).toHaveTextContent(WAITS);
    await english();
    await click("Play");
    expect(lesson.current()).toBe("s2");
  });

  it("Previous says this line again, and a second press goes to the line before", async () => {
    const lesson = await play();
    await click("Next sentence");
    await english();
    await endClip(lesson.audio);
    lesson.media.play.mockClear();
    await click("Previous sentence");
    expect(lesson.current()).toBe("s2");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    expect(note()).toHaveTextContent(STOPS);
    await click("Previous sentence");
    expect(lesson.current()).toBe("s1");
  });

  it("Previous works on the first line too", async () => {
    const lesson = await wait();
    await click("Previous sentence");
    expect(lesson.current()).toBe("s1");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);
    // The note is still open, so the voice waits again.
    await endClip(lesson.audio);
    expect(note()).toHaveTextContent(WAITS);
  });

  it("another speed starts nothing, and Next only goes there", async () => {
    const lesson = await wait();
    await click("Normal");
    await after(1000);
    expect(lesson.media.play).not.toHaveBeenCalled();
    expect(note()).toHaveTextContent(WAITS);
    await click("Next sentence");
    expect(lesson.current()).toBe("s2");
    expect(lesson.media.play).not.toHaveBeenCalled();
  });

  it("says this line again after a change to Stop, and goes on after a change back", async () => {
    const lesson = await wait();
    const change = () => click(/^After each line/);
    await change();
    expect(note()).toHaveTextContent("It is good.");
    expect(note()).not.toHaveTextContent("The voice");
    await click("Play");
    expect(lesson.current()).toBe("s1");
    expect(lesson.media.play).toHaveBeenCalledTimes(1);

    cleanup();
    vi.useRealTimers();
    const other = await wait();
    for (let time = 0; time < 3; time += 1) {
      await change();
    }
    expect(note()).toHaveTextContent(WAITS);
    await click("Play");
    expect(other.current()).toBe("s2");
  });

  it("shows only the English while the voice is paused or did not start", async () => {
    await openLesson({ english: SAVED });
    await english();
    expect(note()).toHaveTextContent("It is good.");
    expect(note()).not.toHaveTextContent("The voice");
    await click("Play");
    expect(note()).toHaveTextContent(STOPS);
    await click("Pause");
    expect(note()).not.toHaveTextContent("The voice");
  });

  it("ends the last line as always", async () => {
    const lesson = await play({ sentences: ["하나.", "둘."] });
    await click("Next sentence");
    await english();
    expect(note()).not.toHaveTextContent("The voice");
    await endClip(lesson.audio);
    expect(screen.getAllByText("finished").length).toBeGreaterThan(0);
    expect(note()).toHaveTextContent("The second one.");
    await click("Play");
    expect(lesson.current()).toBe("s1");
    expect(note()).toBeNull();
  });
});

describe("with Stop and Repeat", () => {
  it("Stop is as before, with the English alone", async () => {
    const lesson = await play({ keepPlaying: false });
    await english();
    expect(note()).not.toHaveTextContent("The voice");
    await endClip(lesson.audio);
    expect(note()).toHaveTextContent("It is good.");
    await click("Play");
    expect(lesson.current()).toBe("s1");
  });

  it("Repeat plays the line again and the English stays", async () => {
    const lesson = await play({ keepPlaying: "repeat" });
    await english();
    for (let time = 1; time <= 2; time += 1) {
      await endClip(lesson.audio);
      await after(1000);
      expect(lesson.media.play).toHaveBeenCalledTimes(time);
    }
    expect(note()).toHaveTextContent("It is good.");
    expect(note()).not.toHaveTextContent("The voice");
  });
});
