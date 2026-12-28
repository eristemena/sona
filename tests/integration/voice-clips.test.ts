import { createHash } from "node:crypto";
import { readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const SENTENCE = "오늘은 날씨가 좋아요.";
const speak = vi.fn(pretendSpeak);
let server: Awaited<ReturnType<typeof createTestServer>>;

const start = (directory?: string, key: string | null = "test") =>
  createTestServer(directory, undefined, { services: { getVoiceKey: () => key, speech: { speak } } });
beforeEach(async () => {
  speak.mockReset().mockImplementation(pretendSpeak);
  server = await start();
  await server.post("settings/saveReadingPreferences", { speed: "normal" });
});
afterEach(() => server.close());

async function lesson(text = SENTENCE) {
  const { result } = (await server.post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).json();
  return result.blocks[0].id as string;
}
const read = async (blockId: string) => (await server.post("reading/ensureBlockAudio", { blockId, speed: "normal" })).json().result;
async function card(blockId: string) {
  const input = { blockId, token: "날씨가", canonicalForm: "날씨", sentenceContext: SENTENCE };
  return (await server.post("reading/addToDeck", input)).json().result.reviewCardId as string;
}
const review = async (reviewCardId: string) =>
  (await server.post("review/ensureSentenceAudio", { reviewCardId })).json().result;
const files = () => readdirSync(server.audioDirectory);

/** A clip as the voice from before left it. */
function saveOldClip(blockId: string, mode = "learner-slow", text = SENTENCE) {
  const file = `old-${mode}.mp3`;
  writeFileSync(path.join(server.audioDirectory, file), "old sound");
  server.database
    .prepare(
      `INSERT INTO block_audio_assets
         (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, timings_json, duration_ms, generation_state, last_accessed_at)
       VALUES (?, ?, 'openai', 'old-model', 'old-voice', ?, ?, 'verbose_json', ?, 900, 'ready', 1)`,
    )
    .run(`clip-${blockId}`, blockId, createHash("sha256").update(`v1:${mode}:${text}`).digest("hex"), file,
      JSON.stringify([{ tokenIndex: 0, surface: "오늘은", startMs: 0, endMs: 300 }]));
  return file;
}

describe("clips of the new voice", () => {
  it("are made once, with the times of the service, and are there after a restart", async () => {
    const blockId = await lesson();
    const first = await read(blockId);
    expect(first).toMatchObject({ state: "ready", voice: "ko-KR-Hyunsu:DragonHDLatestNeural best of 3", fromCache: false });
    expect(first.timings).toHaveLength(3);
    // Three words of half a second, with some silence before and after.
    expect(Math.abs(first.durationMs - 2250)).toBeLessThan(150);
    expect((await server.inject({ url: first.audioUrl })).headers["content-type"]).toBe("audio/mpeg");

    await server.close(true);
    server = await start(server.directory);
    expect(await read(blockId)).toEqual({ ...first, fromCache: true });
    expect(speak).toHaveBeenCalledTimes(3);
    expect(files()).toHaveLength(1);
  });

  it("are the same in review and in another lesson with this sentence", async () => {
    const blockId = await lesson();
    const clip = await read(blockId);
    expect((await review(await card(blockId))).audioUrl).toBe(clip.audioUrl);
    expect((await read(await lesson("오늘은   날씨가 좋아요."))).audioUrl).toBe(clip.audioUrl);
    expect(speak).toHaveBeenCalledTimes(3);
  });

  it("are made again when the file is gone, and for a changed sentence", async () => {
    const blockId = await lesson();
    await read(blockId);
    for (const file of files()) rmSync(path.join(server.audioDirectory, file));
    expect((await read(blockId)).state).toBe("ready");
    server.database.prepare("UPDATE content_blocks SET korean = '새 문장이에요.' WHERE id = ?").run(blockId);
    expect((await read(blockId)).state).toBe("ready");
    expect(new Set(speak.mock.calls.map(([text]) => text))).toEqual(new Set([SENTENCE, "새 문장이에요."]));
    expect(speak.mock.calls.at(-1)![0]).toBe("새 문장이에요.");
  });

  it("leave nothing behind after a failure, say why, and can be tried again", async () => {
    speak.mockResolvedValue({ failure: "used-up" });
    const blockId = await lesson();
    expect(await read(blockId)).toMatchObject({ state: "unavailable", failureMessage: expect.stringContaining("no free amount left") });
    expect(files()).toEqual([]);
    expect(server.database.prepare("SELECT count(*) FROM speech_clips").pluck().get()).toBe(0);
    speak.mockImplementation(pretendSpeak);
    expect((await read(blockId)).state).toBe("ready");
  });

  it("need a key, and without one the reason is shown in reading, review and Settings", async () => {
    await server.close(true);
    server = await start(server.directory, null);
    const blockId = await lesson();
    const reason = "The voice service has no key yet. You can still read the text.";
    expect((await read(blockId)).failureMessage).toBe(reason);
    expect((await review(await card(blockId))).failureMessage).toBe(reason);
    expect((await server.post("settings/previewVoice")).json().result).toEqual({ ok: false, message: reason, audioDataUrl: null });
    expect((await server.post("settings/validateVoiceKey")).json().result).toMatchObject({ ok: false, message: reason });
    expect((await server.post("settings/getStudyPreferences")).json().result.voiceKeyStatus.configured).toBe(false);
  });

  it("have a sample in Settings, which is made once", async () => {
    for (let time = 0; time < 2; time += 1) {
      const { result } = (await server.post("settings/previewVoice")).json();
      expect(result).toMatchObject({ ok: true, message: "Previewing Hyunsu." });
      expect(result.audioDataUrl).toMatch(/^data:audio\/mpeg;base64,/);
    }
    expect(speak).toHaveBeenCalledTimes(3);
  });

  it("have a new sample too, also when there is one of the voice from before", async () => {
    await server.post("settings/previewVoice");
    server.database.prepare("UPDATE speech_clips SET voice = 'ko-KR-HyunsuNeural'").run();
    speak.mockClear();
    await server.post("settings/previewVoice");
    expect(speak).toHaveBeenCalledTimes(3);
  });
});

describe("clips of the voice from before", () => {
  it.each(["learner-slow", "standard"])("play with their own word times and without a request (%s)", async (mode) => {
    const blockId = await lesson();
    const file = saveOldClip(blockId, mode);
    expect(await read(blockId)).toMatchObject({ state: "ready", voice: "old-voice", audioUrl: `/audio/${file}`, timings: [{ endMs: 300 }] });
    expect((await review(await card(blockId))).audioUrl).toBe(`/audio/${file}`);
    expect(speak).not.toHaveBeenCalled();
  });

  it("do not play for a sentence that was changed", async () => {
    const blockId = await lesson();
    saveOldClip(blockId, "standard", "이것은 옛날 문장이에요.");
    expect((await read(blockId)).voice).toContain("Hyunsu");
  });

  it("give way to the new clip, and stay in the data for the version before", async () => {
    const blockId = await lesson();
    saveOldClip(blockId);
    const before = server.database.prepare("SELECT * FROM block_audio_assets").all();
    const other = await lesson("다른 문장이에요.");
    await read(other);
    // What the command for the old clips does.
    server.database
      .prepare("UPDATE speech_clips SET text_hash = ?")
      .run(createHash("sha256").update(SENTENCE).digest("hex"));
    expect((await read(blockId)).voice).toContain("Hyunsu");
    expect(server.database.prepare("SELECT * FROM block_audio_assets").all()).toEqual(before);
  });
});
