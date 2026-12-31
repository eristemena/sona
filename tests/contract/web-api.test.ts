import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createWebSonaApi,
  errorStatus,
  SERVER_UNREACHABLE_MESSAGE,
} from "../../apps/renderer/lib/web-api.js";
import { audioUrl } from "../../apps/server/src/routes/audio.js";
import { MAX_ROUND_SIZE } from "../../packages/domain/src/settings/study-preferences.js";
import { createMeanings, goodAnswer } from "../setup/meanings.js";
import { createTestServer, HOST } from "../setup/web-server.js";

const SENTENCE = "오늘은 날씨가 좋아요.";

let server: Awaited<ReturnType<typeof createTestServer>>;
let systemIsLight = false;
let onSystemChange: (() => void) | null = null;

beforeEach(async () => {
  server = await createTestServer(undefined, undefined, { services: { getVoiceKey: () => "test" } });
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

/** The place in the last sentence is not kept: then the lesson is finished. */
const TWO_SENTENCES = `${SENTENCE} 내일도 좋아요.`;

async function saveLesson(api = createWebSonaApi(), text = SENTENCE) {
  const saved = await api.content.createArticleFromPaste({
    text,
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
  const queue = await api.review.getQueue("en");
  return queue.cards[0]!;
}

describe("web API: reading", () => {
  it("returns a playable address for a saved clip and serves ranges", async () => {
    const api = createWebSonaApi();
    const { id, blockId } = await saveLesson(api);
    const asset = await api.reading.ensureBlockAudio(blockId, "normal");
    expect(asset.state).toBe("ready");
    expect(asset.audioUrl).toMatch(/^\/audio\/[0-9a-f]{64}\.mp3$/);
    expect(asset).not.toHaveProperty("audioFilePath");

    const part = await server.inject({
      url: asset.audioUrl!,
      headers: { host: HOST, range: "bytes=2-4" },
    });
    expect(part.statusCode).toBe(206);
    const file = readFileSync(path.join(server.audioDirectory, path.basename(asset.audioUrl!)));
    expect([...part.rawPayload]).toEqual([...file.subarray(2, 5)]);

    const session = await api.reading.getReadingSession(id, "en");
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
    const { id, blockId } = await saveLesson(api, TWO_SENTENCES);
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

    const session = await api.reading.getReadingSession(id, "en");
    expect(session.progress.currentTimeMs).toBe(1200);
  });

  it("says when the server cannot be reached", async () => {
    vi.stubGlobal("fetch", () => Promise.reject(new TypeError("offline")));

    await expect(createWebSonaApi().review.getQueue("en")).rejects.toThrow(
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

  it("refuses to save a card that is gone, because its word was taken out of the lesson in another tab", async () => {
    const { front: { id: reviewCardId }, back: { provenance } } = await addCard();
    const api = createWebSonaApi();
    const save = (meaning: string) =>
      api.review.updateCardDetails({ reviewCardId, meaning, grammarPattern: null, grammarDetails: null });
    await expect(save("weather")).resolves.toMatchObject({ reviewCardId });
    // The same text again is a good save too.
    await expect(save("weather")).resolves.toMatchObject({ reviewCardId });
    expect((await api.review.getQueue("en")).cards[0]!.back.meaning).toBe("weather");

    await expect(
      api.content.updateContent({
        contentItemId: provenance.sourceContentItemId,
        acknowledgeReviewCardDeletion: true,
        blockOps: [{ op: "edit", blockId: provenance.sourceBlockId, korean: "우산이 없어요." }],
      }),
    ).resolves.toMatchObject({ ok: true });

    const error = await save("my new text").catch((reason: unknown) => reason);
    expect(errorStatus(error)).toBe(404);
    expect((error as Error).message).toBe("This card is not there any more.");
    expect((await api.review.getQueue("en")).cards).toEqual([]);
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

  it("asks before a change takes cards away, and counts all of them", async () => {
    const api = createWebSonaApi();
    const { id } = await saveLesson(api, TWO_SENTENCES);
    const blocks = await api.content.getContentBlocks(id);
    const [first, second] = blocks.map((block) => block.id);
    for (const [blockId, token] of [[first!, "오늘"], [second!, "내일도"]] as const) {
      await api.reading.addToDeck({ blockId, token, canonicalForm: token, sentenceContext: "-" });
    }
    const [lesson] = await api.content.listLibraryItems();
    const save = (acknowledgeReviewCardDeletion?: true) =>
      api.content.updateContent({
        contentItemId: id,
        blockOps: [
          { op: "delete", blockId: second! },
          { op: "edit", blockId: first!, korean: "새 문장." },
        ],
        expected: { title: lesson!.title, difficulty: lesson!.difficulty, sentences: blocks.map(({ korean }) => korean) },
        ...(acknowledgeReviewCardDeletion ? { acknowledgeReviewCardDeletion } : {}),
      });

    expect(await save()).toMatchObject({
      ok: false,
      reviewCardCount: 2,
      lostWords: ["오늘", "내일도"],
      message: "2 cards will be lost: 오늘, 내일도. Their words are not in the new lines.",
    });
    expect((await api.review.getQueue("en")).cards).toHaveLength(2);
    expect(await save(true)).toMatchObject({ ok: true });
    expect((await api.review.getQueue("en")).cards).toHaveLength(0);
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
    await expect(edit("두 번째 탭.")).resolves.toMatchObject({
      ok: false,
      message: "This lesson was deleted. Copy your new text, then reload the page.",
    });
    await expect(api.content.deleteContent(id)).rejects.toThrow(
      "This lesson was already deleted.",
    );
    await expect(api.reading.getReadingSession(id, "en")).rejects.toThrow(
      "That item was not found. Reload the page.",
    );
  });

  it("saves nothing for a web page that is not on the public Internet", async () => {
    const api = createWebSonaApi();
    await expect(
      api.content.createArticleFromUrl({ url: "http://127.0.0.1/lesson", difficulty: 1 }),
    ).resolves.toMatchObject({ ok: false, reason: "scrape-failed" });
    expect(await api.content.listLibraryItems()).toEqual([]);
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
      services: { getVoiceKey: () => "secret-value" },
    });
    vi.stubGlobal("fetch", server.fetch);
    const api = createWebSonaApi();
    const snapshot = await api.settings.getStudyPreferences();
    await api.settings.saveStudyPreferences({
      roundSize: 15,
      koreanLevel: "topik-i-core",
    });

    expect((await server.post("settings/getStudyPreferences")).body).not.toContain("secret-value");
    expect(snapshot.voiceKeyStatus.configured).toBe(true);
    expect(snapshot.textKeyStatus.configured).toBe(false);
    expect((await api.settings.getStudyPreferences()).roundSize).toBe(15);
  });

  it("keeps the choices of the reading page, one at a time", async () => {
    const api = createWebSonaApi();
    const { id } = await saveLesson(api);
    expect(await api.reading.getReadingSession(id, "en")).toMatchObject({ squares: true, keepPlaying: true });

    await api.settings.saveReadingPreferences({ squares: false });
    await api.settings.saveReadingPreferences({ keepPlaying: false });
    expect(await api.reading.getReadingSession(id, "en")).toMatchObject({ squares: false, keepPlaying: false });

    // The other settings do not change them, and they do not change the others.
    await api.settings.saveStudyPreferences({ roundSize: 15, koreanLevel: "topik-i-core" });
    await api.settings.saveReadingPreferences({ squares: true });
    expect(await api.settings.getStudyPreferences()).toMatchObject({ squares: true, keepPlaying: false, roundSize: 15 });
    expect(await api.settings.saveReadingPreferences({ keepPlaying: "repeat" })).toMatchObject({ keepPlaying: "repeat" });
    expect(await api.reading.getReadingSession(id, "en")).toMatchObject({ keepPlaying: "repeat" });
    expect((await server.post("settings/saveReadingPreferences", { keepPlaying: "always" })).statusCode).toBe(400);
    expect((await server.post("settings/saveReadingPreferences", { squares: "no" })).statusCode).toBe(400);
    expect((await server.post("settings/saveReadingPreferences", { other: true })).statusCode).toBe(400);
  });

  it("keeps the study settings inside their limits", async () => {
    const api = createWebSonaApi();
    const save = (roundSize: number, koreanLevel = "topik-i-core") => api.settings.saveStudyPreferences({ roundSize, koreanLevel });

    expect(await save(0)).toMatchObject({ roundSize: 1 });
    expect(await save(1_000)).toMatchObject({ roundSize: MAX_ROUND_SIZE });
    await expect(save(5, "")).rejects.toThrow();
    expect(await api.settings.getStudyPreferences()).toMatchObject({ roundSize: MAX_ROUND_SIZE, koreanLevel: "topik-i-core" });
  });

  it("takes the study settings of an open page from before, with its days for word answers, and does not use the days", async () => {
    const key = "study.annotationCacheDays";
    const days = () => server.database.prepare("SELECT value_json FROM settings WHERE key = ?").pluck().get(key);
    server.database.prepare("INSERT INTO settings VALUES (?, ?, ?)").run(key, '{"value":14,"updatedAt":1}', "2026-04-24");
    const answer = await server.post("settings/saveStudyPreferences", { roundSize: 15, koreanLevel: "topik-ii-core", annotationCacheDays: 60 });
    expect(answer.statusCode).toBe(200);
    const snapshot = await createWebSonaApi().settings.getStudyPreferences();
    expect(snapshot).toMatchObject({ roundSize: 15, koreanLevel: "topik-ii-core" });
    expect(snapshot).not.toHaveProperty("annotationCacheDays");
    // The version before still finds its number.
    expect(days()).toBe('{"value":14,"updatedAt":1}');
  });

  it("clears the saved word answers", async () => {
    expect(await createWebSonaApi().settings.clearAnnotationCache()).toEqual({ removedEntries: 0 });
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
    // Accepted too: it only fails because there is no key.
    await expect(
      api.reading.explainGrammar({
        blockId,
        token: "날씨가",
        tokenIndex: 1,
        sentenceContext: SENTENCE,
        canonicalForm: "날씨",
      }),
    ).rejects.toThrow("Sona has no key for Claude yet.");
  });

  it("still knows the name from before for the English of a line, for a page that is open during a deploy", async () => {
    const { blockId } = await saveLesson();
    server.database
      .prepare("INSERT INTO line_english (block_id, korean, english, model_id, created_at) VALUES (?, ?, 'It is nice.', 'm', 1)")
      .run(blockId, SENTENCE);
    const { result } = (await server.post("reading/ensureLineEnglish", blockId)).json();
    expect(result).toEqual([{ blockId, korean: SENTENCE, english: "It is nice." }]);
  });

  it("gets a round of lines to build, and a clip in the other speed", async () => {
    const api = createWebSonaApi();
    const { blockId } = await saveLesson(api);
    await api.reading.ensureBlockAudio(blockId, "slow");
    await api.reading.flushExposureLog({ entries: [{ blockId, token: "날씨가", seenAt: 1 }] });

    const round = await api.listen.getRound({ without: [] });
    expect(round).toMatchObject({ speed: "slow", more: 0, lines: [{ blockId, korean: SENTENCE, translation: null }] });
    const clip = await api.listen.ensureClip({ blockId, korean: SENTENCE, speed: "normal" });
    expect(clip).toMatchObject({ state: "ready", audioUrl: expect.stringMatching(/^\/audio\//) });
    expect(clip.audioUrl).not.toBe(round.lines[0]!.clip.audioUrl);
    expect((await api.listen.getRound({ without: [blockId] })).lines).toEqual([]);
  });

  it("gets a round of meanings to build, and knows when a line is gone", async () => {
    const api = createWebSonaApi();
    expect(await api.build.getRound({ without: [], language: "id" })).toEqual({
      id: null,
      place: 0,
      answer: null,
      speed: "slow",
      language: "id",
      lines: [],
      more: 0,
      isNothingGood: false,
    });
    const line = { id: "gone", pieces: [{ kind: "word" as const, text: "역" }], form: null };
    expect(await api.build.nextPiece(line)).toEqual({ kind: "changed" });
    expect(await api.build.check(line)).toEqual({ kind: "changed" });
    expect(await api.build.check({ ...line, round: "gone" })).toEqual({ kind: "changed" });
    expect(await api.build.goTo({ round: "gone", line: null })).toBeNull();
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

describe("web API: how a line is built", () => {
  let meanings: Awaited<ReturnType<typeof createMeanings>>;
  beforeEach(async () => {
    meanings = await createMeanings();
    vi.stubGlobal("fetch", meanings.fetch);
  });
  afterEach(() => meanings.close());

  it("gives a breakdown, and the lesson has it the next time, only in its language", async () => {
    const api = createWebSonaApi();
    const { blockIds, id } = meanings.lesson(["비가 와요."]);
    const answer = await api.reading.ensureBreakdown(blockIds[0]!, "id", false);
    expect(answer).toMatchObject({ kind: "breakdown", korean: "비가 와요.", breakdown: { rows: expect.any(Array) } });
    const { breakdown } = answer as Extract<typeof answer, { kind: "breakdown" }>;
    expect((await api.reading.getReadingSession(id, "id")).blocks[0]!.breakdown).toEqual(breakdown);
    expect((await api.reading.getReadingSession(id, "en")).blocks[0]!.breakdown).toBeUndefined();
  });

  it("says when there is nothing to break down, too much, or no such line", async () => {
    meanings.answerWith((asked) =>
      asked.kind === "breakdown" ? { good: false, words: [], verbs: [], rows: [], note: "", exercise: false } : goodAnswer(asked),
    );
    const api = createWebSonaApi();
    const long = Array.from({ length: 31 }, (_, index) => `낱말${index}`).join(" ");
    const { blockIds, id } = meanings.lesson(["음, 그러니까...", long]);
    expect(await api.reading.ensureBreakdown(blockIds[0]!, "id", false)).toMatchObject({ kind: "nothing" });
    expect((await api.reading.getReadingSession(id, "id")).blocks[0]!.breakdown).toBe("nothing");
    expect(await api.reading.ensureBreakdown(blockIds[1]!, "id", false)).toEqual({ kind: "too-long" });
    expect(await api.reading.ensureBreakdown("gone", "id", false)).toEqual({ kind: "changed" });
  });

  it("refuses a missing or a wrong field, and asks for the login", async () => {
    const good = { blockId: meanings.lesson(["비가 와요."]).blockIds[0]!, language: "id", again: false };
    for (const wrong of [
      undefined,
      good.blockId,
      { ...good, blockId: undefined },
      { ...good, language: undefined },
      { ...good, again: undefined },
      { ...good, blockId: 1 },
      { ...good, language: "ko" },
      { ...good, again: "yes" },
    ]) {
      expect((await meanings.post("reading/ensureBreakdown", wrong)).statusCode, JSON.stringify(wrong)).toBe(400);
    }
    meanings.database.prepare("DELETE FROM web_sessions").run();
    expect((await meanings.post("reading/ensureBreakdown", good)).statusCode).toBe(401);
    expect(meanings.requests).toEqual([]);
  });

  it("\"Listen and build\" gets none of it", async () => {
    const api = createWebSonaApi();
    const { blockIds } = meanings.lesson([SENTENCE]);
    await api.reading.ensureBreakdown(blockIds[0]!, "en", false);
    await api.reading.ensureBlockAudio(blockIds[0]!, "slow");
    await api.reading.flushExposureLog({ entries: [{ blockId: blockIds[0]!, token: "날씨가", seenAt: 1 }] });
    const { lines } = await api.listen.getRound({ without: [] });
    expect(lines).toHaveLength(1);
    expect(lines[0]).not.toHaveProperty("breakdown");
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
    const { id, blockId } = await saveLesson(api, TWO_SENTENCES);
    const progress = { contentItemId: id, activeBlockId: blockId, playbackState: "paused", currentTimeMs: 900, playbackRate: 1, highlightedTokenIndex: null } as const;
    events.addEventListener("pagehide", () => void api.reading.saveReadingProgress(progress));

    await api.account!.logOut();

    expect(sent.slice(-2)).toEqual(["/api/reading/saveReadingProgress", "/api/logout"]);
    expect(server.services.contentRepository.getReadingSession(id).progress).toMatchObject({ currentTimeMs: 900 });
    expect(replace).toHaveBeenCalledWith("/login");
    await expect(api.settings.getThemePreference()).rejects.toThrow("Log in to Sona first.");
  });
});
