import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

import { afterEach, describe, expect, it, vi } from "vitest";

import { createPaidLimit } from "../../packages/services/src/limits/paid-limit.js";
import { Claude, type ClaudeOptions } from "../../packages/services/src/providers/claude.js";
import { CLAUDE_KEY, claudeAnswer, claudeFailure, pretendClaude } from "../setup/claude.js";

const MODEL = "claude-haiku-5-5";
const question = { model: MODEL, system: "system", user: "user", schema: { type: "object" }, maxTokens: 500 };
const create = (options: Partial<ClaudeOptions>) => new Claude({ getKey: () => CLAUDE_KEY, ...options });

let server: Server | undefined;
afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
  vi.unstubAllEnvs();
});

describe("one request to Claude", () => {
  it("asks once, with the key, the form and the lowest thinking level", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "another-key");
    vi.stubEnv("ANTHROPIC_BASE_URL", "https://example.com");
    const claude = pretendClaude(() => claudeAnswer({ word: "봄" }));
    const onUsage = vi.fn();

    expect(await create({ fetch: claude.fetch, onUsage }).ask(question)).toEqual({ word: "봄" });

    expect(claude.requests).toHaveLength(1);
    const [{ url, headers, body }] = claude.requests as [(typeof claude.requests)[0]];
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect([...headers.values()].join(" ")).toContain(CLAUDE_KEY);
    expect([...headers.values()].join(" ")).not.toContain("another-key");
    expect(body).toEqual({
      model: MODEL,
      max_tokens: 500,
      system: "system",
      messages: [{ role: "user", content: "user" }],
      output_config: { effort: "low", format: { type: "json_schema", schema: { type: "object" } } },
    });
    expect(onUsage).toHaveBeenCalledWith(expect.objectContaining({ input_tokens: 100, output_tokens: 50 }));
  });

  it.each([
    ["key refused", () => claudeFailure(401), "Claude refused the key."],
    ["key not allowed", () => claudeFailure(403), "Claude refused the key."],
    ["no credit", () => claudeFailure(402), "There is no credit left for Claude."],
    [
      "no credit, with the other status",
      () => claudeFailure(400, "Your credit balance is too low to access the Anthropic API."),
      "There is no credit left for Claude.",
    ],
    [
      "the owner's limit",
      () => claudeFailure(400, "You have reached your specified workspace API usage limits. ..."),
      "The monthly limit for Claude is reached.",
    ],
    [
      "the limit of the account",
      () => claudeFailure(429, "...", "enforced_spend_limit_reached"),
      "The monthly limit for Claude is reached.",
    ],
    ["too many", () => claudeFailure(429), "Claude gets too many requests. Try again in a minute."],
    ["a fault", () => claudeFailure(500), "Claude does not answer. Try again later."],
    ["too busy", () => claudeFailure(529), "Claude does not answer. Try again later."],
    [
      "no connection",
      () => Promise.reject(new TypeError(`fetch failed ${CLAUDE_KEY}`)),
      "Claude does not answer. Try again later.",
    ],
    ["a wrong request", () => claudeFailure(400), "Claude could not give a good answer. Try again."],
    ["refused to write", () => claudeAnswer({ word: "봄" }, "refusal"), "Claude could not give a good answer. Try again."],
    ["cut off", () => claudeAnswer('{"word":"봄', "max_tokens"), "Claude could not give a good answer. Try again."],
    ["wrong form", () => claudeAnswer({}, "schema_enforcement_failed"), "Claude could not give a good answer. Try again."],
    ["not JSON", () => claudeAnswer("Sure! Here it is."), "Claude could not give a good answer. Try again."],
    ["a list", () => claudeAnswer([1]), "Claude could not give a good answer. Try again."],
  ])("says why there is no answer, and does not repeat: %s", async (_name, answer, message) => {
    const claude = pretendClaude(answer);
    const countPaidCall = vi.fn();
    const said = ["log", "info", "warn", "error", "debug"] as const;
    const logs = said.map((name) => vi.spyOn(console, name).mockImplementation(() => {}));

    const failure = await create({ fetch: claude.fetch, countPaidCall })
      .ask(question)
      .catch((error: unknown) => error as Error);

    expect((failure as Error).message).toBe(message);
    expect((failure as Error).stack).not.toContain(CLAUDE_KEY);
    expect((failure as Error).cause).toBeUndefined();
    expect(claude.requests).toHaveLength(1);
    expect(countPaidCall).toHaveBeenCalledTimes(1);
    for (const log of logs) expect(log).not.toHaveBeenCalled();
  });

  it("stops in time, also when the answer stops halfway", async () => {
    let path = "";
    server = createServer((request, response) => {
      if (request.url === "/halfway") {
        response.writeHead(200, { "content-type": "application/json" });
        response.write('{"id":"msg_');
      }
    }).listen(0, "127.0.0.1");
    await new Promise((resolve) => server!.once("listening", resolve));
    const { port } = server.address() as AddressInfo;
    const local = ((_url: string, init: RequestInit) =>
      fetch(`http://127.0.0.1:${port}${path}`, init)) as unknown as typeof fetch;

    for (path of ["/silent", "/halfway"]) {
      const start = Date.now();
      await expect(create({ fetch: local, limitMs: 200 }).ask(question)).rejects.toThrow("Claude does not answer.");
      expect(Date.now() - start).toBeLessThan(2_000);
      await expect(
        create({ fetch: local }).ask({ ...question, signal: AbortSignal.timeout(200) }),
      ).rejects.toThrow("Claude does not answer.");
    }
  });

  it("sends nothing without a key, after the time of the lesson, or at Sona's own limit", async () => {
    const claude = pretendClaude(() => claudeAnswer({}));
    const countPaidCall = vi.fn();
    const without = create({ getKey: () => " ", fetch: claude.fetch, countPaidCall });
    expect(without.isConfigured()).toBe(false);
    await expect(without.ask(question)).rejects.toThrow("Sona has no key for Claude yet.");
    await expect(
      create({ fetch: claude.fetch, countPaidCall }).ask({ ...question, signal: AbortSignal.abort() }),
    ).rejects.toThrow("Claude does not answer.");
    expect(countPaidCall).not.toHaveBeenCalled();
    expect(claude.requests).toHaveLength(0);

    const limited = create({ fetch: claude.fetch, countPaidCall: createPaidLimit() });
    for (let request = 0; request < 100; request += 1) await limited.ask(question);
    await expect(limited.ask(question)).rejects.toThrow("You reached the limit for new AI and audio requests.");
    expect(claude.requests).toHaveLength(100);
  });

  it("tests the key without a paid request", async () => {
    const claude = pretendClaude(
      () => Response.json({ id: MODEL, type: "model" }),
      () => claudeFailure(401),
    );
    const countPaidCall = vi.fn();
    const good = create({ fetch: claude.fetch, countPaidCall });
    await expect(good.checkKey(MODEL)).resolves.toBeUndefined();
    await expect(good.checkKey(MODEL)).rejects.toThrow("Claude refused the key.");
    expect(claude.requests.map(({ url }) => url)).toEqual(
      Array(2).fill(`https://api.anthropic.com/v1/models/${MODEL}`),
    );
    expect(countPaidCall).not.toHaveBeenCalled();
  });
});
