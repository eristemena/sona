import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";

import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { readStoredApiKeys, removeApiKeys } from "@sona/data/sqlite/remove-api-keys";
import { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";

import { createTestServer } from "../setup/web-server.js";

const OPENROUTER = "not-a-real-openrouter-key-0a1b2c3d4e5f6071";
const OPENAI = "not-a-real-openai-key-Zy9Xw8Vu7Ts6Rq5Po4";
const VOICE = "not-a-real-voice-key-Mn3Bv2Cx1Za0Qw9";
const CLAUDE = "not-a-real-claude-key-Gh5Jk6Lz7Xc8Vb9";
const OLD = "not-a-real-OLDOLDkeyThatWasReplacedLongAgo";

let directory: string;
let databasePath: string;
let database: Database.Database;

beforeEach(() => {
  directory = mkdtempSync(path.join(tmpdir(), "sona-keys-"));
  databasePath = path.join(directory, "sona.db");
});
afterEach(() => {
  database.close();
  rmSync(directory, { recursive: true, force: true });
});

function open() {
  database = createSqliteConnection({ databasePath });
  runShellMigrations(database, { web: true });
  return database;
}

/** The way the desktop app saves a key. */
const saveKey = (name: string, apiKey: string) =>
  database
    .prepare("INSERT OR REPLACE INTO settings (key, value_json, updated_at) VALUES (?, ?, 1)")
    .run(`integrations.${name}`, JSON.stringify({ apiKey }));

/** Data of the desktop app: both keys, a replaced key, and a key part in an error text. */
function fill() {
  open();
  saveKey("openaiApiKey", OLD);
  saveKey("openaiApiKey", OPENAI);
  saveKey("openRouterApiKey", OPENROUTER);
  new SqliteSettingsRepository(database).setRoundSize(33);
  const insert = database.prepare("INSERT INTO settings (key, value_json, updated_at) VALUES (?, ?, ?)");
  // Enough rows to give the deleted parts pages of their own.
  for (let row = 0; row < 300; row += 1) {
    insert.run(`test.${row}`, JSON.stringify({ apiKey: OLD, text: "x".repeat(200) }), 1);
  }
  database.prepare("DELETE FROM settings WHERE key LIKE 'test.%'").run();
}

/** Every byte of the database and its helper files, for a whole key or a part of one. */
function findKeys(): string[] {
  const parts = [OPENROUTER, OPENAI, OLD].flatMap((key) => [key, key.slice(0, 16), key.slice(-12)]);
  return ["", "-wal", "-shm"].flatMap((end) => {
    const file = databasePath + end;
    const bytes = existsSync(file) ? readFileSync(file) : Buffer.alloc(0);
    return parts.filter((part) => bytes.includes(part)).map((part) => `${part} in sona.db${end}`);
  });
}

describe("keys in the study data", () => {
  it("are gone from every byte of the files without a question, and nothing else is gone", () => {
    fill();
    expect(findKeys().length).toBeGreaterThan(5);
    expect(readStoredApiKeys(database).sort()).toEqual([OPENAI, OPENROUTER].sort());
    const before = database.prepare("SELECT key, value_json FROM settings WHERE key NOT LIKE '%ApiKey'").all();

    removeApiKeys(database);

    expect(findKeys()).toEqual([]);
    expect(database.prepare("SELECT key, value_json FROM settings").all()).toEqual(before);
    expect(new SqliteSettingsRepository(database).getRoundSize()).toBe(33);
    database.close();
    expect(findKeys()).toEqual([]);
    open();
  });

  it("are cleaned at the next start when the first time stopped after the delete", () => {
    fill();
    const exec = vi.spyOn(database, "exec").mockImplementationOnce(() => {
      throw new Error("power cut");
    });
    expect(() => removeApiKeys(database)).toThrow("power cut");
    exec.mockRestore();
    expect(findKeys()).not.toEqual([]);
    database.close();

    open();
    removeApiKeys(database);
    expect(findKeys()).toEqual([]);
  });

  it("are removed again when a new copy brings them back, and otherwise nothing is done", () => {
    fill();
    removeApiKeys(database);
    const exec = vi.spyOn(database, "exec");
    removeApiKeys(database);
    expect(exec).not.toHaveBeenCalled();

    saveKey("openaiApiKey", OPENAI);
    removeApiKeys(database);
    expect(findKeys()).toEqual([]);
  });

  it("are removed from old error texts", async () => {
    const server = await createTestServer();
    try {
      const lesson = await server.post("content/createArticleFromPaste", { text: "안녕하세요.", difficulty: 1 });
      server.database.prepare(
        `INSERT INTO block_audio_assets (id, block_id, provider, model_id, voice, text_hash, timing_format, generation_state, failure_reason, last_accessed_at)
         VALUES ('clip', ?, 'openai', 'm', 'v', 'h', 'verbose_json', 'failed', ?, 1)`,
      ).run(lesson.json().result.blocks[0].id, `Incorrect API key: ${OPENAI}`);
      removeApiKeys(server.database);
      expect(server.database.prepare("SELECT failure_reason FROM block_audio_assets").all()).toEqual([
        { failure_reason: null },
      ]);
    } finally {
      await server.close();
    }
    open();
  });
});

describe("keys in answers and logs", () => {
  it("never appear, also when the service repeats a part of the key", async () => {
    open();
    const log: string[] = [];
    // What the services answer to a wrong key.
    const service = vi.fn(async () =>
      Response.json({ error: { message: `Incorrect API key provided: ${VOICE}. ${CLAUDE.slice(0, 12)}` } }, { status: 401 }),
    );
    vi.stubGlobal("fetch", service);
    const server = await createTestServer(undefined, undefined, {
      services: { getVoiceKey: () => VOICE, speech: { speak: async () => ({ failure: "unknown" }) }, getTextKey: () => CLAUDE, claude: { fetch: service } },
      logger: {
        level: "trace",
        stream: new Writable({
          write(chunk, _encoding, done) {
            log.push(String(chunk));
            done();
          },
        }),
      },
    });

    try {
      const lesson = (
        await server.post("content/createArticleFromPaste", { text: "오늘은 날씨가 좋아요.", difficulty: 1 })
      ).json().result;
      const word = { blockId: lesson.blocks[0].id, token: "날씨가", tokenIndex: 1, sentenceContext: "오늘은 날씨가 좋아요." };
      const card = (
        await server.post("reading/addToDeck", { blockId: word.blockId, token: "날씨가", canonicalForm: "날씨", sentenceContext: word.sentenceContext })
      ).json().result;
      const answers = await Promise.all([
        server.post("settings/validateVoiceKey"),
        server.post("settings/validateTextKey"),
        server.post("settings/previewVoice"),
        server.post("settings/getStudyPreferences"),
        server.post("reading/ensureBlockAudio", word.blockId),
        server.post("reading/lookupWord", word),
        server.post("reading/explainGrammar", word),
        server.post("review/ensureSentenceAudio", { reviewCardId: card.reviewCardId }),
        server.post("content/generatePracticeSentences", { topic: "coffee", sentenceCount: 5, difficulty: 1 }),
      ]);

      expect(service.mock.calls.length).toBeGreaterThanOrEqual(8);
      expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200, 200, 200, 200, 424, 424, 200, 200]);
      for (const answer of [answers[5]!, answers[6]!]) {
        expect(answer.json()).toEqual({ error: { message: "Claude refused the key." } });
      }
      expect(answers[8]!.json().result).toMatchObject({ ok: false, message: "Claude refused the key." });
      expect(answers[0]!.json().result).toMatchObject({ ok: false, message: "The voice service refused the key." });
      expect(answers[1]!.json().result).toMatchObject({ ok: false, message: "Claude refused the key." });

      expect(log.length).toBeGreaterThan(5);
      const seen = answers.map(({ body }) => body).join() + log.join() + JSON.stringify(server.database.prepare("SELECT * FROM speech_clips").all());
      for (const key of [CLAUDE, VOICE]) {
        expect(seen).not.toContain(key.slice(0, 16));
        expect(seen).not.toContain(key.slice(-8));
      }
      expect(seen).not.toContain("Incorrect");
      expect(log.join()).not.toContain("only for these tests");
      expect(log.join()).not.toContain(server.cookie);
    } finally {
      await server.close();
      vi.unstubAllGlobals();
    }
  });

  it("cannot be sent to the server any more", async () => {
    open();
    const server = await createTestServer();
    const input = {
      roundSize: 15,
      koreanLevel: "topik-i-core",
      annotationCacheDays: 14,
    };
    try {
      expect((await server.post("settings/saveStudyPreferences", input)).statusCode).toBe(200);
      for (const field of ["openAiApiKey", "openRouterApiKey", "voiceKey", "textKey"]) {
        expect((await server.post("settings/saveStudyPreferences", { ...input, [field]: OPENAI })).statusCode).toBe(400);
      }
      // Gone in Phase 11. It did nothing.
      expect((await server.post("settings/saveStudyPreferences", { ...input, maxLlmCallsPerSession: 12 })).statusCode).toBe(400);
      const { roundSize, ...oldInput } = input;
      expect((await server.post("settings/saveStudyPreferences", { ...oldInput, dailyGoal: roundSize })).statusCode).toBe(400);
      expect((await server.post("settings/getStudyPreferences")).body).not.toMatch(/maxLlmCalls|dailyGoal/);
      expect((await server.post("settings/setOpenAiApiKey", OPENAI)).statusCode).toBe(404);
      expect(JSON.stringify(server.database.prepare("SELECT * FROM settings").all())).not.toContain("sk-");
    } finally {
      await server.close();
    }
  });
});
