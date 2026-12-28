import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { SqliteSpeechClipRepository } from "@sona/data/sqlite/speech-clip-repository";
import Database from "better-sqlite3";
import { JSDOM } from "jsdom";

import { SpeechPace } from "../../packages/services/src/limits/speech-pace.js";
import { AzureSpeechProvider, toSsml, toWordSsml, type SpeechAnswer } from "../../packages/services/src/providers/azure-speech.js";
import { pretendSpeak } from "../setup/speech.js";

const KEY = "not-a-real-voice-key-1234567890";
let database: Database.Database;
let now = 0;

beforeEach(() => {
  now = 1_000_000;
  database = new Database(":memory:");
  runShellMigrations(database, { web: true });
});
afterEach(() => database.close());

function createPace(options: { max?: number; maxWaitMs?: number } = {}) {
  const repository = new SqliteSpeechClipRepository(database);
  return new SpeechPace({
    takeRequest: (...input) => repository.takeRequest(...input),
    now: () => now,
    wait: async (ms) => { now += ms; },
    ...options,
  });
}
const status = (code: number) => vi.fn(async () => new Response("a text with the key in it", { status: code }));

describe("the pace for the free tier", () => {
  it("never lets more than 20 requests go in any 60 seconds, for two programs together", async () => {
    const sona = createPace({ maxWaitMs: Infinity });
    const job = createPace({ max: 15, maxWaitMs: Infinity });
    const times: number[] = [];
    for (let request = 0; request < 80; request += 1) {
      await (request % 3 ? job : sona).take();
      times.push(now);
      now += 200;
    }
    for (const start of times) {
      expect(times.filter((time) => time >= start && time < start + 60_000).length).toBeLessThanOrEqual(20);
    }
  });

  it("leaves places for the learner while the old clips are made again", async () => {
    const job = createPace({ max: 15 });
    for (let request = 0; request < 15; request += 1) expect(job.tryTake()).toBe(true);
    expect(job.tryTake()).toBe(false);
    for (let request = 0; request < 5; request += 1) expect(createPace().tryTake()).toBe(true);
    expect(createPace().tryTake()).toBe(false);
  });

  it("waits a short time, and otherwise says how long it takes", async () => {
    const pace = createPace();
    for (let request = 0; request < 20; request += 1) await pace.take();
    await expect(pace.take()).rejects.toThrow("Too many new clips in one minute. Try again in 61 seconds.");
    now += 57_000;
    await expect(pace.take()).resolves.toBeUndefined();
  });

  it("goes on after a wrong clock", () => {
    const pace = createPace();
    now += 10 ** 9;
    for (let request = 0; request < 20; request += 1) pace.tryTake();
    now -= 10 ** 9;
    expect(pace.tryTake()).toBe(true);
  });
});

describe("the voice service", () => {
  const provider = (options: Partial<ConstructorParameters<typeof AzureSpeechProvider>[0]> = {}) =>
    new AzureSpeechProvider({ getKey: () => KEY, pace: createPace(), speak: pretendSpeak, ...options });
  const failing = (failure: Extract<SpeechAnswer, { failure: unknown }>["failure"], code = 400) =>
    provider({ speak: async () => ({ failure }), fetch: status(code) }).synthesize("안녕", "normal");

  it("gives a clip with the times of the words", async () => {
    const clip = await provider().synthesize("안녕 세상", "normal");
    expect(clip.durationMs).toBe(1000);
    expect(clip.events).toHaveLength(2);
  });

  it("speaks slowly itself, and gets every sign of a sentence as text", () => {
    const text = `<b>"나 & 너"</b> it's\u0000\u000b\ud800 끝`;
    for (const speed of ["slow", "normal"] as const) {
      const ssml = toSsml(text, speed, false);
      const page = new JSDOM(ssml, { contentType: "text/xml" }).window.document;
      expect(page.querySelector("voice")!.getAttribute("name")).toBe("ko-KR-HyunsuNeural");
      expect(page.querySelector("prosody")?.getAttribute("rate")).toBe(speed === "slow" ? "-25%" : undefined);
      expect(page.querySelector("voice")!.querySelector("b")).toBeNull();
      expect(page.documentElement.textContent!.replace(/ +/g, " ")).toBe(`<b>"나 & 너"</b> it's 끝`);
    }
  });

  it("sends a Korean line letter for letter as before", () => {
    const start = '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR"><voice name="ko-KR-HyunsuNeural">';
    expect(toSsml("TV 보자.", "normal")).toBe(`${start}TV 보자.</voice></speak>`);
    expect(toSsml("TV 보자.", "slow")).toBe(`${start}<prosody rate="-25%">TV 보자.</prosody></voice></speak>`);
  });

  it("gives the English parts to the English voice, at both speeds and without a long pause", () => {
    const text = `우리 "you & <me>"는 good`;
    for (const speed of ["slow", "normal"] as const) {
      const page = new JSDOM(toSsml(text, speed), { contentType: "text/xml" }).window.document;
      const voices = [...page.querySelectorAll("voice")];
      expect(voices.map((voice) => [voice.getAttribute("name"), voice.textContent])).toEqual([
        ["ko-KR-HyunsuNeural", "우리 "],
        ["ko-KR-HyunsuMultilingualNeural", '"you & <me>"'],
        ["ko-KR-HyunsuNeural", "는 "],
        ["ko-KR-HyunsuMultilingualNeural", "good"],
      ]);
      expect(voices.map((voice) => voice.querySelector("lang")?.getAttribute("xml:lang"))).toEqual([undefined, "en-US", undefined, "en-US"]);
      expect(voices.map((voice) => voice.querySelector("prosody")?.getAttribute("rate"))).toEqual(Array(4).fill(speed === "slow" ? "-25%" : undefined));
      // The silence is off only where the voice changes.
      expect(voices.map((voice) => [...voice.getElementsByTagName("mstts:silence")].map((one) => `${one.getAttribute("type")} ${one.getAttribute("value")}`))).toEqual([
        ["Tailing-exact 0ms"],
        ["Leading-exact 0ms", "Tailing-exact 0ms"],
        ["Leading-exact 0ms", "Tailing-exact 0ms"],
        ["Leading-exact 0ms"],
      ]);
    }
  });

  it("asks for one word in the HD voice, slowly", () => {
    expect(toWordSsml("R&B")).toBe(
      '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="ko-KR"><voice name="ko-KR-Hyunsu:DragonHDLatestNeural"><prosody rate="-25%">R&amp;B</prosody></voice></speak>',
    );
  });

  it("can still speak a line with English in the voice from before", () => {
    expect(toSsml("우리 party", "normal", false)).toContain('<voice name="ko-KR-HyunsuNeural">우리 party</voice>');
  });

  it("saves a line with English under another name, and a Korean line under the one from before", () => {
    expect(provider().voicesAt("안녕 TV", "slow")).toEqual(["ko-KR-HyunsuNeural rate-25%"]);
    expect(provider().voicesAt("안녕 TV", "normal")).toEqual(["ko-KR-HyunsuNeural"]);
    expect(provider().voicesAt("안녕 baby", "slow")).toEqual(["ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural rate-25%", "ko-KR-HyunsuNeural rate-25%"]);
    expect(provider().voicesAt("baby", "normal")).toEqual(["ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural", "ko-KR-HyunsuNeural"]);
  });

  it("sends nothing without a key", async () => {
    const speak = vi.fn(pretendSpeak);
    await expect(provider({ getKey: () => " ", speak }).synthesize("안녕", "normal")).rejects.toThrow("has no key yet");
    expect(speak).not.toHaveBeenCalled();
  });

  it("says why there is no clip, and never repeats what the service wrote", async () => {
    await expect(failing("used-up")).rejects.toThrow("no free amount left");
    await expect(failing("too-many")).rejects.toThrow("Too many new clips");
    await expect(failing("unknown", 401)).rejects.toThrow("refused the key");
    await expect(failing("unknown", 403)).rejects.toThrow("no free amount left");
    await expect(failing("unknown", 429)).rejects.toThrow("Too many new clips");
    await expect(failing("unknown", 503)).rejects.toThrow("does not answer");
    await expect(failing("unknown", 400)).rejects.toThrow("could not make this audio");
    await expect(failing("unreachable", 400)).rejects.toThrow("does not answer");
  });

  it("tests the key without a text, so it uses nothing of the free amount", async () => {
    const request = status(400);
    await expect(provider({ fetch: request, region: "eastus" }).checkKey()).resolves.toBeUndefined();
    const [url, init] = request.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain("https://eastus.tts.speech.microsoft.com/");
    expect(init.body).toBeUndefined();

    await expect(provider({ fetch: status(401) }).checkKey()).rejects.toThrow("refused the key");
    const offline = vi.fn(async () => { throw new Error("offline"); });
    await expect(provider({ fetch: offline }).checkKey()).rejects.toThrow("does not answer");
  });
});
