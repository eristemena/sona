import { describe, expect, it } from "vitest";

import { GeneratedContentService } from "../../packages/services/src/content/generated-content-service.js";
import { Claude } from "../../packages/services/src/providers/claude.js";
import { ClaudeText } from "../../packages/services/src/providers/claude-text.js";
import { createSqliteConnection } from "../../packages/data/src/sqlite/connection.js";
import { SqliteContentLibraryRepository } from "../../packages/data/src/sqlite/content-library-repository.js";
import { runShellMigrations } from "../../packages/data/src/sqlite/migrations/run-migrations.js";
import { createLocalOnlyBehavior } from "../../packages/domain/src/fallback/local-only-behavior.js";
import { generateFallbackSpec } from "../../spikes/llm-fallback/src/generate-fallback-spec.js";
import { testContentActions } from "../setup/content-actions.js";

describe("provider fallback no-key behavior", () => {
  it("keeps the session in local-only mode when no credentials are configured", async () => {
    const localOnly = createLocalOnlyBehavior("annotation-help");
    const artifact = await generateFallbackSpec({ writeToDisk: false });

    expect(localOnly.providerType).toBe("none");
    expect(localOnly.noKeyBehavior).toContain("local-only");
    expect(
      artifact.policies.every((policy) => policy.noKeyBehavior.length > 0),
    ).toBe(true);
  });

  it("returns provider-unavailable for generated practice when no Claude key is configured", async () => {
    const database = createSqliteConnection({ databasePath: ":memory:" });
    runShellMigrations(database);
    const repository = new SqliteContentLibraryRepository(database);

    const actions = testContentActions({
      contentRepository: repository,
      generatedContentService: new GeneratedContentService(
        new ClaudeText(new Claude({ getKey: () => null }), "claude-sonnet-5-6"),
        { now: () => 1_713_670_000_000 },
      ),
    });

    const result = await actions.generatePracticeSentences({
      topic: "coffee shop",
      sentenceCount: 10,
      difficulty: 2,
    });

    expect(result).toEqual(
      expect.objectContaining({
        ok: false,
        reason: "provider-unavailable",
        message: "Sona has no key for Claude yet.",
      }),
    );
    expect(repository.listLibraryItems()).toEqual([]);
  });
});
