import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { locateSpokenWords, timeWords } from "../../packages/domain/src/content/speech-words.js";
import type { SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";
import { pretendWav } from "../setup/speech-sound.js";
import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const KOREAN = "오늘은 날씨가 좋아요.";
const MIXED = "우리 coffee 마시러 가요.";
const HD = "ko-KR-Hyunsu:DragonHDLatestNeural";
const BEST = { slow: `${HD} rate-25% best of 3`, normal: `${HD} best of 3` };
const FEWER = `${HD} rate-25% best of fewer`;
const KOREAN_VOICE = "ko-KR-HyunsuNeural rate-25%";
const BOTH_VOICES = "ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural rate-25%";
const FAILED: SpeechAnswer = { failure: "unreachable" };

const speak = vi.fn(pretendSpeak);
const countPaidCall = vi.fn();
let server: Awaited<ReturnType<typeof createTestServer>>;

beforeEach(async () => {
  speak.mockReset().mockImplementation(pretendSpeak);
  countPaidCall.mockReset();
  server = await createTestServer(undefined, undefined, {
    services: { getVoiceKey: () => "test", speech: { speak, fetch: async () => new Response("", { status: 400 }) }, countPaidCall },
  });
});
afterEach(() => server.close());

const post = async (name: string, body: unknown) => (await server.post(name, body)).json().result;
const lesson = async (text = KOREAN) =>
  (await post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).blocks[0].id as string;
const read = (blockId: string, speed = "slow") => post("reading/ensureBlockAudio", { blockId, speed });
const build = (blockId: string, korean: string) => post("listen/ensureClip", { blockId, korean, speed: "slow" });
async function review(blockId: string, sentenceContext: string) {
  const { reviewCardId } = await post("reading/addToDeck", { blockId, token: "우리", canonicalForm: "우리", sentenceContext });
  return post("review/ensureSentenceAudio", { reviewCardId });
}

/** A clip as a version before left it. */
function saveClip(text: string, voice: string) {
  const file = `${createHash("sha256").update(text + voice).digest("hex")}.mp3`;
  writeFileSync(path.join(server.audioDirectory, file), "sound from before");
  server.database
    .prepare("INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at) VALUES (?, 'azure', ?, ?, '[]', 900, 1)")
    .run(createHash("sha256").update(text).digest("hex"), voice, file);
}
function saveFirstClip(blockId: string, text: string) {
  writeFileSync(path.join(server.audioDirectory, "first.mp3"), "sound from before");
  server.database
    .prepare(
      `INSERT INTO block_audio_assets (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
       VALUES ('first', ?, 'openai', 'm', 'first voice', ?, 'first.mp3', 'verbose_json', 'ready', 1)`,
    )
    .run(blockId, createHash("sha256").update(`v1:learner-slow:${text}`).digest("hex"));
}
const oldRows = () => server.database.prepare("SELECT * FROM speech_clips WHERE created_at = 1").all();
/** As if there were so many requests just now. */
function use(requests: number) {
  const add = server.database.prepare("INSERT INTO speech_requests (requested_at) VALUES (?)");
  for (let request = 0; request < requests; request += 1) add.run(Date.now());
}

describe("the clip of a new line", () => {
  it.each([KOREAN, MIXED, "I will wait for you."])("is the cleanest of three, in one voice, everywhere the same: %s", async (text) => {
    const blockId = await lesson(text);
    const rough = { clip: { audioData: pretendWav({ ms: 400, noise: 0.4 }), events: [] } };
    speak.mockResolvedValueOnce(rough).mockImplementationOnce(pretendSpeak).mockResolvedValueOnce(rough);
    const clip = await read(blockId);
    expect(clip).toMatchObject({ state: "ready", voice: BEST.slow, fromCache: false });
    // The times belong to the clip that was chosen.
    expect(clip.timings).toHaveLength(text.split(" ").length);
    for (const same of [await read(blockId), await review(blockId, text), await build(blockId, text)]) {
      expect(same).toMatchObject({ audioUrl: clip.audioUrl, voice: BEST.slow, fromCache: true });
    }
    expect(speak.mock.calls.map(([spoken, speed]) => [spoken, speed])).toEqual(Array(3).fill([text, "slow"]));
    expect(countPaidCall).toHaveBeenCalledTimes(1);
  });

  it("has another one at the normal speed", async () => {
    const blockId = await lesson();
    expect((await read(blockId, "normal")).voice).toBe(BEST.normal);
    expect((await read(blockId)).voice).toBe(BEST.slow);
  });

  it("has word times that move with the silence that Sona adds", async () => {
    const { timings } = await read(await lesson());
    // 50 ms are in the clip already. 200 are added, and an MP3 itself starts 46 ms later.
    const starts = timings.map(({ startMs }: { startMs: number }) => startMs);
    [0, 700, 1400].forEach((word, index) => expect(Math.abs(starts[index] - word - 50 - 246)).toBeLessThanOrEqual(10));
  });

  it.each([[3, 3], [4, 2], [5, 1], [19, 1]])("leaves room for the next lines: after %d requests it takes %d", async (before, tries) => {
    const blockId = await lesson();
    use(before);
    expect((await read(blockId)).voice).toBe(tries === 3 ? BEST.slow : FEWER);
    expect(speak).toHaveBeenCalledTimes(tries);
  });

  it("leaves room for 16 new lines in one minute", async () => {
    for (let line = 0; line < 16; line += 1) {
      expect(await read(await lesson(`이것은 ${line + 1}번 문장이에요.`))).toMatchObject({ state: "ready" });
    }
    expect(speak).toHaveBeenCalledTimes(20);
  });

  it("is chosen from fewer when there is no room, plays at once after that, and is not made again", async () => {
    const blockId = await lesson();
    use(5);
    const fewer = await read(blockId);
    expect(fewer).toMatchObject({ state: "ready", voice: FEWER });
    expect(speak).toHaveBeenCalledTimes(1);
    server.database.prepare("DELETE FROM speech_requests").run();
    for (const same of [await read(blockId), await review(blockId, KOREAN), await build(blockId, KOREAN)]) {
      expect(same).toMatchObject({ audioUrl: fewer.audioUrl, fromCache: true });
    }
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("does not wait long for a clip that is late", async () => {
    const blockId = await lesson();
    speak.mockImplementationOnce(pretendSpeak).mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();
    expect((await read(blockId)).voice).toBe(FEWER);
    expect(Date.now() - started).toBeLessThan(2_500);
  });

  it("is made in one group of requests for two devices", async () => {
    const blockId = await lesson();
    const [one, two] = await Promise.all([read(blockId), read(blockId)]);
    expect(two.audioUrl).toBe(one.audioUrl);
    expect(speak).toHaveBeenCalledTimes(3);
  });

  it("gives the reason when none comes, and can be tried again at once", async () => {
    speak.mockResolvedValueOnce(FAILED).mockResolvedValueOnce({ failure: "used-up" }).mockResolvedValueOnce(FAILED);
    const blockId = await lesson();
    expect(await read(blockId)).toMatchObject({ state: "unavailable", failureMessage: expect.stringContaining("no free amount left") });
    expect((await read(blockId)).voice).toBe(BEST.slow);
  });
});

describe("a line with a clip from before", () => {
  it.each([[KOREAN, KOREAN_VOICE], [MIXED, BOTH_VOICES]])("plays it everywhere, without a request: %s", async (text, voice) => {
    const blockId = await lesson(text);
    saveClip(text, voice);
    for (const clip of [await read(blockId), await review(blockId, text), await build(blockId, text)]) {
      expect(clip).toMatchObject({ state: "ready", voice });
      expect(clip.playbackRate).toBeUndefined();
    }
    expect(speak).not.toHaveBeenCalled();
  });

  it("plays the new one as soon as it is there, and the old one stays", async () => {
    const blockId = await lesson();
    saveClip(KOREAN, KOREAN_VOICE);
    const old = oldRows();
    // What `renew-clips` does.
    saveClip(KOREAN, BEST.slow);
    expect((await read(blockId)).voice).toBe(BEST.slow);
    expect(oldRows()).toEqual(expect.arrayContaining(old));
  });

  it.each([KOREAN_VOICE, HD, "first voice"])("does not play English with Korean sounds, when a new clip can be made: %s", async (voice) => {
    const blockId = await lesson(MIXED);
    if (voice === "first voice") saveFirstClip(blockId, MIXED);
    else saveClip(MIXED, voice);
    const old = oldRows();
    expect((await read(blockId)).voice).toBe(BEST.slow);
    expect(oldRows()).toEqual(old);
  });

  it.each([[KOREAN_VOICE, undefined], [HD, 0.75], ["first voice", undefined]])("plays it when no new clip can be made: %s", async (voice, playbackRate) => {
    speak.mockResolvedValue(FAILED);
    const blockId = await lesson(MIXED);
    if (voice === "first voice") saveFirstClip(blockId, MIXED);
    else saveClip(MIXED, voice);
    for (const clip of [await read(blockId), await review(blockId, MIXED)]) {
      expect(clip).toMatchObject({ state: "ready", voice });
      expect(clip.playbackRate).toBe(playbackRate);
    }
    // The second time it did not ask again.
    expect(speak).toHaveBeenCalledTimes(3);
  });

  it("tries again 10 minutes after a failure", async () => {
    const start = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);
    speak.mockResolvedValue(FAILED);
    const blockId = await lesson(MIXED);
    saveClip(MIXED, KOREAN_VOICE);
    await read(blockId);
    clock.mockReturnValue(start + 9 * 60_000);
    await read(blockId);
    expect(speak).toHaveBeenCalledTimes(3);
    speak.mockImplementation(pretendSpeak);
    clock.mockReturnValue(start + 10 * 60_000 + 1);
    expect((await read(blockId)).voice).toBe(BEST.slow);
    clock.mockRestore();
  });
});

it("a word with a particle has one time, also when the service gives it in two parts", () => {
  const text = "나 & 우리 party는";
  const events = [["나", 50, 300], ["&amp;", 300, 420], ["우리", 420, 900], ["party", 900, 1500], ["는", 1500, 1800]] as const;
  const ranges = locateSpokenWords(text, events.map(([word, startMs, endMs]) => ({ text: word, startMs, endMs, isPunctuation: false })));
  const { missing, timings } = timeWords(text, [{ index: 0, surface: "나" }, { index: 1, surface: "우리" }, { index: 2, surface: "party는" }], ranges);
  expect(missing).toBe(0);
  expect(timings.map(({ startMs, endMs }) => [startMs, endMs])).toEqual([[50, 300], [420, 900], [900, 1800]]);
});
