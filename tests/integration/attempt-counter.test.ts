import { describe, expect, it } from "vitest";

import { AttemptCounter, describeWait } from "../../packages/services/src/limits/attempt-counter.js";

const MINUTE = 60_000;

describe("attempt counter", () => {
  it("waits until the oldest one leaves the window", () => {
    let now = 0;
    const counter = new AttemptCounter([{ max: 2, windowMs: 10 * MINUTE }], () => now);

    counter.add("a");
    now = 4 * MINUTE;
    counter.add("a");
    expect(counter.waitMs("a")).toBe(6 * MINUTE);
    expect(counter.waitMs("b")).toBe(0);
    now = 10 * MINUTE;
    expect(counter.waitMs("a")).toBe(0);
  });

  it("waits a full window after the last one when asked", () => {
    let now = 0;
    const counter = new AttemptCounter([{ max: 2, windowMs: 10 * MINUTE, fullWait: true }], () => now);

    counter.add("a");
    now = 9 * MINUTE;
    counter.add("a");
    now = 18 * MINUTE;
    expect(counter.waitMs("a")).toBe(MINUTE);
    now = 19 * MINUTE;
    expect(counter.waitMs("a")).toBe(0);
  });

  it("does not count what was given back, and forgets old ones", () => {
    let now = 0;
    const counter = new AttemptCounter([{ max: 1, windowMs: MINUTE }], () => now);
    const size = () => (counter as unknown as { times: Map<string, number[]> }).times.size;

    counter.add("a");
    counter.giveBack("a");
    expect(counter.waitMs("a")).toBe(0);

    for (let visitor = 0; visitor < 50; visitor += 1) {
      counter.add(`visitor ${visitor}`);
    }
    now = 2 * MINUTE;
    counter.add("new");
    expect(size()).toBe(1);
  });

  it("says the time in plain words", () => {
    expect(describeWait(1)).toBe("1 minute");
    expect(describeWait(15 * MINUTE)).toBe("15 minutes");
    expect(describeWait(150 * MINUTE)).toBe("3 hours");
  });
});
