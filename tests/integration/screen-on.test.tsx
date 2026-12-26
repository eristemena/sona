// @vitest-environment jsdom

import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { comeBack, endAway, goAway, MINUTE, wait } from "../setup/away.js";
import { openLesson } from "../setup/lesson.js";
import { endClip } from "../setup/media.js";

/** The part of the browser that keeps the screen on. A hidden page loses it, as on a phone. */
function pretendScreen({ refuses = false, isSlow = false } = {}) {
  const open = new Set<object>();
  const answers: Array<() => void> = [];
  const request = vi.fn(async (_type: string) => {
    if (refuses) {
      throw new DOMException("The battery is low.", "NotAllowedError");
    }
    if (isSlow) {
      await new Promise<void>((resolve) => answers.push(resolve));
    }
    const lock = { release: vi.fn(async () => void open.delete(lock)) };
    open.add(lock);
    return lock;
  });
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
  return {
    answer: () => act(async () => answers.splice(0).forEach((resolve) => resolve())),
    hide: async () => {
      await goAway();
      open.clear();
    },
    isOn: () => open.size > 0,
    request,
  };
}

afterEach(() => {
  cleanup();
  endAway();
  delete (navigator as { wakeLock?: unknown }).wakeLock;
  delete (window as { sona?: unknown }).sona;
});

/** Without the picture steps of the voice: 30 minutes have 100,000 of them. */
const pretendClock = () => vi.useFakeTimers({ shouldAdvanceTime: true, toFake: ["setTimeout", "clearTimeout", "Date"] });

const shown = (name: string) => expect(screen.getByRole("button", { name })).toBeVisible();

describe("the screen", () => {
  it("stays on from Play to the end of the last line, with one request", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson();
    expect(phone.request).not.toHaveBeenCalled();

    await lesson.press("Play");
    expect(phone.isOn()).toBe(true);
    await endClip(lesson.audio);
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s3");
    expect(phone.isOn()).toBe(true);
    expect(phone.request).toHaveBeenCalledOnce();
    expect(phone.request).toHaveBeenCalledWith("screen");

    await endClip(lesson.audio);
    expect(phone.isOn()).toBe(false);
  });

  it("stays on while the next line is loading", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson({ isSlow: true });
    await lesson.press("Play");
    expect(phone.isOn()).toBe(true);
    await lesson.finishClip("s1");
    await endClip(lesson.audio);
    expect(phone.isOn()).toBe(true);

    await lesson.failClip("s2", new Error("no voice"));
    expect(phone.isOn()).toBe(false);
  });

  it("goes off as normal after Pause, and when the voice stops after a line", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson({ keepPlaying: false });
    await lesson.press("Play");
    await lesson.press("Pause");
    expect(phone.isOn()).toBe(false);

    await lesson.press("Play");
    expect(phone.isOn()).toBe(true);
    await endClip(lesson.audio);
    expect(phone.isOn()).toBe(false);
  });

  it("goes off as normal when the lesson closes", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson();
    await lesson.press("Play");
    expect(phone.isOn()).toBe(true);
    lesson.unmount();
    await act(async () => undefined);
    expect(phone.isOn()).toBe(false);
  });

  it("goes off as normal when the phone says yes only after Pause", async () => {
    const phone = pretendScreen({ isSlow: true });
    const lesson = await openLesson();
    await lesson.press("Play");
    await lesson.press("Pause");
    await phone.answer();
    expect(phone.request).toHaveBeenCalledOnce();
    expect(phone.isOn()).toBe(false);
  });

  it("is asked again after the phone was locked, only while the voice plays", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson();
    await lesson.press("Play");
    pretendClock();

    await phone.hide();
    expect(phone.request).toHaveBeenCalledTimes(1);
    await comeBack();
    expect(phone.isOn()).toBe(true);

    // On a real phone the voice stops too.
    await phone.hide();
    act(() => void lesson.audio.dispatchEvent(new Event("pause")));
    await comeBack();
    expect(phone.isOn()).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await wait(0);
    expect(phone.isOn()).toBe(true);
  });
});

describe("Repeat", () => {
  it("lets the screen go off 10 minutes after the last touch, and the voice goes on", async () => {
    const phone = pretendScreen();
    const lesson = await openLesson({ keepPlaying: "repeat" });
    pretendClock();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await wait(0);

    await wait(9 * MINUTE);
    fireEvent.pointerDown(document.body);
    await wait(9 * MINUTE);
    expect(phone.isOn()).toBe(true);
    await wait(MINUTE);
    expect(phone.isOn()).toBe(false);
    shown("Pause");

    fireEvent.pointerDown(document.body);
    await wait(0);
    expect(phone.isOn()).toBe(true);
    await wait(10 * MINUTE);
    expect(phone.isOn()).toBe(false);
    fireEvent.keyDown(document.body, { key: "a" });
    await wait(0);
    expect(phone.isOn()).toBe(true);
    expect(lesson.current()).toBe("s1");
  });

  it("the other choices have no such limit", async () => {
    const phone = pretendScreen();
    await openLesson();
    pretendClock();
    fireEvent.click(screen.getByRole("button", { name: "Play" }));
    await wait(30 * MINUTE);
    expect(phone.isOn()).toBe(true);
  });
});

describe("a phone that cannot do it", () => {
  it.each([
    ["refuses", () => pretendScreen({ refuses: true })],
    ["does not know it", () => undefined],
  ])("%s: the voice plays, and there is no message", async (_name, prepare) => {
    prepare();
    const lesson = await openLesson();
    await lesson.press("Play");
    shown("Pause");
    await endClip(lesson.audio);
    expect(lesson.current()).toBe("s2");
    shown("Pause");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
