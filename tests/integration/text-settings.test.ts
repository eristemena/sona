import { describe, expect, it } from "vitest";

import { Claude } from "../../packages/services/src/providers/claude.js";
import { TextSettingsService } from "../../packages/services/src/providers/text-settings-service.js";
import { CLAUDE_KEY, claudeFailure, pretendClaude } from "../setup/claude.js";

const MODEL = "claude-sonnet-5-6";

function setup(key: string | null, answer: () => Response) {
  const claude = pretendClaude(answer);
  return { ...claude, service: new TextSettingsService(new Claude({ getKey: () => key, fetch: claude.fetch }), MODEL) };
}

describe("the test of the Claude key", () => {
  it("asks for the model of Sona, which is free, and remembers the result", async () => {
    const { service, requests } = setup(CLAUDE_KEY, () => Response.json({ id: MODEL, type: "model" }));
    expect(service.getProviderKeyStatus()).toEqual({ configured: true, lastValidatedAt: null, lastValidationState: "idle" });

    const result = await service.validateStoredKey();
    expect(result).toMatchObject({ ok: true, message: "The key for Claude works." });
    expect(requests).toMatchObject([{ url: `https://api.anthropic.com/v1/models/${MODEL}`, body: null }]);
    expect(service.getProviderKeyStatus()).toEqual({
      configured: true,
      lastValidatedAt: result.checkedAt,
      lastValidationState: "success",
    });
  });

  it("says why it failed", async () => {
    const { service } = setup(CLAUDE_KEY, () => claudeFailure(401));
    expect(await service.validateStoredKey()).toMatchObject({ ok: false, message: "Claude refused the key." });
    expect(service.getProviderKeyStatus().lastValidationState).toBe("failed");
  });

  it("sends nothing without a key", async () => {
    const { service, requests } = setup(null, () => claudeFailure(401));
    expect(await service.validateStoredKey()).toMatchObject({ ok: false, message: "Sona has no key for Claude yet." });
    expect(requests).toEqual([]);
    expect(service.getProviderKeyStatus()).toEqual({ configured: false, lastValidatedAt: null, lastValidationState: "idle" });
  });
});
