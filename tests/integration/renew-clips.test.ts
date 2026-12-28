import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { renewClips } from "../../apps/server/src/renew-clips.js";
import { pretendSpeak } from "../setup/speech.js";

const SENTENCES = ["하나 있어요.", "둘 있어요.", "셋 있어요.", "넷 있어요.", "다섯 있어요."];
let directory: string;
let database: Database.Database;
let said: string[];
const speak = vi.fn(pretendSpeak);
/** The clips that were asked for. Each one is three requests. */
const asked = () => speak.mock.calls.filter((_, index) => index % 3 === 0).map(([text, speed]) => [text, speed] as const);

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const run = () =>
  renewClips({
    dataDirectory: directory,
    getKey: () => "test",
    say: (message) => said.push(message),
    speech: { speak, fetch: async () => new Response("", { status: 400 }) },
    pace: { take: async () => undefined, tryTake: () => true },
  });
/** All that was there before the new voice. */
const before = () => ({
  rows: ["content_blocks", "block_audio_assets", "review_cards", "settings"].map((table) => database.prepare(`SELECT * FROM ${table}`).all()),
  files: readdirSync(path.join(directory, "audio")).filter((name) => name.startsWith("old")).map((name) => readFileSync(path.join(directory, "audio", name), "utf8")),
});

beforeEach(() => {
  said = [];
  speak.mockReset().mockImplementation(pretendSpeak);
  directory = mkdtempSync(path.join(tmpdir(), "sona-renew-"));
  mkdirSync(path.join(directory, "audio"));
  database = createSqliteConnection({ databasePath: path.join(directory, "sona.db") });
  runShellMigrations(database, { web: true });
  database.exec("INSERT INTO content_library_items (id, title, source_type, difficulty, source_locator, provenance_label, provenance_detail, search_text, duplicate_check_text, created_at) VALUES ('a', 'A', 'article', 1, 'x', 'x', 'x', 'x', 'x', 1)");
  const block = database.prepare(
    "INSERT INTO content_blocks (id, content_item_id, sentence_ordinal, korean, difficulty, source_type, created_at) VALUES (?, 'a', ?, ?, 1, 'article', 1)",
  );
  const clip = database.prepare(
    `INSERT INTO block_audio_assets (id, block_id, provider, model_id, voice, text_hash, audio_file_path, timing_format, generation_state, last_accessed_at)
     VALUES (?, ?, 'openai', 'm', 'v', ?, ?, 'verbose_json', 'ready', 1)`,
  );
  // The first sentence is there twice. The last one never had a clip.
  for (const [index, korean] of [...SENTENCES, SENTENCES[0]!, "없어요."].entries()) {
    block.run(`a:${index}`, index, korean);
    if (index < 6) {
      writeFileSync(path.join(directory, "audio", `old-${index}.mp3`), `old ${index}`);
      clip.run(`c${index}`, `a:${index}`, sha256(`v1:learner-slow:${korean}`), `old-${index}.mp3`);
    }
  }
});
afterEach(() => {
  database.close();
  rmSync(directory, { recursive: true, force: true });
});

describe("the old clips in the new voice", () => {
  it("are made once for each sentence, and nothing from before changes", async () => {
    const old = before();
    expect(await run()).toEqual({ total: 10, before: 0, made: 10, failed: 0, withoutTime: 0 });
    // All the slow ones first, because Sona plays slowly at the start.
    expect(asked().map(([, speed]) => speed)).toEqual([...Array(5).fill("slow"), ...Array(5).fill("normal")]);
    for (const at of [0, 5]) expect(asked().slice(at, at + 5).map(([text]) => text).sort()).toEqual([...SENTENCES].sort());
    expect(before()).toEqual(old);

    expect(await run()).toMatchObject({ before: 10, made: 0, failed: 0 });
    expect(speak).toHaveBeenCalledTimes(30);
    for (const sentence of SENTENCES) expect(said.join()).not.toContain(sentence);
  });

  it("go on after a stop in the middle, and no sentence is made twice", async () => {
    for (let one = 0; one < 6; one += 1) speak.mockImplementationOnce(pretendSpeak);
    speak.mockRejectedValueOnce(new Error("power cut"));
    await expect(run()).rejects.toThrow("power cut");
    expect(await run()).toMatchObject({ before: 2, made: 8, failed: 0 });
    expect(database.prepare("SELECT count(*) FROM speech_clips").pluck().get()).toBe(10);
    expect(readdirSync(path.join(directory, "audio")).filter((name) => /^[0-9a-f]{64}\.mp3$/.test(name))).toHaveLength(10);
  });

  it("go on after one that fails", async () => {
    for (let one = 0; one < 3; one += 1) speak.mockImplementationOnce(pretendSpeak);
    for (let one = 0; one < 3; one += 1) speak.mockResolvedValueOnce({ failure: "unreachable" });
    expect(await run()).toMatchObject({ made: 9, failed: 1 });
    expect(said.join()).toContain("does not answer");
    expect(await run()).toMatchObject({ before: 9, made: 1, failed: 0 });
  });

  it.each(["used-up", "refused"] as const)("stop at once when the others would fail too (%s)", async (failure) => {
    speak.mockResolvedValue({ failure });
    expect(await run()).toMatchObject({ made: 0, failed: 10 });
    expect(speak).toHaveBeenCalledTimes(3);
  });

  it("are also made for a sentence that was changed after its old clip", async () => {
    database.prepare("UPDATE content_blocks SET korean = '여섯 있어요.' WHERE id = 'a:2'").run();
    expect(await run()).toMatchObject({ total: 10, made: 10 });
    expect(speak.mock.calls.map(([text]) => text)).toContain("여섯 있어요.");
  });

  it("are made for a sentence of the HD voice, and its clip stays", async () => {
    database.exec("DELETE FROM block_audio_assets");
    database.prepare(
      `INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at)
       VALUES (?, 'azure', 'ko-KR-Hyunsu:DragonHDLatestNeural', 'old-0.mp3', '[]', 500, 1)`,
    ).run(sha256(SENTENCES[0]!));
    const hd = () => database.prepare("SELECT * FROM speech_clips WHERE voice = 'ko-KR-Hyunsu:DragonHDLatestNeural'").all();
    const old = hd();
    expect(await run()).toMatchObject({ total: 2, made: 2 });
    expect(asked()).toEqual([[SENTENCES[0], "slow"], [SENTENCES[0], "normal"]]);
    expect(hd()).toEqual(old);
    expect(said.join()).toContain("1 sentences have a clip");
  });

  it.each([
    [SENTENCES[0]!, "ko-KR-HyunsuNeural rate-25%"],
    ["우리 party 가요.", "ko-KR-HyunsuNeural+ko-KR-HyunsuMultilingualNeural"],
    [SENTENCES[0]!, "ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of fewer"],
  ])("are made for a line that has a clip: %s, %s", async (text, voice) => {
    database.exec("DELETE FROM block_audio_assets");
    database.prepare("UPDATE content_blocks SET korean = ? WHERE id = 'a:1'").run(text);
    database.prepare(
      `INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at)
       VALUES (?, 'azure', ?, 'old-0.mp3', '[]', 500, 1)`,
    ).run(sha256(text), voice);
    expect(await run()).toMatchObject({ total: 2, made: 2, failed: 0 });
    expect(asked()).toEqual([[text, "slow"], [text, "normal"]]);
    expect(await run()).toMatchObject({ total: 2, before: 2, made: 0 });
  });

  it("are chosen from three tries, or made again at the next run", async () => {
    speak.mockImplementationOnce(pretendSpeak).mockImplementationOnce(pretendSpeak).mockResolvedValueOnce({ failure: "unreachable" });
    expect(await run()).toMatchObject({ made: 9, failed: 1 });
    expect(await run()).toMatchObject({ before: 9, made: 1, failed: 0 });
  });

  it("tell when a word has no time", async () => {
    for (let one = 0; one < 3; one += 1) {
      speak.mockImplementationOnce(async (text, ...rest) => {
        const answer = await pretendSpeak(text, ...rest);
        if ("clip" in answer) answer.clip.events.pop();
        return answer;
      });
    }
    expect(await run()).toMatchObject({ made: 10, withoutTime: 1 });
  });
});
