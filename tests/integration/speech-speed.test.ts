import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const SENTENCE = "오늘은 날씨가 좋아요.";
const HD = "ko-KR-Hyunsu:DragonHDLatestNeural";
const speak = vi.fn(pretendSpeak);
let server: Awaited<ReturnType<typeof createTestServer>>;

beforeEach(async () => {
  speak.mockReset().mockImplementation(pretendSpeak);
  server = await createTestServer(undefined, undefined, { services: { getVoiceKey: () => "test", speech: { speak } } });
});
afterEach(() => server.close());

async function lesson() {
  const { result } = (await server.post("content/createArticleFromPaste", { text: SENTENCE, difficulty: 1, confirmDuplicate: true })).json();
  return { id: result.item.id as string, blockId: result.blocks[0].id as string };
}
async function card(blockId: string) {
  const input = { blockId, token: "날씨가", canonicalForm: "날씨", sentenceContext: SENTENCE };
  return (await server.post("reading/addToDeck", input)).json().result.reviewCardId as string;
}
const read = async (blockId: string, speed: string) =>
  (await server.post("reading/ensureBlockAudio", { blockId, speed })).json().result;
const review = async (reviewCardId: string) =>
  (await server.post("review/ensureSentenceAudio", { reviewCardId })).json().result;
const choose = (speed: string) => server.post("settings/saveReadingPreferences", { speed });
/** Each text and speed once. There are up to three tries of each clip. */
const speeds = () => [...new Set(speak.mock.calls.map(([text, speed]) => `${text} ${speed}`))].map((one) => one.split(" ").at(-1));

/** A clip as the version before left it. */
function saveHdClip() {
  writeFileSync(path.join(server.audioDirectory, "hd.mp3"), "HD sound");
  server.database
    .prepare("INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at) VALUES (?, 'azure', ?, 'hd.mp3', ?, 900, 1)")
    .run(createHash("sha256").update(SENTENCE).digest("hex"), HD, JSON.stringify([{ start: 0, end: 3, startMs: 0, endMs: 300 }]));
}

describe("the one speed", () => {
  it("is slow until the learner changes it, for lessons, review and Settings", async () => {
    const { id, blockId } = await lesson();
    const session = async () => (await server.post("reading/getReadingSession", id)).json().result;
    expect((await session()).speed).toBe("slow");
    expect((await review(await card(blockId))).voice).toBe("ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3");
    await server.post("settings/previewVoice");
    expect(speeds()).toEqual(["slow", "slow"]);

    expect((await choose("normal")).json().result).toEqual({ squares: true, keepPlaying: true, speed: "normal" });
    expect((await session()).speed).toBe("normal");
    expect((await server.post("settings/getStudyPreferences")).json().result.speed).toBe("normal");
    expect((await review(await card(blockId))).voice).toMatch(/^ko-KR-Hyunsu:DragonHDLatestNeural best of/);
    await server.post("settings/previewVoice");
    expect(speeds()).toEqual(["slow", "slow", "normal", "normal"]);
  });

  it("takes only slow and normal, and something strange in the data is slow", async () => {
    const { id, blockId } = await lesson();
    expect((await choose("fast")).statusCode).toBe(400);
    expect((await server.post("reading/ensureBlockAudio", { blockId, speed: "fast" })).statusCode).toBe(400);
    await choose("normal");
    server.database.prepare(`UPDATE settings SET value_json = '{"value":1.25}' WHERE key = 'study.speed'`).run();
    expect((await server.post("reading/getReadingSession", id)).json().result.speed).toBe("slow");
  });
});

describe("the clips of a sentence", () => {
  it("are two, each made only when it is needed", async () => {
    const { blockId } = await lesson();
    const slow = await read(blockId, "slow");
    expect(speeds()).toEqual(["slow"]);
    const normal = await read(blockId, "normal");
    expect(Math.abs(slow.durationMs - normal.durationMs - 600)).toBeLessThan(50);
    expect(await read(blockId, "slow")).toEqual({ ...slow, fromCache: true });
    expect(speeds()).toEqual(["slow", "normal"]);
    expect(slow.playbackRate).toBeUndefined();
  });

  it("are both made when two devices ask for them at the same time", async () => {
    const { blockId } = await lesson();
    const clips = await Promise.all(["slow", "normal", "slow", "normal"].map((speed) => read(blockId, speed)));
    expect(new Set(clips.map(({ audioUrl }) => audioUrl)).size).toBe(2);
    expect(clips[0].durationMs).toBeGreaterThan(clips[1].durationMs + 500);
    expect(speeds().sort()).toEqual(["normal", "slow"]);
  });

  it("are the HD clip until there are new ones, and only then the player slows it", async () => {
    const { blockId } = await lesson();
    saveHdClip();
    expect(await read(blockId, "slow")).toMatchObject({ voice: HD, audioUrl: "/audio/hd.mp3", playbackRate: 0.75, timings: [{ endMs: 300 }] });
    expect(await read(blockId, "normal")).not.toHaveProperty("playbackRate");
    const reviewCard = await card(blockId);
    expect(await review(reviewCard)).toMatchObject({ audioUrl: "/audio/hd.mp3", playbackRate: 0.75 });
    expect(speak).not.toHaveBeenCalled();

    // What the command for the old clips does.
    server.database
      .prepare(`INSERT INTO speech_clips SELECT text_hash, provider, 'ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3', audio_file, words_json, duration_ms, created_at FROM speech_clips`)
      .run();
    expect(await read(blockId, "slow")).toMatchObject({ voice: "ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3" });
    expect(await read(blockId, "slow")).not.toHaveProperty("playbackRate");
    expect(await review(reviewCard)).not.toHaveProperty("playbackRate");
    expect((await read(blockId, "normal")).voice).toBe(HD);
  });

  it("play at normal speed in a page from before, which has its own speeds", async () => {
    const { blockId } = await lesson();
    const { result } = (await server.post("reading/ensureBlockAudio", blockId)).json();
    expect(result.voice).toBe("ko-KR-Hyunsu:DragonHDLatestNeural best of 3");
    expect(speeds()).toEqual(["normal"]);
  });
});
