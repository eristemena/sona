import {
  PAID_CALLS_PER_DAY,
  PAID_CALLS_PER_HOUR,
} from "@sona/domain/settings/paid-limit";

import { AttemptCounter, describeWait } from "./attempt-counter.js";

const HOUR = 60 * 60 * 1000;

export class PaidLimitError extends Error {
  constructor(readonly waitMs: number) {
    super(
      `You reached the limit for new AI and audio requests. Try again in ${describeWait(waitMs)}.`,
    );
  }
}

/** Call this just before a request that costs money. Throws at the limit. */
export type CountPaidCall = () => void;

export function createPaidLimit(now?: () => number): CountPaidCall {
  const counter = new AttemptCounter(
    [
      { max: PAID_CALLS_PER_HOUR, windowMs: HOUR },
      { max: PAID_CALLS_PER_DAY, windowMs: 24 * HOUR },
    ],
    now,
  );

  return () => {
    const waitMs = counter.waitMs("all");
    if (waitMs > 0) {
      throw new PaidLimitError(waitMs);
    }
    counter.add("all");
  };
}
