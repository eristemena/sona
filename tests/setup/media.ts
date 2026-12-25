import { act, screen, waitFor } from "@testing-library/react";
import { expect, vi } from "vitest";

/** jsdom plays no sound. This starts each clip at once, as a browser does when it has the clip already. */
export function pretendMedia() {
  const { prototype } = window.HTMLMediaElement;
  return {
    load: vi.spyOn(prototype, "load").mockImplementation(() => undefined),
    pause: vi.spyOn(prototype, "pause").mockImplementation(function pause(this: HTMLMediaElement) {
      this.dispatchEvent(new Event("pause"));
    }),
    play: vi.spyOn(prototype, "play").mockImplementation(async function play(this: HTMLMediaElement) {
      this.dispatchEvent(new Event("playing"));
    }),
  };
}

/** The button is there before the lesson is, but it is off then. */
export async function findPlay(): Promise<HTMLElement> {
  await waitFor(() => expect(screen.getByRole("button", { name: "Play" })).toBeEnabled());
  return screen.getByRole("button", { name: "Play" });
}

/** The clip ran to its end. */
export async function endClip(audio: HTMLAudioElement) {
  Object.defineProperty(audio, "ended", { configurable: true, value: true });
  await act(async () => {
    audio.dispatchEvent(new Event("pause"));
    audio.dispatchEvent(new Event("ended"));
  });
  Object.defineProperty(audio, "ended", { configurable: true, value: false });
}
