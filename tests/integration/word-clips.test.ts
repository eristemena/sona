import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { chooseClip } from "../../packages/services/src/content/speech-sound.js";
import type { SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";
import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";
import { pretendWav } from "../setup/speech-sound.js";

const BEST = "ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3";
const FEWER = "ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of fewer";
const KOREAN_VOICE = "ko-KR-HyunsuNeural rate-25%";
const BOTH_VOICES = "ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural rate-25%";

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

const clip = (options: Parameters<typeof pretendWav>[0]): SpeechAnswer => ({ clip: { audioData: pretendWav(options), events: [] } });
const CLEAN = clip({ ms: 900 });
const ROUGH = clip({ ms: 500, noise: 0.3 });
const FAILED: SpeechAnswer = { failure: "unreachable" };

async function lesson(text: string) {
  const { result } = (await server.post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).json();
  return result.blocks[0] as { id: string };
}
const listen = async (blockId: string, tokenIndex: number) =>
  (await server.post("reading/ensureWordAudio", { blockId, tokenIndex })).json().result;
const answer = (...answers: SpeechAnswer[]) => answers.forEach((one) => speak.mockResolvedValueOnce(one));
const voices = () => server.database.prepare("SELECT voice FROM speech_clips ORDER BY voice").pluck().all();
const used = () => server.database.prepare("SELECT count(*) FROM speech_requests").pluck().get();
/** As if there were so many requests just now. */
function use(requests: number) {
  const add = server.database.prepare("INSERT INTO speech_requests (requested_at) VALUES (?)");
  for (let request = 0; request < requests; request += 1) add.run(Date.now());
}
const waitAMinute = () => server.database.prepare("DELETE FROM speech_requests").run();

describe("the clip of one word", () => {
  it("is the cleanest of three, without the sign of the word, also when the speed is Normal", async () => {
    await server.post("settings/saveReadingPreferences", { speed: "normal" });
    const block = await lesson("비가 오면, 집에 가요.");
    answer(ROUGH, CLEAN, ROUGH);
    const { audioUrl, state, voice } = await listen(block.id, 1);
    expect({ state, voice }).toEqual({ state: "ready", voice: BEST });
    expect(speak.mock.calls.map(([text, speed]) => [text, speed])).toEqual(Array(3).fill(["오면", "slow"]));
    const response = await server.inject({ url: audioUrl });
    expect(response.headers["content-type"]).toBe("audio/mpeg");
    expect(new Uint8Array(response.rawPayload)).toEqual((await chooseClip([pretendWav({ ms: 900 })]))!.audioData);
  });

  it("is made once, also for the same word in another lesson, and counts as one paid request", async () => {
    const [one, two] = [await lesson("집에 가요."), await lesson("다시 집에 와요.")];
    const first = await listen(one.id, 0);
    const second = await listen(two.id, 1);
    expect([first.fromCache, second.fromCache]).toEqual([false, true]);
    expect(second.audioUrl).toBe(first.audioUrl);
    expect(speak).toHaveBeenCalledTimes(3);
    expect(countPaidCall).toHaveBeenCalledTimes(1);
  });

  it("is made once when two devices ask together", async () => {
    const block = await lesson("집에 가요.");
    const [one, two] = await Promise.all([listen(block.id, 0), listen(block.id, 0)]);
    expect(two.audioUrl).toBe(one.audioUrl);
    expect(speak).toHaveBeenCalledTimes(3);
    expect(countPaidCall).toHaveBeenCalledTimes(1);
  });

  it("is the same as the clip of a line with only this word", async () => {
    const block = await lesson("집에");
    const word = await listen(block.id, 0);
    const line = (await server.post("reading/ensureBlockAudio", { blockId: block.id, speed: "slow" })).json().result;
    expect(line).toMatchObject({ audioUrl: word.audioUrl, voice: BEST, fromCache: true });
    expect(line.timings).toHaveLength(1);
  });

  it.each([["집에", KOREAN_VOICE], ["집에", "ko-KR-Hyunsu:DragonHDLatestNeural"], ["coffee", BOTH_VOICES]])(
    "is not one of a voice from before: %s, %s",
    async (word, voice) => {
      const block = await lesson(`${word} 좋아요.`);
      writeFileSync(path.join(server.audioDirectory, "old.mp3"), "old");
      server.database
        .prepare("INSERT INTO speech_clips VALUES (?, 'azure', ?, 'old.mp3', '[]', 500, 1)")
        .run(createHash("sha256").update(word).digest("hex"), voice);
      expect((await listen(block.id, 0)).voice).toBe(BEST);
      expect(voices()).toEqual([BEST, voice].sort());
    },
  );

  it("does not exist for a word or a sentence that is not there, and no text can be sent", async () => {
    const block = await lesson("집에 가요.");
    for (const [blockId, tokenIndex] of [[block.id, 9], [block.id, -1], ["other", 0]] as const) {
      expect(await listen(blockId, tokenIndex)).toMatchObject({ state: "unavailable", audioUrl: null });
    }
    expect((await server.post("reading/ensureWordAudio", { blockId: block.id, tokenIndex: 0, token: "다른 말" })).statusCode).toBe(400);
    expect(speak).not.toHaveBeenCalled();
  });
});

describe("when three clips do not come", () => {
  it.each([[[FAILED, ROUGH, CLEAN]], [[CLEAN, FAILED, FAILED]], [[{ clip: { audioData: new Uint8Array([1]), events: [] } }, CLEAN, ROUGH]]])(
    "the cleanest of the others plays, and the word is made again at a later Listen (%#)",
    async (answers) => {
      const block = await lesson("집에 가요.");
      answer(...(answers as SpeechAnswer[]));
      const fewer = await listen(block.id, 0);
      expect(fewer).toMatchObject({ state: "ready", voice: FEWER });
      const again = await listen(block.id, 0);
      expect(again.voice).toBe(BEST);
      expect(again.audioUrl).not.toBe(fewer.audioUrl);
      expect((await listen(block.id, 0)).audioUrl).toBe(again.audioUrl);
      expect(speak).toHaveBeenCalledTimes(6);
    },
  );

  it("the saved one plays when it cannot be made again", async () => {
    const block = await lesson("집에 가요.");
    answer(CLEAN, FAILED, FAILED);
    const fewer = await listen(block.id, 0);
    // All three fail, only two come, and the limit for paid requests.
    answer(FAILED, FAILED, FAILED, ROUGH, ROUGH, FAILED);
    expect(await listen(block.id, 0)).toEqual({ ...fewer, fromCache: true });
    expect(await listen(block.id, 0)).toEqual({ ...fewer, fromCache: true });
    waitAMinute();
    countPaidCall.mockImplementationOnce(() => { throw new Error("limit"); });
    expect(await listen(block.id, 0)).toEqual({ ...fewer, fromCache: true });
    expect(voices()).toEqual([FEWER]);
  });

  it("does not wait long for one that never answers", async () => {
    const block = await lesson("집에 가요.");
    answer(CLEAN);
    speak.mockImplementationOnce(() => new Promise(() => undefined));
    const started = Date.now();
    expect((await listen(block.id, 0)).voice).toBe(FEWER);
    expect(Date.now() - started).toBeLessThan(4_000);
  });

  it.each([
    ["unreachable", "does not answer"],
    ["used-up", "no free amount left"],
    ["too-many", "Too many new clips"],
    ["refused", "refused the key"],
    ["unknown", "could not make this audio"],
  ] as const)("gives the reason when none comes, and can be tried again (%s)", async (failure, reason) => {
    const block = await lesson("집에 가요.");
    const other: SpeechAnswer = failure === "unreachable" ? FAILED : { failure: "unknown" };
    answer(other, { failure }, other);
    expect(await listen(block.id, 0)).toMatchObject({ state: "unavailable", failureMessage: expect.stringContaining(reason) });
    expect(voices()).toEqual([]);
    expect((await listen(block.id, 0)).voice).toBe(BEST);
  });
});

describe("the 20 requests in a minute", () => {
  it.each([[11, 3, BEST], [12, 2, FEWER], [13, 1, FEWER], [19, 1, FEWER]])(
    "leave room for the lines: after %d requests a word takes %d",
    async (before, tries, voice) => {
      const block = await lesson("집에 가요.");
      use(before);
      expect((await listen(block.id, 0)).voice).toBe(voice);
      expect(speak).toHaveBeenCalledTimes(tries);
      expect(used()).toBe(before + tries);
    },
  );

  it("are not used to make a word again when there is no room for three", async () => {
    const block = await lesson("집에 가요.");
    use(12);
    const fewer = await listen(block.id, 0);
    countPaidCall.mockClear();
    expect(await listen(block.id, 0)).toEqual({ ...fewer, fromCache: true });
    expect(speak).toHaveBeenCalledTimes(2);
    expect(used()).toBe(14);
    expect(countPaidCall).not.toHaveBeenCalled();
    waitAMinute();
    expect((await listen(block.id, 0)).voice).toBe(BEST);
  });
});
