import { describe, expect, it } from "vitest";

import { ArticleContentService } from "../../packages/services/src/content/article-content-service.js";
import { GeneratedContentService } from "../../packages/services/src/content/generated-content-service.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { generateFallbackSpec } from "../../spikes/llm-fallback/src/generate-fallback-spec.js";
import { testContentActions } from "../setup/content-actions.js";

describe("offline and no-key feasibility", () => {
  it("keeps every fallback policy usable without credentials", async () => {
    const artifact = await generateFallbackSpec({ writeToDisk: false });

    expect(
      artifact.policies.every(
        (policy) =>
          policy.noKeyBehavior.includes("local-only") ||
          policy.noKeyBehavior.includes("local-only mode"),
      ),
    ).toBe(true);
  });

  it("keeps local article paste usable when generated practice has no API key", async () => {
    const database = createSqliteConnection({ databasePath: ":memory:" });
    runShellMigrations(database);
    const repository = new SqliteContentLibraryRepository(database);

    const actions = testContentActions({
      articleContentService: new ArticleContentService(),
      contentRepository: repository,
      generatedContentService: new GeneratedContentService(
        new ClaudeText(new Claude({ getKey: () => null }), "claude-sonnet-5-6"),
        { now: () => 1_713_660_000_000 },
      ),
    });

    const generationFailure = await actions.generatePracticeSentences({
      topic: "coffee shop",
      sentenceCount: 10,
      difficulty: 2,
    });

    expect(generationFailure).toEqual(
      expect.objectContaining({
        ok: false,
        reason: "provider-unavailable",
        message: "Sona has no key for Claude yet.",
      }),
    );

    const pasteSuccess = await actions.createArticleFromPaste({
      text: "서울의 늦은 오후에는 작은 카페마다 조용한 대화가 이어진다.",
      difficulty: 2,
    });

    expect(pasteSuccess).toMatchObject({ ok: true });
    expect(repository.listLibraryItems()).toHaveLength(1);
  });
});
