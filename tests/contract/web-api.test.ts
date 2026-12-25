import { writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createWebSonaApi,
  SERVER_UNREACHABLE_MESSAGE,
} from "../../apps/renderer/lib/web-api.js";
import { audioUrl } from "../../apps/server/src/routes/audio.js";
import { buildContentAddressedAudioFileName } from "../../packages/services/src/content/audio-file-cache.js";
import { createTestServer, HOST } from "../setup/web-server.js";

const SENTENCE = "오늘은 날씨가 좋아요.";

let server: Awaited<ReturnType<typeof createTestServer>>;
let systemIsLight = false;
let onSystemChange: (() => void) | null = null;

beforeEach(async () => {
  server = await createTestServer();
  systemIsLight = false;
  vi.stubGlobal("fetch", server.fetch);
  vi.stubGlobal("window", {
    matchMedia: () => ({
      matches: systemIsLight,
      addEventListener: (_type: string, listener: () => void) => {
        onSystemChange = listener;
      },
      removeEventListener: () => {
        onSystemChange = null;
      },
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

    const part = await server.inject({
      url: asset.audioUrl!,
      headers: { host: HOST, range: "bytes=2-4" },
    });
    expect(part.statusCode).toBe(206);
    expect(part.body).toBe("234");

    const session = await api.reading.getReadingSession(id);
    expect(session.blocks).toHaveLength(1);
  });

  it("plays old desktop clips, which have long names with signs like %3A", async () => {
    const name = `article:article-paste%3A1777026981390:1777026981390:2-${"c".repeat(64)}.mp3`;
    writeFileSync(path.join(server.audioDirectory, name), "a sound");

    const response = await server.inject({ url: audioUrl(name), headers: { host: HOST } });
    expect(response.statusCode).toBe(200);
    expect(response.body).toBe("a sound");
  });

  it("does not serve files outside the audio folder", async () => {
    writeFileSync(path.join(server.directory, "secret.mp3"), "secret");

    for (const url of [
      "/audio/..%2Fsecret.mp3",
      "/audio/%2E%2E%2Fsecret.mp3",
      "/audio/%252E%252E%252Fsecret.mp3",
      "/audio/x%252F..%252F..%252Fsecret.mp3",
      "/audio/..%2Fsona.db",
      "/audio/sona.db",
    ]) {
      const response = await server.inject({ url, headers: { host: HOST } });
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

  it("keeps a lesson that has review cards, and says why", async () => {
    await addCard();
    const api = createWebSonaApi();
    const [lesson] = await api.content.listLibraryItems();

    await expect(api.content.deleteContent(lesson!.id)).rejects.toThrow(
      "This lesson has review cards, so it cannot be deleted.",
    );
    await expect(api.content.listLibraryItems()).resolves.toHaveLength(1);
  });

  it("tells the second tab when a lesson was changed or deleted", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);
    const [lesson] = await api.content.listLibraryItems();
    const edit = (korean: string) =>
      api.content.updateContent({
        contentItemId: id,
        blockOps: [{ op: "edit", blockId, korean }],
        expected: {
          title: lesson!.title,
          difficulty: lesson!.difficulty,
          sentences: [SENTENCE],
        },
      });

    await expect(edit("첫 번째 탭.")).resolves.toMatchObject({ ok: true });
    await expect(edit("두 번째 탭.")).resolves.toMatchObject({
      ok: false,
      message: expect.stringContaining("changed in another tab"),
    });
    const blocks = await api.content.getContentBlocks(id);
    expect(blocks.map((block) => block.korean)).toEqual(["첫 번째 탭."]);

    await api.content.deleteContent(id);
    await expect(edit("두 번째 탭.")).resolves.toMatchObject({ ok: false });
    await expect(api.content.deleteContent(id)).rejects.toThrow(
      "This lesson was already deleted.",
    );
    await expect(api.reading.getReadingSession(id)).rejects.toThrow(
      "That item was not found. Reload the page.",
    );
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
    await server.close();
    server = await createTestServer(undefined, undefined, {
      services: { getOpenAiApiKey: () => "sk-secret-value" },
    });
    vi.stubGlobal("fetch", server.fetch);
    const api = createWebSonaApi();
    const snapshot = await api.settings.getStudyPreferences();
    await api.settings.saveStudyPreferences({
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
    expect(snapshot.openRouterKeyStatus.configured).toBe(false);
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

  it("changes with the computer while the page is open", async () => {
    const api = createWebSonaApi();
    const seen: string[] = [];
    const stop = api.settings.subscribeThemeChanges(({ resolvedTheme }) =>
      seen.push(resolvedTheme),
    );

    systemIsLight = true;
    onSystemChange?.();
    await vi.waitFor(() => expect(seen).toEqual(["light"]));

    stop();
    expect(onSystemChange).toBeNull();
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

describe("web API: login", () => {
  const replace = vi.fn();
  const sent: string[] = [];
  let events: EventTarget;

  beforeEach(() => {
    replace.mockClear();
    sent.length = 0;
    events = new EventTarget();
    Object.assign(window, {
      location: { replace },
      dispatchEvent: (event: Event) => events.dispatchEvent(event),
    });
    vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
      sent.push(url);
      return server.fetch(url, init);
    });
  });

  it("opens the login page when the login has ended, and does not say it saved", async () => {
    server.database.prepare("DELETE FROM web_sessions").run();
    const result = createWebSonaApi().content.createArticleFromPaste({ text: SENTENCE, difficulty: 1 });

    await expect(result).rejects.toThrow("Log in to Sona first.");
    expect(replace).toHaveBeenCalledWith("/login");
    expect(server.services.contentRepository.listLibraryItems()).toEqual([]);
  });

  it("saves the open lesson before it logs out", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);
    const progress = { contentItemId: id, activeBlockId: blockId, playbackState: "paused", currentTimeMs: 900, playbackRate: 1, highlightedTokenIndex: null } as const;
    events.addEventListener("pagehide", () => void api.reading.saveReadingProgress(progress));

    await api.account!.logOut();

    expect(sent.slice(-2)).toEqual(["/api/reading/saveReadingProgress", "/api/logout"]);
    expect(server.services.contentRepository.getReadingSession(id).progress).toMatchObject({ currentTimeMs: 900 });
    expect(replace).toHaveBeenCalledWith("/login");
    await expect(api.settings.getThemePreference()).rejects.toThrow("Log in to Sona first.");
  });
});
