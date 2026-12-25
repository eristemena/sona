import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { Writable } from "node:stream";

import type Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSqliteConnection } from "@sona/data/sqlite/connection";
import { runShellMigrations } from "@sona/data/sqlite/migrations/run-migrations";
import { removeApiKeys } from "@sona/data/sqlite/remove-api-keys";
import { SqliteSettingsRepository } from "@sona/data/sqlite/settings-repository";

import { createTestServer } from "../setup/web-server.js";

const OPENROUTER = "not-a-real-openrouter-key-0a1b2c3d4e5f6071";
const OPENAI = "not-a-real-openai-key-Zy9Xw8Vu7Ts6Rq5Po4";
const OLD = "not-a-real-OLDOLDkeyThatWasReplacedLongAgo";
const saved = { openRouter: OPENROUTER, openAi: OPENAI };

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

/** Data as it is today: both keys, a replaced key, and a key part in an error text. */
function fill() {
  open();
  const settings = new SqliteSettingsRepository(database);
  settings.setOpenAiApiKey(OLD);
  settings.setOpenAiApiKey(OPENAI);
  settings.setOpenRouterApiKey(OPENROUTER);
  settings.setDailyStudyGoal(33);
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
  it("are gone from every byte of the files, and nothing else is gone", () => {
    fill();
    expect(findKeys().length).toBeGreaterThan(5);
    const before = database.prepare("SELECT key, value_json FROM settings WHERE key NOT LIKE '%ApiKey'").all();

    removeApiKeys(database, saved);

    expect(findKeys()).toEqual([]);
    expect(database.prepare("SELECT key, value_json FROM settings").all()).toEqual(before);
    expect(new SqliteSettingsRepository(database).getDailyStudyGoal()).toBe(33);
    database.close();
    expect(findKeys()).toEqual([]);
    open();
  });

  it("stay when the protected file does not have them, and Sona does not start", () => {
    fill();
    for (const missing of [{ ...saved, openAi: null }, { ...saved, openRouter: null }]) {
      expect(() => removeApiKeys(database, missing)).toThrow("npm run web:setup");
    }
    const settings = new SqliteSettingsRepository(database);
    expect(settings.getOpenAiApiKey()).toBe(OPENAI);
    expect(settings.getOpenRouterApiKey()).toBe(OPENROUTER);
  });

  it("are cleaned at the next start when the first time stopped after the delete", () => {
    fill();
    const exec = vi.spyOn(database, "exec").mockImplementationOnce(() => {
      throw new Error("power cut");
    });
    expect(() => removeApiKeys(database, saved)).toThrow("power cut");
    exec.mockRestore();
    expect(findKeys()).not.toEqual([]);
    database.close();

    open();
    removeApiKeys(database, saved);
    expect(findKeys()).toEqual([]);
  });

  it("are removed again when a new copy brings them back, and otherwise nothing is done", () => {
    fill();
    removeApiKeys(database, saved);
    const exec = vi.spyOn(database, "exec");
    removeApiKeys(database, saved);
    expect(exec).not.toHaveBeenCalled();

    new SqliteSettingsRepository(database).setOpenAiApiKey(OPENAI);
    removeApiKeys(database, saved);
    expect(findKeys()).toEqual([]);
  });

  it("are removed from old error texts", async () => {
    const server = await createTestServer();
    try {
      const lesson = await server.post("content/createArticleFromPaste", { text: "안녕하세요.", difficulty: 1 });
      await server.post("reading/ensureBlockAudio", lesson.json().result.blocks[0].id);
      server.database.prepare("UPDATE block_audio_assets SET failure_reason = ?").run(`Incorrect API key: ${OPENAI}`);
      removeApiKeys(server.database, { openRouter: null, openAi: null });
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
    // What OpenAI and OpenRouter answer to a wrong key.
    const service = vi.fn(async () =>
      Response.json({ error: { message: `Incorrect API key provided: ${OPENAI}. ${OPENROUTER.slice(0, 12)}` } }, { status: 401 }),
    );
    vi.stubGlobal("fetch", service);
    const server = await createTestServer(undefined, undefined, {
      services: { getOpenAiApiKey: () => OPENAI, getOpenRouterApiKey: () => OPENROUTER },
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
        server.post("settings/validateOpenAiKey"),
        server.post("settings/validateOpenRouterKey"),
        server.post("settings/previewTtsVoice", { voice: "nova" }),
        server.post("settings/getStudyPreferences"),
        server.post("reading/ensureBlockAudio", word.blockId),
        server.post("reading/lookupWord", word),
        server.post("reading/explainGrammar", word),
        server.post("review/ensureSentenceAudio", { reviewCardId: card.reviewCardId }),
        server.post("content/generatePracticeSentences", { topic: "coffee", sentenceCount: 5, difficulty: 1 }),
      ]);

      expect(service.mock.calls.length).toBeGreaterThanOrEqual(8);
      expect(answers.map(({ statusCode }) => statusCode)).toEqual(answers.map(() => 200));
      expect(answers[0]!.json().result).toMatchObject({ ok: false, message: "OpenAI refused the API key." });
      expect(answers[1]!.json().result).toMatchObject({ ok: false, message: "OpenRouter refused the API key." });

      expect(log.length).toBeGreaterThan(5);
      const seen = answers.map(({ body }) => body).join() + log.join() + JSON.stringify(server.database.prepare("SELECT * FROM block_audio_assets").all());
      expect(seen).not.toContain("sk-or");
      expect(seen).not.toContain("sk-proj");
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
      selectedVoice: "nova",
      dailyGoal: 15,
      koreanLevel: "topik-i-core",
      maxLlmCallsPerSession: 12,
      annotationCacheDays: 14,
    };
    try {
      expect((await server.post("settings/saveStudyPreferences", input)).statusCode).toBe(200);
      for (const field of ["openAiApiKey", "openRouterApiKey"]) {
        expect((await server.post("settings/saveStudyPreferences", { ...input, [field]: OPENAI })).statusCode).toBe(400);
      }
      expect((await server.post("settings/setOpenAiApiKey", OPENAI)).statusCode).toBe(404);
      expect(JSON.stringify(server.database.prepare("SELECT * FROM settings").all())).not.toContain("sk-");
    } finally {
      await server.close();
    }
  });
});
