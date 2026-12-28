import { setTimeout as sleep } from "node:timers/promises";

import { SpeechError } from "../providers/speech-error.js";

/** What the free tier of the voice service allows in one minute. */
export const SPEECH_REQUESTS_PER_MINUTE = 20;
/** One second more than a minute, because the clock of the service is another one. */
const WINDOW_MS = 61_000;

interface SpeechPaceOptions {
  /** Takes a place for one request, or gives the time to wait. */
  takeRequest: (now: number, max: number, windowMs: number) => number;
  /** How many requests there may be, from all programs, for this one to go on. */
  max?: number;
  maxWaitMs?: number;
  now?: () => number;
  wait?: (ms: number) => Promise<unknown>;
}

/** Keeps all programs together under the number of requests in a minute. */
export class SpeechPace {
  constructor(private readonly options: SpeechPaceOptions) {}

  /** Waits a short time for a free place. Throws when that is not enough. */
  async take(): Promise<void> {
    const { now = Date.now, wait = sleep, maxWaitMs = 5_000 } = this.options;
    const last = now() + maxWaitMs;

    for (;;) {
      const waitMs = this.ask();
      if (waitMs === 0) {
        return;
      }
      if (now() + waitMs > last) {
        throw new SpeechError("too-many", waitMs);
      }
      await wait(waitMs);
    }
  }

  /** True when there is a free place at this moment. With `max`, only when there were fewer requests than that. */
  tryTake(max?: number): boolean {
    return this.ask(max) === 0;
  }

  private ask(max = this.options.max ?? SPEECH_REQUESTS_PER_MINUTE): number {
    const { takeRequest, now = Date.now } = this.options;
    return takeRequest(now(), max, WINDOW_MS);
  }
}
