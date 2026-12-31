import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { hashSentenceContext } from "../../packages/data/src/sentence-hash.js";
import { AnnotationCacheService } from "../../packages/services/src/content/annotation-cache-service.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { CLAUDE_KEY, claudeAnswer, claudeFailure, pretendClaude } from "../setup/claude.js";

const MODEL = "claude-sonnet-5-6";
const OLD_MODEL = "openai/gpt-4o-mini";
const NOW = 1_700_100_000_000;
const DAY = 24 * 60 * 60 * 1000;
const SENTENCE = "저는 밥을 먹어요.";
const word = { blockId: "block-1", token: "먹어요", tokenIndex: 2, sentenceContext: SENTENCE };
const asEat = { canonicalCandidate: "먹다" };
const answer = {
  surface: "먹어요",
  meaning: "eat (new)",
  romanization: "meogeoyo",
  pattern: "-어요 statement",
  register: "Polite",
  sentence_translation: "I am eating rice.",
};
const withGrammar = { ...answer, grammarExplanation: "A new note." };

let database: ReturnType<typeof createSqliteConnection>;
let repository: SqliteContentLibraryRepository;

beforeEach(() => {
  database = createSqliteConnection({ databasePath: ":memory:" });
  runShellMigrations(database);
  repository = new SqliteContentLibraryRepository(database);
});
afterEach(() => database.close());

function save(grammarExplanation: string | null, modelId = OLD_MODEL, savedAt = NOW - DAY) {
  repository.saveAnnotationCacheEntry({
    id: "annotation-1",
    canonicalForm: "먹다",
    sentenceContextHash: hashSentenceContext(SENTENCE),
    surface: "먹어요",
    meaning: "to eat (old)",
    romanization: "meogeoyo",
    pattern: "-어요 statement",
    register: "Polite",
    sentenceTranslation: "I eat rice.",
    grammarExplanation,
    modelId,
    responseJson: "{}",
    createdAt: savedAt,
    refreshedAt: savedAt,
    staleAfter: savedAt + 30 * DAY,
    lastServedAt: savedAt,
    refreshState: "fresh",
  }, "en");
}

const saved = () =>
  repository.findAnnotationForLookup({
    language: "en",
    surface: "먹어요",
    canonicalForm: "먹다",
    sentenceContextHash: hashSentenceContext(SENTENCE),
  });

function setup(key: string | null, ...answers: Parameters<typeof pretendClaude>) {
  const claude = pretendClaude(...answers);
  const text = new ClaudeText(new Claude({ getKey: () => key, fetch: claude.fetch }), MODEL);
  return { ...claude, service: new AnnotationCacheService({ repository, provider: text, now: () => NOW }) };
}

describe("a saved explanation of the old model", () => {
  it("shows at once, and is new the next time", async () => {
    save(null);
    const { service, requests } = setup(CLAUDE_KEY, () => claudeAnswer(answer));

    expect(await service.lookupWord(word, asEat)).toMatchObject({ meaning: "to eat (old)", modelId: OLD_MODEL });
    await service.drainRefreshQueue();

    expect(await service.lookupWord(word, asEat)).toMatchObject({ meaning: "eat (new)", modelId: MODEL, cacheState: "fresh" });
    expect(saved()).toMatchObject({ id: "annotation-1", createdAt: NOW - DAY, refreshedAt: NOW });
    expect(requests).toHaveLength(1);
  });

  it.each(["lookupWord", "explainGrammar"] as const)("keeps its grammar explanation, by %s", async (method) => {
    save("An old note.");
    const { service, requests } = setup(CLAUDE_KEY, () => claudeAnswer(withGrammar));

    expect((await service[method](word, asEat)).grammarExplanation).toBe("An old note.");
    await service.drainRefreshQueue();

    expect(saved()).toMatchObject({ grammarExplanation: "A new note.", meaning: "eat (new)", modelId: MODEL });
    expect(requests).toHaveLength(1);
  });

  it("stays as it is when it cannot be made again, also without a key", async () => {
    save("An old note.");
    for (const { service } of [setup(null, () => claudeAnswer(withGrammar)), setup(CLAUDE_KEY, () => claudeFailure(529))]) {
      expect((await service.lookupWord(word, asEat)).meaning).toBe("to eat (old)");
      expect((await service.explainGrammar(word, asEat)).grammarExplanation).toBe("An old note.");
      await service.drainRefreshQueue();
      expect(saved()).toMatchObject({ meaning: "to eat (old)", grammarExplanation: "An old note.", modelId: OLD_MODEL, refreshState: "stale" });
    }
  });

  it.each([() => claudeAnswer(answer), () => claudeFailure(529)])(
    "does not lose the grammar that the learner asks for while it is made again",
    async (late) => {
      save(null);
      let send = () => {};
      const waiting = new Promise<Response>((resolve) => {
        send = () => resolve(late());
      });
      const { service } = setup(CLAUDE_KEY, () => waiting, () => claudeAnswer(withGrammar));

      await service.lookupWord(word, asEat);
      expect((await service.explainGrammar(word, asEat)).grammarExplanation).toBe("A new note.");
      send();
      await service.drainRefreshQueue();

      expect(saved()).toMatchObject({ grammarExplanation: "A new note.", modelId: MODEL, refreshState: "fresh" });
    },
  );

});

describe("a saved explanation of the model of now", () => {
  it.each(["lookupWord", "explainGrammar"] as const)("is never made again because it is old, by %s", async (method) => {
    save("An old note.", MODEL, NOW - 400 * DAY);
    const { service, requests } = setup(CLAUDE_KEY, () => claudeAnswer(withGrammar));

    expect(await service[method](word, asEat)).toMatchObject({ meaning: "to eat (old)", cacheState: "fresh" });
    await service.drainRefreshQueue();

    expect(requests).toHaveLength(0);
    expect(saved()).toMatchObject({ meaning: "to eat (old)", grammarExplanation: "An old note.", refreshedAt: NOW - 400 * DAY });
  });
});

describe("without a saved explanation", () => {
  it.each([
    ["Claude refused the key.", () => claudeFailure(401)],
    ["There is no credit left for Claude.", () => claudeFailure(402)],
    ["The monthly limit for Claude is reached.", () => claudeFailure(429, "", "enforced_spend_limit_reached")],
    ["Claude gets too many requests. Try again in a minute.", () => claudeFailure(429)],
    ["Claude does not answer. Try again later.", () => claudeFailure(529)],
    ["Claude could not give a good answer. Try again.", () => claudeAnswer("", "refusal")],
  ])("the learner gets the reason: %s", async (message, failure) => {
    const { service } = setup(CLAUDE_KEY, failure);
    await expect(service.lookupWord(word, asEat)).rejects.toThrow(message);
    await expect(service.explainGrammar(word, asEat)).rejects.toThrow(message);
    expect(saved()).toBeNull();
  });

  it("the same when only the grammar is missing, and the word stays", async () => {
    save(null, MODEL);
    const { service } = setup(null, () => claudeAnswer(withGrammar));
    await expect(service.explainGrammar(word, asEat)).rejects.toThrow("Sona has no key for Claude yet.");
    expect(saved()?.meaning).toBe("to eat (old)");
  });

  it("a mistake in Sona is not hidden behind a message", async () => {
    const provider = { id: "claude" as const, modelId: MODEL, lookupWord: vi.fn(), explainGrammar: vi.fn() };
    provider.lookupWord.mockRejectedValue(new TypeError("a mistake"));
    const service = new AnnotationCacheService({ repository, provider, now: () => NOW });
    await expect(service.lookupWord(word, asEat)).rejects.toThrow(TypeError);
  });
});
