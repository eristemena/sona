import { describe, expect, it } from "vitest";

import { findSounds, waitForSound } from "../../apps/renderer/lib/sound-starts.js";

const RATE = 44_100;

/** A clip with a tone in these parts, and nearly nothing in between. */
function clip(lengthMs: number, tones: Array<[number, number]>) {
  return Float32Array.from({ length: Math.round((lengthMs * RATE) / 1000) }, (_, at) => {
    const ms = (at * 1000) / RATE;
    return Math.sin(at / 8) * (tones.some(([from, to]) => ms >= from && ms < to) ? 0.5 : 0.001);
  });
}
const words = (...times: Array<[number, number]>) =>
  times.map(([startMs, endMs], tokenIndex) => ({ tokenIndex, surface: `w${tokenIndex}`, startMs, endMs }));
/** Two steps of 5 ms. */
const expectNear = (parts: ReturnType<typeof findSounds>, times: Array<[number, number]>) => {
  expect(parts).toHaveLength(times.length);
  parts.forEach(({ startMs, endMs }, index) => {
    expect(Math.abs(startMs - times[index]![0])).toBeLessThanOrEqual(10);
    expect(Math.abs(endMs - times[index]![1])).toBeLessThanOrEqual(10);
  });
};

describe("the parts of a clip with sound", () => {
  it("are found, a short stop is speech, and a click is not", () => {
    expectNear(findSounds(clip(2000, [[200, 700], [780, 1000], [1300, 1303], [1500, 1900]]), RATE), [[200, 1000], [1500, 1900]]);
  });

  it("are at the right time also at the end of a long clip", () => {
    expectNear(findSounds(clip(20_000, [[0, 9000], [19_000, 19_500]]), RATE), [[0, 9000], [19_000, 19_500]]);
  });

  it("are none in silence and in an empty clip", () => {
    expect(findSounds(new Float32Array(RATE), RATE)).toEqual([]);
    expect(findSounds(new Float32Array(0), RATE)).toEqual([]);
  });
});

describe("the start of a word", () => {
  const starts = (timings: ReturnType<typeof words>) => timings.map(({ startMs }) => startMs);

  it("waits for its sound at the start and after a pause, and the word before stays", () => {
    const result = waitForSound(words([50, 600], [600, 1200], [1500, 2200]), [
      { startMs: 260, endMs: 1190 },
      { startMs: 1700, endMs: 2100 },
    ]);
    expect(starts(result)).toEqual([260, 600, 1700]);
    expect(result.map(({ endMs }) => endMs)).toEqual([600, 1700, 2200]);
  });

  it("does not move for a stop inside the word", () => {
    // The silence begins 260 ms after the start of the second word.
    expect(starts(waitForSound(words([0, 500], [500, 1300]), [{ startMs: 0, endMs: 760 }, { startMs: 940, endMs: 1300 }]))).toEqual([0, 500]);
  });

  it("stays when the word was marked at its sound, or a little after it", () => {
    expect(starts(waitForSound(words([0, 500], [840, 1300]), [{ startMs: 0, endMs: 500 }, { startMs: 800, endMs: 1300 }]))).toEqual([0, 840]);
  });

  it("changes nothing without words or without sound", () => {
    expect(waitForSound([], [{ startMs: 0, endMs: 500 }])).toEqual([]);
    expect(starts(waitForSound(words([0, 500], [500, 900]), []))).toEqual([0, 500]);
  });
});

describe("a long pause in the time of one word", () => {
  const word = (surface: string, startMs: number, endMs: number, tokenIndex = 0) => ({ surface, startMs, endMs, tokenIndex });
  const starts = (timings: ReturnType<typeof word>[], sounds: Array<[number, number]>) =>
    waitForSound(timings, sounds.map(([startMs, endMs]) => ({ startMs, endMs }))).map(({ startMs }) => startMs);

  // As the service gave it: the second word has the end of the first one and the pause after the comma.
  it("belongs to the word before", () => {
    const timings = [word("you", 616, 776), word("너만", 776, 2442, 1), word("기다리고", 2442, 3082, 2)];
    expect(starts(timings, [[35, 1180], [1945, 3885]])).toEqual([616, 1945, 2442]);
    expect(starts([word("you", 895, 1081), word("너만", 1082, 2122, 1)], [[300, 1315], [1610, 3445]])).toEqual([895, 1610]);
  });

  it("is no pause when it is short, as before a hard sound", () => {
    expect(starts([word("바빠요", 300, 1500)], [[300, 700], [920, 1500]])).toEqual([300]);
  });

  it("moves nothing when the next word begins a moment later", () => {
    expect(starts([word("왔어요", 2800, 4750), word("그래서", 4750, 5400, 1)], [[2800, 3700], [4665, 5400]])).toEqual([2800, 4750]);
  });
});
