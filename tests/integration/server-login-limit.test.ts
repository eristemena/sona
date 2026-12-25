import { afterEach, describe, expect, it } from "vitest";

import { createTestServer, HOST, TEST_PASSWORD } from "../setup/web-server.js";

const MINUTE = 60_000;
const PUBLIC_HOST = "sona.example.com";
let server: Awaited<ReturnType<typeof createTestServer>>;
let now = 0;
afterEach(() => server.close());

async function start() {
  now = Date.UTC(2027, 0, 1);
  server = await createTestServer(undefined, undefined, {
    publicUrl: `https://${PUBLIC_HOST}`,
    now: () => now,
  });
}

/** Tries a password as nginx sends it: from this computer, with the visitor's address. */
async function tryFrom(address: string | null, password = "wrong", headers: Record<string, string> = {}) {
  return server.app.inject({
    method: "POST",
    url: "/api/login",
    headers: { host: PUBLIC_HOST, ...(address ? { "x-real-ip": address } : {}), ...headers },
    payload: { password },
  });
}
const code = async (...input: Parameters<typeof tryFrom>) => (await tryFrom(...input)).statusCode;
async function fail(times: number, address: string | null) {
  for (let attempt = 0; attempt < times; attempt += 1) {
    expect(await code(address)).toBe(401);
  }
}

describe("wrong passwords", () => {
  it("stops one visitor after 5, for 15 minutes, and nobody else", async () => {
    await start();
    await fail(5, "203.0.113.1");

    const refused = await tryFrom("203.0.113.1", TEST_PASSWORD);
    expect(refused.statusCode).toBe(429);
    expect(refused.headers["retry-after"]).toBe("900");
    expect(refused.json().error.message).toBe("Too many wrong passwords. Try again in 15 minutes.");
    expect(await code("203.0.113.2", TEST_PASSWORD)).toBe(200);

    now += 14 * MINUTE;
    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(429);
    now += MINUTE;
    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(200);
  });

  it("stops everyone after 50 in an hour, but not a device that is logged in", async () => {
    await start();
    for (let visitor = 1; visitor <= 50; visitor += 1) {
      expect(await code(`198.51.100.${visitor}`)).toBe(401);
    }

    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(429);
    expect((await server.post("settings/getThemePreference")).statusCode).toBe(200);
    now += 60 * MINUTE;
    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(200);
  });

  it("counts tries at the same moment", async () => {
    await start();
    const codes = await Promise.all(Array.from({ length: 20 }, () => code("203.0.113.1")));
    expect(codes.filter((value) => value === 401)).toHaveLength(5);
    expect(codes.filter((value) => value === 429)).toHaveLength(15);
  });

  it("does not count right passwords", async () => {
    await start();
    for (let attempt = 0; attempt < 60; attempt += 1) {
      expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(200);
    }
  });
});

describe("who the visitor is", () => {
  it("does not believe X-Forwarded-For", async () => {
    await start();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect(await code("203.0.113.1", "wrong", { "x-forwarded-for": `192.0.2.${attempt}` })).toBe(401);
    }
    expect(await code("203.0.113.1", TEST_PASSWORD, { "x-forwarded-for": "192.0.2.99" })).toBe(429);
  });

  it("does not believe X-Real-IP when the request did not come through the proxy", async () => {
    await start();
    const direct = (address: string, options: { host: string; remoteAddress?: string }) =>
      server.app
        .inject({
          method: "POST",
          url: "/api/login",
          headers: { host: options.host, "x-real-ip": address },
          payload: { password: "wrong" },
          ...(options.remoteAddress ? { remoteAddress: options.remoteAddress } : {}),
        })
        .then((response) => response.statusCode);

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      expect(await direct(`192.0.2.${attempt}`, { host: HOST })).toBe(401);
      expect(await direct(`192.0.2.${attempt}`, { host: PUBLIC_HOST, remoteAddress: "198.51.100.7" })).toBe(401);
    }
    expect(await direct("192.0.2.99", { host: HOST })).toBe(429);
    expect(await direct("192.0.2.99", { host: PUBLIC_HOST, remoteAddress: "198.51.100.7" })).toBe(429);
  });

  it("counts requests without a good address together", async () => {
    await start();
    await fail(3, null);
    await fail(2, "not an address");
    expect(await code("203.0.113.1, 203.0.113.2", TEST_PASSWORD)).toBe(429);
    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(200);
  });

  it("counts one IPv6 network as one visitor", async () => {
    await start();
    for (const address of ["2001:db8:1:2::1", "2001:db8:1:2::2", "2001:DB8:1:2:3:4:5:6", "2001:db8:1:2::ffff", "2001:0db8:0001:0002::9"]) {
      expect(await code(address)).toBe(401);
    }
    expect(await code("2001:db8:1:2:9::9", TEST_PASSWORD)).toBe(429);
    expect(await code("2001:db8:1:3::1", TEST_PASSWORD)).toBe(200);
  });

  it("counts an IPv4 address in its IPv6 form as the same visitor", async () => {
    await start();
    await fail(3, "203.0.113.1");
    await fail(2, "::ffff:203.0.113.1");
    expect(await code("203.0.113.1", TEST_PASSWORD)).toBe(429);
  });
});
