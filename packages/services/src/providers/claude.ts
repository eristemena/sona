import Anthropic from "@anthropic-ai/sdk";

import type { CountPaidCall } from "../limits/paid-limit.js";
import { ClaudeError, type ClaudeFailure } from "./claude-error.js";

const ADDRESS = "https://api.anthropic.com";
const REQUEST_LIMIT_MS = 60_000;
const KEY_TEST_LIMIT_MS = 10_000;

const SPEND_LIMIT_CODES = new Set(["enforced_spend_limit_reached", "contract_spend_limit_reached"]);

export interface ClaudeOptions {
  getKey: () => string | null;
  countPaidCall?: CountPaidCall | undefined;
  /** What a request used, for the comparison of models. */
  onUsage?: (usage: {
    /** Without the two below. */
    input_tokens: number;
    output_tokens: number;
    cache_creation_input_tokens: number | null;
    cache_read_input_tokens: number | null;
  }) => void;
  /** Only for tests. */
  fetch?: typeof fetch;
  limitMs?: number;
}

export interface ClaudeQuestion {
  model: string;
  system: string;
  user: string;
  /** The form of the answer, as JSON Schema. */
  schema: Record<string, unknown>;
  maxTokens: number;
  /**
   * Claude keeps the system text for 5 minutes. The first request costs a quarter more for it, and each one after it
   * nearly nothing. Only good for a long text that is the same each time.
   */
  keepSystem?: boolean;
  /** Stops the request earlier than its own time limit. */
  signal?: AbortSignal | undefined;
}

export class Claude {
  constructor(private readonly options: ClaudeOptions) {}

  isConfigured(): boolean {
    return Boolean(this.options.getKey()?.trim());
  }

  /** One request, never repeated by itself: each one costs money and counts for Sona's limit. */
  async ask({ model, system, user, schema, maxTokens, keepSystem, signal }: ClaudeQuestion) {
    const client = this.client();
    const limit = AbortSignal.timeout(this.options.limitMs ?? REQUEST_LIMIT_MS);
    const stop = signal ? AbortSignal.any([signal, limit]) : limit;
    if (stop.aborted) {
      throw new ClaudeError("unreachable");
    }

    this.options.countPaidCall?.();
    let answer: Anthropic.Message;
    try {
      answer = await client.messages.create(
        {
          model,
          max_tokens: maxTokens,
          system: keepSystem ? [{ type: "text", text: system, cache_control: { type: "ephemeral" } }] : system,
          messages: [{ role: "user", content: user }],
          output_config: { effort: "low", format: { type: "json_schema", schema } },
        },
        { signal: stop },
      );
    } catch (error) {
      throw new ClaudeError(reasonOf(error));
    }

    this.options.onUsage?.(answer.usage);
    // Refused, cut off or in another form: such an answer is never used.
    if (answer.stop_reason !== "end_turn") {
      throw new ClaudeError("failed");
    }
    return readObject(
      answer.content.map((part) => (part.type === "text" ? part.text : "")).join(""),
    );
  }

  /** Free, so it does not count for the limit. It cannot see whether there is credit. */
  async checkKey(model: string): Promise<void> {
    const client = this.client();
    try {
      await client.models.retrieve(model, null, {
        signal: AbortSignal.timeout(this.options.limitMs ?? KEY_TEST_LIMIT_MS),
      });
    } catch (error) {
      throw new ClaudeError(reasonOf(error));
    }
  }

  /** All settings are given here, so the package takes no key or address from the environment. */
  private client() {
    const key = this.options.getKey()?.trim();
    if (!key) {
      throw new ClaudeError("no-key");
    }
    return new Anthropic({
      apiKey: key,
      authToken: null,
      baseURL: ADDRESS,
      maxRetries: 0,
      logLevel: "off",
      openTelemetry: false,
      ...(this.options.fetch && { fetch: this.options.fetch }),
    });
  }
}

function readObject(text: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(text);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      return value as Record<string, unknown>;
    }
  } catch {
    // Not JSON. The same as a wrong form.
  }
  throw new ClaudeError("failed");
}

function reasonOf(error: unknown): ClaudeFailure {
  if (!(error instanceof Anthropic.APIError)) {
    // When an answer stops halfway, the package passes on the error of the connection.
    return error instanceof Anthropic.AnthropicError ? "failed" : "unreachable";
  }

  const { status } = error;
  if (status === undefined || status >= 500) {
    return "unreachable";
  }
  if (status === 401 || status === 403) {
    return "refused";
  }
  if (status === 402) {
    return "no-credit";
  }
  if (status === 429) {
    return SPEND_LIMIT_CODES.has(error.errorCode ?? "") ? "limit-reached" : "too-many";
  }
  if (status === 400) {
    // The service has no code for these two, only its text. Other words give the general message.
    const text = error.apiMessage ?? "";
    if (/credit balance is too low/i.test(text)) {
      return "no-credit";
    }
    if (/API usage limits/i.test(text)) {
      return "limit-reached";
    }
  }
  return "failed";
}
