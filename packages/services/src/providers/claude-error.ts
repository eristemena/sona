export type ClaudeFailure =
  | "no-key"
  | "refused"
  | "no-credit"
  | "limit-reached"
  | "too-many"
  | "unreachable"
  | "failed";

const MESSAGES: Record<ClaudeFailure, string> = {
  "no-key": "Sona has no key for Claude yet.",
  refused: "Claude refused the key.",
  "no-credit": "There is no credit left for Claude.",
  "limit-reached": "The monthly limit for Claude is reached.",
  "too-many": "Claude gets too many requests. Try again in a minute.",
  unreachable: "Claude does not answer. Try again later.",
  failed: "Claude could not give a good answer. Try again.",
};

/** Why there is no new text, in words for the learner. Never has text of the service in it. */
export class ClaudeError extends Error {
  constructor(
    readonly reason: ClaudeFailure,
    /** Which check of a breakdown failed. Only this and the next one may come into the log, never a text. */
    readonly failedCheck?: number,
    /** A name of the list of facts. */
    readonly refusedFact?: string,
  ) {
    super(MESSAGES[reason]);
  }
}
