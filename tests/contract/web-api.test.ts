import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createWebSonaApi,
  SERVER_UNREACHABLE_MESSAGE,
} from "../../apps/renderer/lib/web-api.js";
import { buildContentAddressedAudioFileName } from "../../packages/services/src/content/audio-file-cache.js";
import { createTestServer, HOST } from "../setup/web-server.js";

const SENTENCE = "오늘은 날씨가 좋아요.";

let server: Awaited<ReturnType<typeof createTestServer>>;
let systemIsLight = false;

beforeEach(async () => {
  server = await createTestServer();
  systemIsLight = false;
  vi.stubGlobal("fetch", server.fetch);
  vi.stubGlobal("window", {
    matchMedia: () => ({
      matches: systemIsLight,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }),
  });
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await server.close();
});

async function saveLesson(api = createWebSonaApi()) {
  const saved = await api.content.createArticleFromPaste({
    text: SENTENCE,
    difficulty: 1,
  });
  if (!saved.ok) {
    throw new Error(saved.message);
  }
  return { id: saved.item.id, blockId: saved.blocks[0]!.id };
}

async function addCard() {
  const api = createWebSonaApi();
  const { blockId } = await saveLesson(api);
  await api.reading.addToDeck({
    blockId,
    token: "날씨가",
    canonicalForm: "날씨",
    sentenceContext: SENTENCE,
  });
  const queue = await api.review.getQueue();
  return queue.cards[0]!;
}

describe("web API: reading", () => {
  it("returns a playable address for a saved clip and serves ranges", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);
    const name = buildContentAddressedAudioFileName(
      SENTENCE,
      "gpt-4o-mini-tts",
      "standard",
      "alloy",
    );
    writeFileSync(path.join(server.audioDirectory, name), "0123456789");

    const asset = await api.reading.ensureBlockAudio(blockId);
    expect(asset.state).toBe("ready");
    expect(asset.audioUrl).toBe(`/audio/${name}`);
    expect(asset).not.toHaveProperty("audioFilePath");

    const part = await server.app.inject({
      url: asset.audioUrl!,
      headers: { host: HOST, range: "bytes=2-4" },
    });
    expect(part.statusCode).toBe(206);
    expect(part.body).toBe("234");

    const session = await api.reading.getReadingSession(id);
    expect(session.blocks).toHaveLength(1);
  });

  it("does not serve files outside the audio folder", async () => {
    writeFileSync(path.join(server.directory, "secret.mp3"), "secret");

    for (const url of [
      "/audio/..%2Fsecret.mp3",
      "/audio/%2E%2E%2Fsecret.mp3",
      "/audio/..%2Fsona.db",
      "/audio/sona.db",
    ]) {
      const response = await server.app.inject({ url, headers: { host: HOST } });
      expect(response.statusCode, url).toBe(404);
    }
  });

  it("keeps reading progress after a restart", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);
    await api.reading.saveReadingProgress({
      contentItemId: id,
      activeBlockId: blockId,
      playbackState: "paused",
      playbackRate: 0.9,
      currentTimeMs: 1200,
      highlightedTokenIndex: 1,
    });

    await server.close(true);
    server = await createTestServer(server.directory);
    vi.stubGlobal("fetch", server.fetch);

    const session = await api.reading.getReadingSession(id);
    expect(session.progress.currentTimeMs).toBe(1200);
  });

  it("says when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));

    await expect(createWebSonaApi().review.getQueue()).rejects.toThrow(
      SERVER_UNREACHABLE_MESSAGE,
    );
  });
});

describe("web API: review", () => {
  it("saves one rating and refuses the same card from a second tab", async () => {
    const card = await addCard();
    const api = createWebSonaApi();
    const rating = {
      reviewCardId: card.front.id,
      rating: "good" as const,
      expectedDueAt: card.front.dueAt,
    };

    await api.review.submitRating(rating);
    await expect(api.review.submitRating(rating)).rejects.toThrow(
      "This card was already reviewed.",
    );

    const events = server.database
      .prepare("SELECT count(*) AS n FROM review_events")
      .get() as { n: number };
    expect(events.n).toBe(1);
  });
});

describe("web API: content", () => {
  const srt = "1\n00:00:01,000 --> 00:00:02,000\n안녕하세요.\n";

  it("imports, edits and deletes a subtitle lesson", async () => {
    const api = createWebSonaApi();
    const saved = await api.content.importSrt({
      fileName: "drama.srt",
      fileContent: srt,
      difficulty: 1,
    });
    if (!saved.ok) {
      throw new Error(saved.message);
    }

    const updated = await api.content.updateContent({
      contentItemId: saved.item.id,
      title: "New title",
      blockOps: [
        { op: "edit", blockId: saved.blocks[0]!.id, korean: "반가워요." },
      ],
    });
    expect(updated.ok).toBe(true);

    await api.content.deleteContent(saved.item.id);
    await expect(api.content.listLibraryItems()).resolves.toEqual([]);
  });

  it("saves nothing for a file that is not a subtitle file", async () => {
    const api = createWebSonaApi();
    const result = await api.content.importSrt({
      fileName: "notes.txt",
      fileContent: srt,
      difficulty: 1,
    });

    expect(result).toMatchObject({ ok: false, reason: "invalid-input" });
    await expect(api.content.listLibraryItems()).resolves.toEqual([]);
  });

  it("says when generated sentences are not set up", async () => {
    const result = await createWebSonaApi().content.generatePracticeSentences({
      topic: "coffee",
      sentenceCount: 10,
      difficulty: 1,
    });

    expect(result).toMatchObject({ ok: false, reason: "provider-unavailable" });
  });
});

describe("web API: settings", () => {
  it("never sends a saved key back", async () => {
    const api = createWebSonaApi();
    await api.settings.setOpenAiApiKey("sk-secret-value");
    const snapshot = await api.settings.getStudyPreferences();
    await api.settings.saveStudyPreferences({
      openRouterApiKey: "or-secret-value",
      selectedVoice: "nova",
      dailyGoal: 15,
      koreanLevel: "topik-i-core",
      maxLlmCallsPerSession: 12,
      annotationCacheDays: 14,
    });

    for (const method of [
      "settings/getStudyPreferences",
      "settings/getOpenAiApiKeyStatus",
    ]) {
      expect((await server.post(method)).body).not.toContain("secret-value");
    }
    expect(snapshot.openAiKeyStatus.configured).toBe(true);
    expect((await api.settings.getStudyPreferences()).dailyGoal).toBe(15);
  });

  it("follows the browser theme while the choice is system", async () => {
    const api = createWebSonaApi();
    systemIsLight = true;

    expect((await api.shell.getBootstrapState()).resolvedTheme).toBe("light");
    expect((await api.settings.setThemePreference("dark")).resolvedTheme).toBe(
      "dark",
    );
    expect((await api.shell.getBootstrapState()).resolvedTheme).toBe("dark");
  });
});

describe("web API: every other screen action", () => {
  it("accepts each playback state", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);

    for (const playbackState of [
      "idle",
      "buffering",
      "playing",
      "paused",
      "ended",
    ] as const) {
      // A refused request throws, so finishing is the check.
      await api.reading.saveReadingProgress({
          contentItemId: id,
          activeBlockId: blockId,
          playbackState,
          playbackRate: 1,
          currentTimeMs: 0,
          highlightedTokenIndex: null,
        });
    }

    await api.reading.flushExposureLog({
      entries: [{ blockId, token: "날씨", seenAt: 1 }],
    });
    await api.reading.explainGrammar({
      blockId,
      token: "날씨가",
      tokenIndex: 1,
      sentenceContext: SENTENCE,
      canonicalForm: "날씨",
    });
  });

  it("edits a card, marks and clears a known word, and seeds words", async () => {
    const card = await addCard();
    const api = createWebSonaApi();

    await api.review.updateCardDetails({
      reviewCardId: card.front.id,
      meaning: "weather",
      grammarPattern: null,
      grammarDetails: null,
    });
    await api.review.markKnownWord({
      canonicalForm: card.front.canonicalForm,
      surface: card.front.surface,
      source: "manual",
      sourceDetail: "Marked from review.",
      reviewCardId: card.front.id,
    });
    await api.review.clearKnownWord({
      canonicalForm: card.front.canonicalForm,
      reviewCardId: card.front.id,
    });
    await api.review.getKnownWordOnboardingStatus();
    const seeded = await api.review.completeKnownWordOnboarding({
      seedPackId: "topik-i-core",
      selectedWords: [{ canonicalForm: "학교", surface: "학교" }],
    });

    expect(seeded.insertedCount).toBe(1);
  });
});
