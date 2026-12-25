import type { FastifyRequest } from "fastify";
import { isIP } from "node:net";

const LOCAL = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

export function isPublicRequest(request: FastifyRequest, publicUrl: URL | null): boolean {
  return publicUrl !== null && request.headers.host === publicUrl.host;
}

/** One person has a whole IPv6 /64 network, so all its addresses count as one. */
function group(address: string): string {
  if (isIP(address) === 4) {
    return address;
  }

  // `URL` writes every form of an IPv6 address in the same way.
  const short = new URL(`http://[${address.replace(/%.*$/, "")}]`).hostname.slice(1, -1);
  const [start = "", end] = short.split("::");
  const left = start ? start.split(":") : [];
  const right = end ? end.split(":") : [];
  const parts =
    end === undefined
      ? left
      : [...left, ...Array<string>(8 - left.length - right.length).fill("0"), ...right];

  if (parts.slice(0, 5).every((part) => part === "0") && parts[5] === "ffff") {
    const number = parseInt(parts[6]!, 16) * 65536 + parseInt(parts[7]!, 16);
    return [24, 16, 8, 0].map((shift) => (number >>> shift) & 255).join(".");
  }
  return `${parts.slice(0, 4).join(":")}::/64`;
}

/**
 * Who is asking. On the public address every connection comes from nginx on
 * this computer, which puts the visitor's address in `X-Real-IP` and overwrites
 * what the visitor sent. In every other case that header is not believed.
 */
export function visitorKey(request: FastifyRequest, publicUrl: URL | null): string {
  const connection = request.socket.remoteAddress ?? "";
  if (!isPublicRequest(request, publicUrl) || !LOCAL.has(connection)) {
    return isIP(connection) ? group(connection) : "unknown";
  }

  const header = request.headers["x-real-ip"];
  return typeof header === "string" && isIP(header) ? group(header) : "unknown";
}
