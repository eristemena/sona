import { createServer, type RequestListener, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { networkInterfaces } from "node:os";
import { brotliCompressSync, gzipSync } from "node:zlib";

import { afterEach, describe, expect, it, vi } from "vitest";

import { ArticleScraper } from "../../packages/services/src/providers/article-scraper.js";
import {
  createPublicFetch,
  isPublicAddress,
  type PublicFetchRuntime,
} from "../../packages/services/src/providers/public-fetch.js";

const NOT_PUBLIC = "public Internet";
let server: Server | undefined;
let requests: string[] = [];

afterEach(() => {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
  requests = [];
});

/** A web server on this computer. In these tests, 127.0.0.1 plays a public address. */
async function site(answer: RequestListener, changes: Partial<PublicFetchRuntime> = {}) {
  server = createServer((request, response) => {
    requests.push(request.url!);
    answer(request, response);
  });
  await new Promise<void>((resolve) => server!.listen(0, "127.0.0.1", resolve));
  const port = String((server.address() as AddressInfo).port);
  const resolve = vi.fn(async () => [{ address: "127.0.0.1", family: 4 }]);
  const get = createPublicFetch({
    resolve,
    ports: [port],
    isPublic: (address) => address === "127.0.0.1" || isPublicAddress(address),
    ...changes,
  });
  return {
    port,
    resolve,
    url: `http://site.test:${port}`,
    get: (url: string) => get(url, { headers: {} }),
  };
}

describe("which addresses are public", () => {
  it("refuses every special range", () => {
    for (const address of [
      "0.0.0.0", "10.1.2.3", "100.64.0.1", "100.127.255.255", "127.0.0.1", "127.9.9.9",
      "169.254.169.254", "172.16.0.1", "172.31.255.255", "192.0.0.1", "192.0.2.1", "192.88.99.1",
      "192.168.0.1", "198.18.0.1", "198.19.255.255", "198.51.100.1", "203.0.113.1", "224.0.0.1",
      "240.0.0.1", "255.255.255.255",
      "::", "::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "::7f00:1", "64:ff9b::7f00:1", "64:ff9b:1::1",
      "100::1", "fc00::1", "fd12:3456::1", "fe80::1", "fec0::1", "ff02::1", "5f00::1",
      "2001::1", "2001:db8::1", "2002:7f00:1::", "3fff::1", "", "localhost",
    ]) {
      expect(isPublicAddress(address), address).toBe(false);
    }
  });

  it("accepts normal addresses, also just outside those ranges", () => {
    for (const address of [
      "1.1.1.1", "8.8.8.8", "100.63.255.255", "100.128.0.1", "172.15.0.1", "172.32.0.1",
      "192.167.1.1", "223.255.255.255", "2606:4700::1111", "2001:4860:4860::8888",
    ]) {
      expect(isPublicAddress(address), address).toBe(true);
    }
  });

  it("refuses the addresses of this computer", () => {
    for (const { address } of Object.values(networkInterfaces()).flat().filter((one) => !!one)) {
      expect(isPublicAddress(address), address).toBe(false);
    }
  });
});

describe("addresses that are refused before any connection", () => {
  const get = createPublicFetch({ timeoutMs: 2_000 });

  it.each([
    "http://127.0.0.1/", "http://127.1/", "http://2130706433/", "http://0x7f.0.0.1/", "http://0177.0.0.1/",
    "http://0/", "http://127.0.0.1./", "http://localhost/", "http://localhost./", "http://[::1]/",
    "http://[::ffff:127.0.0.1]/", "http://[::ffff:7f00:1]/", "http://[fe80::1]/",
    "http://192.168.0.1/", "http://169.254.169.254/latest/meta-data/",
    "http://1.1.1.1:22/", "http://1.1.1.1:5003/", "https://1.1.1.1:8443/", "http://user:pass@1.1.1.1/",
  ])("%s", async (url) => {
    await expect(get(url, { headers: {} })).rejects.toThrow(NOT_PUBLIC);
  });

  it.each(["file:///etc/passwd", "ftp://1.1.1.1/", "data:text/html,x"])("%s", async (url) => {
    await expect(get(url, { headers: {} })).rejects.toThrow("Only http and https");
  });
});

describe("names", () => {
  it("refuses a name when one of its addresses is internal", async () => {
    const { get, url } = await site((_request, response) => response.end("page"), {
      resolve: async () => [
        { address: "127.0.0.1", family: 4 },
        { address: "192.168.0.1", family: 4 },
      ],
    });

    await expect(get(url)).rejects.toThrow(NOT_PUBLIC);
    expect(requests).toEqual([]);
  });

  it("connects to the address it checked, when the name changes a moment later", async () => {
    const resolve = vi
      .fn(async () => [{ address: "10.0.0.1", family: 4 }])
      .mockResolvedValueOnce([{ address: "127.0.0.1", family: 4 }]);
    const { get, url } = await site((_request, response) => response.end("page"), { resolve });

    expect(await (await get(url)).text()).toBe("page");
    expect(resolve).toHaveBeenCalledTimes(1);
    await expect(get(url)).rejects.toThrow(NOT_PUBLIC);
  });
});

describe("redirects", () => {
  it.each([
    "http://10.0.0.1:PORT/",
    "http://[::1]:PORT/",
    "http://site.test/",
    "file:///etc/passwd",
    "//192.168.1.1:PORT/",
  ])("are refused to %s", async (target) => {
    const { get, port, url } = await site((_request, response) => {
      response.writeHead(302, { location: target.replace("PORT", port) }).end();
    });

    await expect(get(url)).rejects.toThrow(/public Internet|Only http and https/);
    expect(requests).toHaveLength(1);
  });

  it("are followed 5 times and not 6", async () => {
    const { get, url } = await site((request, response) => {
      const left = Number(request.url!.slice(1));
      if (left === 0) {
        response.end("page");
      } else {
        response.writeHead(301, { location: `/${left - 1}` }).end();
      }
    });

    expect(await (await get(`${url}/5`)).text()).toBe("page");
    await expect(get(`${url}/6`)).rejects.toThrow("too many other addresses");
  });
});

describe("time and size", () => {
  it("stops when a page is too slow, at any moment", async () => {
    const never = await site(() => undefined, { timeoutMs: 100 });
    await expect(never.get(never.url)).rejects.toThrow("too long");
    server!.closeAllConnections();
    server!.close();

    const slow = await site(
      (_request, response) => {
        const timer = setInterval(() => response.write("a"), 20);
        response.on("close", () => clearInterval(timer));
      },
      { timeoutMs: 200 },
    );
    await expect(slow.get(slow.url)).rejects.toThrow("too long");
  });

  it("stops when a page is too large, also after unpacking", async () => {
    const large = Buffer.alloc(6 * 1024 * 1024, "a");
    const { get, url } = await site((request, response) => {
      if (request.url === "/gzip") {
        response.writeHead(200, { "content-encoding": "gzip" }).end(gzipSync(large));
      } else if (request.url === "/br") {
        response.writeHead(200, { "content-encoding": "br" }).end(brotliCompressSync(large));
      } else {
        response.end(large);
      }
    });

    for (const path of ["/", "/gzip", "/br"]) {
      await expect(get(url + path), path).rejects.toThrow("too large");
    }
  });
});

describe("a normal article", () => {
  it("is read, packed or not, with a redirect", async () => {
    const page = "<title>산책</title><article>강변 길은 저녁마다 다르다.</article>";
    const { get, url } = await site((request, response) => {
      if (request.url === "/old") {
        response.writeHead(308, { location: "/new" }).end();
      } else {
        response.writeHead(200, { "content-encoding": "gzip" }).end(gzipSync(page));
      }
    });

    const article = await new ArticleScraper({ fetch: (address) => get(address) }).scrape(`${url}/old`);
    expect(article).toMatchObject({ title: "산책", text: "강변 길은 저녁마다 다르다." });
  });

  it("gives the learner the reason when it is refused", async () => {
    await expect(new ArticleScraper().scrape("http://localhost/")).rejects.toThrow(
      "Sona can only import pages from the public Internet. You can paste the text instead.",
    );
  });
});
