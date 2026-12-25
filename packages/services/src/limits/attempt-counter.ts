export interface CountLimit {
  max: number;
  windowMs: number;
  /** Wait a full window after the last one, not only until the first one is old enough. */
  fullWait?: boolean;
}

/** Counts in a time window, in memory. A restart starts from zero. */
export class AttemptCounter {
  private readonly times = new Map<string, number[]>();
  private readonly longestMs: number;

  constructor(
    private readonly limits: CountLimit[],
    private readonly now: () => number = Date.now,
  ) {
    this.longestMs = Math.max(
      ...limits.map(({ windowMs, fullWait }) => windowMs * (fullWait ? 2 : 1)),
    );
  }

  /** How long this key must wait. 0 when it may go on. */
  waitMs(key: string): number {
    const now = this.now();
    const times = this.recent(key);

    return Math.max(
      0,
      ...this.limits.map(({ max, windowMs, fullWait }) => {
        if (!fullWait) {
          return (times.at(-max) ?? -Infinity) + windowMs - now;
        }

        // The last time that `max` of them came inside one window.
        const last = times
          .filter((time, index) => time - (times[index - max + 1] ?? -Infinity) < windowMs)
          .at(-1);
        return (last ?? -Infinity) + windowMs - now;
      }),
    );
  }

  add(key: string) {
    for (const known of [...this.times.keys()]) {
      this.recent(known);
    }
    this.times.set(key, [...this.recent(key), this.now()]);
  }

  /** Takes the last one back, because it should not count. */
  giveBack(key: string) {
    this.times.get(key)?.pop();
  }

  /** Forgets what is too old, so memory does not grow. */
  private recent(key: string): number[] {
    const oldest = this.now() - this.longestMs;
    const times = (this.times.get(key) ?? []).filter((time) => time > oldest);

    if (times.length === 0) {
      this.times.delete(key);
    } else {
      this.times.set(key, times);
    }
    return times;
  }
}

export function describeWait(ms: number): string {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  if (minutes >= 120) {
    return `${Math.ceil(minutes / 60)} hours`;
  }
  return minutes === 1 ? "1 minute" : `${minutes} minutes`;
}
