import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { locateSpokenWords, timeWords } from "../../packages/domain/src/content/speech-words.js";
import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const LINE = "우리 coffee 마시러 가요.";
const KOREAN = "오늘은 날씨가 좋아요.";
const KOREAN_VOICE = "ko-KR-HyunsuNeural rate-25%";
const BOTH_VOICES = "ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural rate-25%";
const HD = "ko-KR-Hyunsu:DragonHDLatestNeural";
const speak = vi.fn(pretendSpeak);
let server: Awaited<ReturnType<typeof createTestServer>>;

beforeEach(async () => {
  speak.mockReset().mockImplementation(pretendSpeak);
  server = await createTestServer(undefined, undefined, {
    services: { getVoiceKey: () => "test", speech: { speak, fetch: async () => new Response("", { status: 400 }) } },
  });
});
afterEach(() => server.close());

const post = async (name: string, body: unknown) => (await server.post(name, body)).json().result;
const lesson = async (text = LINE) =>
  (await post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).blocks[0].id as string;
const read = (blockId: string) => post("reading/ensureBlockAudio", { blockId, speed: "slow" });
const word = (blockId: string, tokenIndex: number) => post("reading/ensureWordAudio", { blockId, tokenIndex });
const build = (blockId: string, korean = LINE) => post("listen/ensureClip", { blockId, korean, speed: "slow" });
const sound = async ({ audioUrl }: { audioUrl: string }) => (await server.inject({ url: audioUrl })).body;
async function review(blockId: string, sentenceContext = LINE) {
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
function saveFirstClip(blockId: string) {
  writeFileSync(path.join(server.audioDirectory, "first.mp3"), "sound from before");
  server.database
    .prepare(
      `INSERT INTO block_audio_assets (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
       VALUES ('first', ?, 'openai', 'm', 'first voice', ?, 'first.mp3', 'verbose_json', 'ready', 1)`,
    )
    .run(blockId, createHash("sha256").update(`v1:learner-slow:${LINE}`).digest("hex"));
}
const rows = () => server.database.prepare("SELECT * FROM speech_clips WHERE created_at = 1").all();

describe("a line with English", () => {
  it.each(["no clip", KOREAN_VOICE, HD, "first voice"])("gets a clip in two voices, also after a clip of: %s", async (before) => {
    const blockId = await lesson();
    if (before === "first voice") saveFirstClip(blockId);
    else if (before !== "no clip") saveClip(LINE, before);
    const old = rows();

    const clip = await read(blockId);
    expect(clip).toMatchObject({ state: "ready", voice: BOTH_VOICES, durationMs: 2800 });
    expect(await sound(clip)).toBe(`slow sound of ${LINE} in two voices`);
    expect(clip.timings.map(({ surface }: { surface: string }) => surface)).toEqual(["우리", "coffee", "마시러", "가요"]);
    expect(await read(blockId)).toEqual({ ...clip, fromCache: true });
    expect((await review(blockId)).audioUrl).toBe(clip.audioUrl);
    expect((await build(blockId)).audioUrl).toBe(clip.audioUrl);
    expect(speak).toHaveBeenCalledTimes(1);
    expect(rows()).toEqual(old);
  });

  it("gets it first in review too", async () => {
    saveClip(LINE, HD);
    expect(await review(await lesson())).toMatchObject({ voice: BOTH_VOICES });
  });

  it("has one tapped English word in the English voice, and a Korean one in the voice for one word", async () => {
    const blockId = await lesson();
    saveClip("coffee", KOREAN_VOICE);
    expect(await sound(await word(blockId, 1))).toBe("slow sound of coffee in two voices");
    expect(await word(blockId, 2)).toMatchObject({ state: "ready", voice: "ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3" });
  });
});

describe("a line with only Korean", () => {
  it.each([KOREAN_VOICE, HD])("keeps its clip of %s, and nothing is asked", async (voice) => {
    const blockId = await lesson(KOREAN);
    saveClip(KOREAN, voice);
    expect((await read(blockId)).voice).toBe(voice);
    expect((await review(blockId, KOREAN)).voice).toBe(voice);
    expect(speak).not.toHaveBeenCalled();
  });
});

describe("when the clip in two voices cannot be made", () => {
  it.each(["unreachable", "used-up", "too-many", "refused", "unknown"] as const)("a clip from before plays (%s)", async (failure) => {
    speak.mockResolvedValue({ failure });
    const blockId = await lesson();
    saveClip(LINE, KOREAN_VOICE);
    for (const clip of [await read(blockId), await review(blockId), await build(blockId)]) {
      expect(clip).toMatchObject({ state: "ready", voice: KOREAN_VOICE });
    }
    saveClip("coffee", KOREAN_VOICE);
    expect(await word(blockId, 1)).toMatchObject({ state: "ready", voice: KOREAN_VOICE });
  });

  it.each([[HD, 0.75], ["first voice", undefined]])("a clip of %s plays too", async (voice, playbackRate) => {
    speak.mockResolvedValue({ failure: "unreachable" });
    const blockId = await lesson();
    if (voice === HD) saveClip(LINE, HD);
    else saveFirstClip(blockId);
    for (const clip of [await read(blockId), await review(blockId)]) {
      expect(clip).toMatchObject({ state: "ready", voice });
      expect(clip.playbackRate).toBe(playbackRate);
    }
  });

  it("the voice from before speaks a new line, when only the new voice fails", async () => {
    speak.mockImplementation(async (...input) => (input[5] ? { failure: "unknown" } : pretendSpeak(...input)));
    const blockId = await lesson();
    const clip = await read(blockId);
    expect(clip).toMatchObject({ state: "ready", voice: KOREAN_VOICE });
    expect(await sound(clip)).toBe(`slow sound of ${LINE}`);
    expect(await word(blockId, 1)).toMatchObject({ state: "ready", voice: KOREAN_VOICE });
  });

  it("the page gets the reason, when there is no clip at all", async () => {
    speak.mockResolvedValue({ failure: "used-up" });
    expect(await read(await lesson())).toMatchObject({ state: "unavailable", failureMessage: expect.stringContaining("no free amount left") });
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it.each(["unreachable", "used-up", "too-many", "refused", "unknown"] as const)("the new voice rests for 10 minutes, and is then tried again (%s)", async (failure) => {
    const start = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(start);
    speak.mockResolvedValue({ failure });
    const blockId = await lesson();
    saveClip(LINE, KOREAN_VOICE);
    await read(blockId);
    await read(blockId);
    clock.mockReturnValue(start + 9 * 60_000);
    await read(blockId);
    expect(speak).toHaveBeenCalledTimes(1);

    speak.mockImplementation(pretendSpeak);
    clock.mockReturnValue(start + 10 * 60_000 + 1);
    expect((await read(blockId)).voice).toBe(BOTH_VOICES);
  });

  it("a line without any clip is tried again at once", async () => {
    speak.mockResolvedValueOnce({ failure: "unreachable" });
    const blockId = await lesson();
    expect((await read(blockId)).state).toBe("unavailable");
    expect((await read(blockId)).voice).toBe(BOTH_VOICES);
  });
});

it("a word with a particle has one time over both voices, also at the end of a line", () => {
  // As the service gave it for an invented line: the two voices give two parts.
  const text = "나 & 우리 party는";
  const events = [["나", 50, 300], ["&amp;", 300, 420], ["우리", 420, 900], ["party", 900, 1500], ["는", 1500, 1800]] as const;
  const ranges = locateSpokenWords(text, events.map(([word, startMs, endMs]) => ({ text: word, startMs, endMs, isPunctuation: false })));
  const { missing, timings } = timeWords(text, [{ index: 0, surface: "나" }, { index: 1, surface: "우리" }, { index: 2, surface: "party는" }], ranges);
  expect(missing).toBe(0);
  expect(timings.map(({ startMs, endMs }) => [startMs, endMs])).toEqual([[50, 300], [420, 900], [900, 1800]]);
});
