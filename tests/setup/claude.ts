import { vi } from "vitest";

export const CLAUDE_KEY = "not-a-real-claude-key-1234567890";

/** An answer of the Claude API, as the docs describe it. No test calls the real one. */
export function claudeAnswer(value: unknown, stop_reason = "end_turn"): Response {
  return Response.json({
    id: "msg_pretend",
    type: "message",
    role: "assistant",
    model: "claude-haiku-5-5",
    content: [
      { type: "thinking", thinking: "", signature: "pretend" },
      { type: "text", text: typeof value === "string" ? value : JSON.stringify(value) },
    ],
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 100, output_tokens: 50 },
  });
}

export function claudeFailure(status: number, message = `text with ${CLAUDE_KEY}`, code?: string) {
  return Response.json(
    { type: "error", error: { type: "pretend_error", message, ...(code && { details: { error_code: code } }) } },
    { status },
  );
}

/** Answers one after another. The last one stays. */
export function pretendClaude(...answers: Array<() => Response | Promise<Response>>) {
  const requests: Array<{ url: string; headers: Headers; body: Record<string, any> | null }> = [];
  const send = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    requests.push({
      url: String(url),
      headers: new Headers(init?.headers),
      body: init?.body ? JSON.parse(String(init.body)) : null,
    });
    const answer = answers[Math.min(requests.length, answers.length) - 1]!();
    const stopped = new Promise<never>((_resolve, reject) =>
      init?.signal?.addEventListener("abort", () => reject(new DOMException("stopped", "AbortError"))),
    );
    return Promise.race([answer, stopped]);
  });
  return { requests, fetch: send as unknown as typeof fetch };
}
