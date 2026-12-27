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
    expect(speak.mock.calls.map(([, speed]) => speed)).toEqual([...Array(5).fill("slow"), ...Array(5).fill("normal")]);
    for (const at of [0, 5]) expect(speak.mock.calls.slice(at, at + 5).map(([text]) => text).sort()).toEqual([...SENTENCES].sort());
    expect(before()).toEqual(old);

    expect(await run()).toMatchObject({ before: 10, made: 0, failed: 0 });
    expect(speak).toHaveBeenCalledTimes(10);
    for (const sentence of SENTENCES) expect(said.join()).not.toContain(sentence);
  });

  it("go on after a stop in the middle, and no sentence is made twice", async () => {
    speak.mockImplementationOnce(pretendSpeak).mockImplementationOnce(pretendSpeak).mockRejectedValueOnce(new Error("power cut"));
    await expect(run()).rejects.toThrow("power cut");
    expect(await run()).toMatchObject({ before: 2, made: 8, failed: 0 });
    expect(database.prepare("SELECT count(*) FROM speech_clips").pluck().get()).toBe(10);
    expect(readdirSync(path.join(directory, "audio")).filter((name) => /^[0-9a-f]{64}\.mp3$/.test(name))).toHaveLength(10);
  });

  it("go on after one that fails", async () => {
    speak.mockImplementationOnce(pretendSpeak).mockResolvedValueOnce({ failure: "unreachable" });
    expect(await run()).toMatchObject({ made: 9, failed: 1 });
    expect(said.join()).toContain("does not answer");
    expect(await run()).toMatchObject({ before: 9, made: 1, failed: 0 });
  });

  it.each(["used-up", "refused"] as const)("stop at once when the others would fail too (%s)", async (failure) => {
    speak.mockResolvedValue({ failure });
    expect(await run()).toMatchObject({ made: 0, failed: 10 });
    expect(speak).toHaveBeenCalledTimes(1);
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
    const hd = () => database.prepare("SELECT * FROM speech_clips WHERE voice LIKE '%HD%'").all();
    const old = hd();
    expect(await run()).toMatchObject({ total: 2, made: 2 });
    expect(speak.mock.calls.map(([text, speed]) => [text, speed])).toEqual([[SENTENCES[0], "slow"], [SENTENCES[0], "normal"]]);
    expect(hd()).toEqual(old);
    expect(said.join()).toContain("1 sentences have an old clip");
  });

  it("are made for a line with English that has only a clip of the Korean voice, and not for a Korean line", async () => {
    database.exec("DELETE FROM block_audio_assets");
    database.prepare("UPDATE content_blocks SET korean = '우리 party 가요.' WHERE id = 'a:1'").run();
    const save = database.prepare(
      `INSERT INTO speech_clips (text_hash, provider, voice, audio_file, words_json, duration_ms, created_at)
       VALUES (?, 'azure', 'ko-KR-HyunsuNeural rate-25%', 'old-0.mp3', '[]', 500, 1)`,
    );
    for (const text of ["우리 party 가요.", SENTENCES[0]!]) save.run(sha256(text));
    expect(await run()).toMatchObject({ total: 2, made: 2, failed: 0 });
    expect(speak.mock.calls.map(([text, speed]) => [text, speed])).toEqual([["우리 party 가요.", "slow"], ["우리 party 가요.", "normal"]]);
    expect(await run()).toMatchObject({ total: 2, before: 2, made: 0 });
  });

  it("count a line with English as missing when only the Korean voice works", async () => {
    database.prepare("UPDATE content_blocks SET korean = '우리 party 가요.' WHERE id = 'a:1'").run();
    speak.mockImplementation(async (...input) => (input[5] ? { failure: "unknown" } : pretendSpeak(...input)));
    expect(await run()).toMatchObject({ total: 10, made: 8, failed: 2 });
    expect(speak.mock.calls.filter(([text, , , , , hasEnglishVoice]) => text.includes("party") && !hasEnglishVoice)).toEqual([]);
  });

  it("tell when a word has no time", async () => {
    speak.mockImplementationOnce(async (text, ...rest) => {
      const answer = await pretendSpeak(text, ...rest);
      if ("clip" in answer) answer.clip.events.pop();
      return answer;
    });
    expect(await run()).toMatchObject({ made: 10, withoutTime: 1 });
  });
});
