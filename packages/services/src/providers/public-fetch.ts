import { lookup } from "node:dns/promises";
import { request as httpRequest, type IncomingMessage } from "node:http";
import { request as httpsRequest } from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { networkInterfaces } from "node:os";
import { pipeline } from "node:stream/promises";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";

const MAX_REDIRECTS = 5;
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

const NOT_PUBLIC_IPV4 = [
  "0.0.0.0/8",
  "10.0.0.0/8",
  "100.64.0.0/10",
  "127.0.0.0/8",
  "169.254.0.0/16",
  "172.16.0.0/12",
  "192.0.0.0/24",
  "192.0.2.0/24",
  "192.88.99.0/24",
  "192.168.0.0/16",
  "198.18.0.0/15",
  "198.51.100.0/24",
  "203.0.113.0/24",
  "224.0.0.0/4",
  "240.0.0.0/4",
];
/** Inside `2000::/3`, some of them carry an IPv4 address that could be internal. */
const NOT_PUBLIC_IPV6 = ["2001::/23", "2001:db8::/32", "2002::/16", "3fff::/20"];

function addSubnet(blocked: BlockList, subnet: string) {
  const [address = "", size] = subnet.split("/");
  blocked.addSubnet(address, Number(size), isIP(address) === 6 ? "ipv6" : "ipv4");
}

const special = new BlockList();
[...NOT_PUBLIC_IPV4, ...NOT_PUBLIC_IPV6].forEach((subnet) => addSubnet(special, subnet));
const publicIpv6 = new BlockList();
publicIpv6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address) === 6 ? "ipv6" : "ipv4";
  if (
    !isIP(address) ||
    special.check(address, family) ||
    (family === "ipv6" && !publicIpv6.check(address, family))
  ) {
    return false;
  }

  // With IPv6, this computer and its neighbours can have public addresses.
  const own = new BlockList();
  for (const { cidr } of Object.values(networkInterfaces()).flat().filter((one) => !!one)) {
    if (cidr) {
      addSubnet(own, cidr);
    }
  }
  return !own.check(address, family);
}

/** The reason, in words for the learner. */
export class PublicFetchError extends Error {}

const notPublic = () =>
  new PublicFetchError("Sona can only import pages from the public Internet.");

export interface PublicFetchRuntime {
  resolve: (hostname: string) => Promise<Array<{ address: string; family: number }>>;
  isPublic: (address: string) => boolean;
  ports: string[];
  timeoutMs: number;
}

export type PublicFetch = (
  url: string,
  options: { headers: Record<string, string> },
) => Promise<Response>;

/** Reads a page of the public Internet, and nothing else, also after a redirect. */
export function createPublicFetch(changes: Partial<PublicFetchRuntime> = {}): PublicFetch {
  const runtime: PublicFetchRuntime = {
    resolve: (hostname) => lookup(hostname, { all: true }),
    isPublic: isPublicAddress,
    ports: ["", "80", "443"],
    timeoutMs: TIMEOUT_MS,
    ...changes,
  };

  // The connection uses exactly the addresses that were checked here, so a
  // name that changes its address a moment later does not help.
  const checkedLookup: LookupFunction = (hostname, options, callback) => {
    runtime.resolve(hostname).then(
      (found) => {
        if (found.length === 0 || !found.every(({ address }) => runtime.isPublic(address))) {
          callback(notPublic(), "", 0);
        } else if (options.all) {
          callback(null, found);
        } else {
          callback(null, found[0]!.address, found[0]!.family);
        }
      },
      (error: NodeJS.ErrnoException) => callback(error, "", 0),
    );
  };

  function open(url: URL, headers: Record<string, string>, signal: AbortSignal) {
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      throw new PublicFetchError("Only http and https article URLs are supported.");
    }
    if (url.username || url.password || !runtime.ports.includes(url.port)) {
      throw notPublic();
    }

    // For a number there is no lookup, so it is checked here.
    const host = url.hostname.replace(/^\[|\]$/g, "");
    if (isIP(host) && !runtime.isPublic(host)) {
      throw notPublic();
    }

    return new Promise<IncomingMessage>((resolve, reject) => {
      const send = url.protocol === "https:" ? httpsRequest : httpRequest;
      send(url, { headers, signal, agent: false, lookup: checkedLookup })
        .on("response", resolve)
        .on("error", reject)
        .end();
    });
  }

  return async (address, { headers }) => {
    const signal = AbortSignal.timeout(runtime.timeoutMs);
    const sent = {
      "User-Agent": "Mozilla/5.0 (compatible; Sona article import)",
      "Accept-Encoding": "gzip, deflate, br",
      ...headers,
    };

    try {
      let url = new URL(address);
      for (let redirects = 0; ; redirects += 1) {
        const response = await open(url, sent, signal);
        const status = response.statusCode ?? 0;
        const location = response.headers.location;

        if (![301, 302, 303, 307, 308].includes(status) || !location) {
          const body = await readBody(response, signal);
          return new Response(status === 204 || status === 304 ? null : body, { status });
        }

        response.destroy();
        if (redirects === MAX_REDIRECTS) {
          throw new PublicFetchError("The page sends the reader to too many other addresses.");
        }
        url = new URL(location, url);
      }
    } catch (error) {
      if (signal.aborted) {
        throw new PublicFetchError("The page took too long to answer.");
      }
      throw error;
    }
  };
}

async function readBody(
  response: IncomingMessage,
  signal: AbortSignal,
): Promise<Buffer<ArrayBuffer>> {
  const unpack = {
    gzip: createGunzip,
    "x-gzip": createGunzip,
    deflate: createInflate,
    br: createBrotliDecompress,
  }[response.headers["content-encoding"]?.trim().toLowerCase() ?? ""];

  // Counted after unpacking: a very small file can unpack to a very large one.
  const parts: Buffer[] = [];
  let size = 0;
  const collect = async (chunks: AsyncIterable<Buffer>) => {
    for await (const chunk of chunks) {
      size += chunk.length;
      if (size > MAX_BYTES) {
        throw new PublicFetchError("The page is too large to import.");
      }
      parts.push(chunk);
    }
  };

  await (unpack
    ? pipeline(response, unpack(), collect, { signal })
    : pipeline(response, collect, { signal }));
  return Buffer.concat(parts);
}
