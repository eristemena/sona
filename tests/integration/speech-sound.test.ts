import { describe, expect, it } from "vitest";

import { chooseClip, measureSound, readWav, toSamples } from "../../packages/services/src/content/speech-sound.js";
import { pretendWav } from "../setup/speech-sound.js";

const CLEAN = pretendWav({ ms: 900 });
const ROUGH = pretendWav({ ms: 500, noise: 0.3 });
const ROUGHER = pretendWav({ ms: 1400, noise: 0.6 });
/** What comes out, as a sound that can be measured again. */
const prepared = (wav: Uint8Array) => {
  const samples = readWav(wav)!;
  return Float64Array.from(toSamples(samples, measureSound(samples)!), (sample) => sample / 32_768);
};
const loudest = (samples: Float64Array) => samples.reduce((most, sample) => Math.max(most, Math.abs(sample)), 0);

describe("the sound of a clip", () => {
  it("gets a lower number when it is rougher", () => {
    const [clean, rough, rougher] = [CLEAN, ROUGH, ROUGHER].map((wav) => measureSound(readWav(wav)!)!.clear);
    expect(clean).toBeGreaterThan(0.95);
    expect(rough).toBeLessThan(clean!);
    expect(rougher).toBeLessThan(rough!);
  });

  it("is the cleanest one, in any order, as an MP3", async () => {
    const alone = (await chooseClip([CLEAN]))!;
    for (const wavs of [[CLEAN, ROUGH, ROUGHER], [ROUGH, CLEAN, ROUGHER], [ROUGHER, ROUGH, CLEAN]]) {
      expect(await chooseClip(wavs)).toEqual({ ...alone, tries: 3, index: wavs.indexOf(CLEAN) });
    }
    // The start of each part of an MP3 with 24,000 samples and 96 kbit a second.
    expect([...alone.audioData.subarray(0, 3)].map((byte) => byte.toString(16))).toEqual(["ff", "f3", "a4"]);
    // 0.25 s of silence, 0.9 s of sound and 0.5 s of silence, and a little of the MP3 itself.
    expect(alone.durationMs).toBeGreaterThanOrEqual(1650);
    expect(alone.durationMs).toBeLessThan(1850);
  });

  it.each([0.01, 0.1, 0.5])("is as loud as the sentences, from a volume of %d", (volume) => {
    expect(measureSound(prepared(pretendWav({ volume })))!.loudness).toBeCloseTo(-20, 0);
  });

  it("stays a little quieter when the loudest moment would be cut", () => {
    const samples = readWav(pretendWav({ volume: 0.02 }))!;
    samples[5_000] = 0.6;
    const measured = measureSound(samples)!;
    const loud = Float64Array.from(toSamples(samples, measured), (sample) => sample / 32_768);
    expect(loudest(loud)).toBeCloseTo(0.9, 2);
  });

  it.each([[20, 250], [250, 250], [400, 400]])("starts after 0.25 s: %d ms of silence before gives %d ms", (leadMs, after) => {
    const { leadMs: found } = measureSound(prepared(pretendWav({ leadMs })))!;
    expect(Math.abs(found - after)).toBeLessThanOrEqual(10);
  });

  it.each([[50, 200], [250, 0], [400, 0]])("says how much later the words are: with %d ms of silence before, %d ms", async (leadMs, later) => {
    const clip = (await chooseClip([pretendWav({ leadMs })]))!;
    // An MP3 itself starts a little later too.
    expect(Math.abs(clip.laterMs - later - 46)).toBeLessThanOrEqual(10);
  });

  it("is never a broken file or silence", async () => {
    const silence = pretendWav({ volume: 0 });
    for (const bad of [new Uint8Array(), new TextEncoder().encode("not a sound"), CLEAN.slice(0, 44), silence]) {
      expect(await chooseClip([bad])).toBeNull();
      expect(await chooseClip([bad, CLEAN])).toEqual({ ...(await chooseClip([CLEAN])), index: 1 });
    }
    expect(await chooseClip([])).toBeNull();
  });
});
