export type SpeechFailure =
  | "no-key"
  | "refused"
  | "too-many"
  | "used-up"
  | "unreachable"
  | "failed";

const MESSAGES: Record<SpeechFailure, string> = {
  "no-key": "The voice service has no key yet. You can still read the text.",
  refused: "The voice service refused the key.",
  "too-many": "Too many new clips in one minute. Try again in one minute.",
  "used-up":
    "The voice service has no free amount left. New audio has to wait, saved audio still plays.",
  unreachable: "The voice service does not answer. Try again later.",
  failed: "The voice service could not make this audio. Try again later.",
};

/** Why there is no new audio, in words for the learner. Never has text of the service in it. */
export class SpeechError extends Error {
  constructor(
    readonly reason: SpeechFailure,
    readonly waitMs?: number,
  ) {
    super(
      reason === "too-many" && waitMs
        ? `Too many new clips in one minute. Try again in ${Math.ceil(waitMs / 1000)} seconds.`
        : MESSAGES[reason],
    );
  }
}
