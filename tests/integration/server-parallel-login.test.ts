import type * as Crypto from "node:crypto";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** How many checks run now, the most at the same moment, and all of them. */
const checks = vi.hoisted(() => ({ now: 0, most: 0, all: 0, failNext: false }));

vi.mock("node:crypto", async (original) => {
  const real = await original<typeof Crypto>();
  const scrypt = (...args: unknown[]) => {
    const done = args.pop() as (error: Error | null, key?: Buffer) => void;
    checks.now += 1;
    checks.all += 1;
    checks.most = Math.max(checks.most, checks.now);
    const fail = checks.failNext;
    checks.failNext = false;
    (real.scrypt as (...all: unknown[]) => void)(...args, (error: Error | null, key: Buffer) => {
      // Slower, so others would come in between.
      setTimeout(() => {
        checks.now -= 1;
        done(fail ? new Error("no memory") : error, key);
      }, 5);
    });
  };
  return { ...real, default: { ...real, scrypt }, scrypt };
});

const { createTestServer, TEST_PASSWORD } = await import("../setup/web-server.js");

const PUBLIC = "https://sona.example.com";
let server: Awaited<ReturnType<typeof createTestServer>>;

const login = (visitor: string, password = "wrong") =>
  server.app
    .inject({
      method: "POST",
      url: "/api/login",
      headers: { host: "sona.example.com", "x-real-ip": visitor },
      payload: { password },
    })
    .then(({ statusCode }) => statusCode);

beforeEach(async () => {
  server = await createTestServer(undefined, undefined, { publicUrl: PUBLIC });
  Object.assign(checks, { now: 0, most: 0, all: 0, failNext: false });
});
afterEach(() => server.close());

describe("many logins at the same moment", () => {
  it("never checks two passwords at once, and lets no more than 50 wait", async () => {
    const answers = await Promise.all(
      Array.from({ length: 80 }, (_, index) => login(`203.0.113.${index + 1}`)),
    );

    expect(checks.most).toBe(1);
    expect(checks.all).toBe(50);
    expect(answers.filter((code) => code === 401)).toHaveLength(50);
    expect(answers.filter((code) => code === 429)).toHaveLength(30);
  });

  it("lets one visitor wait with no more than 5", async () => {
    await Promise.all(Array.from({ length: 20 }, () => login("203.0.113.1")));
    expect(checks.all).toBe(5);
  });

  it("still lets the right password in, also after a check that broke", async () => {
    checks.failNext = true;
    const answers = await Promise.all([
      login("203.0.113.1"),
      login("203.0.113.2"),
      login("203.0.113.3", TEST_PASSWORD),
    ]);

    expect(answers).toEqual([500, 401, 200]);
    expect(checks.most).toBe(1);
  });
});
