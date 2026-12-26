import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { pretendSpeak } from "../setup/speech.js";
import { createTestServer } from "../setup/web-server.js";

const speak = vi.fn(pretendSpeak);
let server: Awaited<ReturnType<typeof createTestServer>>;

beforeEach(async () => {
  speak.mockReset().mockImplementation(pretendSpeak);
  server = await createTestServer(undefined, undefined, { services: { getVoiceKey: () => "test", speech: { speak } } });
});
afterEach(() => server.close());

async function lesson(text: string) {
  const { result } = (await server.post("content/createArticleFromPaste", { text, difficulty: 1, confirmDuplicate: true })).json();
  return result.blocks[0] as { id: string };
}
const listen = async (blockId: string, tokenIndex: number) =>
  (await server.post("reading/ensureWordAudio", { blockId, tokenIndex })).json().result;

describe("the clip of one word", () => {
  it("has only the word, without its sign, and is slow also when the speed is Normal", async () => {
    await server.post("settings/saveReadingPreferences", { speed: "normal" });
    const block = await lesson("비가 오면, 집에 가요.");
    const { audioUrl, state } = await listen(block.id, 1);
    expect(state).toBe("ready");
    expect((await server.inject({ url: audioUrl })).body).toBe("slow sound of 오면");
    expect(server.database.prepare("SELECT voice FROM speech_clips").all()).toEqual([{ voice: "ko-KR-HyunsuNeural rate-25%" }]);
  });

  it("is made once, also for the same word in another lesson", async () => {
    const [one, two] = [await lesson("집에 가요."), await lesson("다시 집에 와요.")];
    const first = await listen(one.id, 0);
    expect((await listen(two.id, 1)).audioUrl).toBe(first.audioUrl);
    expect(speak).toHaveBeenCalledTimes(1);
  });

  it("does not exist for a word or a sentence that is not there, and no text can be sent", async () => {
    const block = await lesson("집에 가요.");
    for (const [blockId, tokenIndex] of [[block.id, 9], [block.id, -1], ["other", 0]] as const) {
      expect(await listen(blockId, tokenIndex)).toMatchObject({ state: "unavailable", audioUrl: null });
    }
    expect((await server.post("reading/ensureWordAudio", { blockId: block.id, tokenIndex: 0, token: "다른 말" })).statusCode).toBe(400);
    expect(speak).not.toHaveBeenCalled();
  });

  it("gives the reason of the voice service, and can be tried again", async () => {
    const block = await lesson("집에 가요.");
    speak.mockResolvedValueOnce({ failure: "unreachable" });
    expect(await listen(block.id, 0)).toMatchObject({ state: "unavailable", failureMessage: expect.stringMatching(/./) });
    expect((await listen(block.id, 0)).state).toBe("ready");
  });
});
