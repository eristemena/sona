import {
  createHash,
  randomBytes,
  scrypt,
  timingSafeEqual,
  type ScryptOptions,
} from "node:crypto";

export const MIN_PASSWORD_LENGTH = 12;
const KEY_LENGTH = 32;
const BLOCK_SIZE = 8;

let last: Promise<unknown> = Promise.resolve();

/**
 * One at a time, because each one needs 128 MB. The login counts a try before it
 * comes here, so the limit on tries is also the limit on how many can wait.
 */
function derive(password: string, salt: Buffer, cost: number): Promise<Buffer> {
  const mine = last.then(() => deriveNow(password, salt, cost));
  last = mine.catch(() => undefined);
  return mine;
}

function deriveNow(password: string, salt: Buffer, cost: number): Promise<Buffer> {
  const N = 2 ** cost;
  const options: ScryptOptions = {
    N,
    r: BLOCK_SIZE,
    p: 1,
    maxmem: 256 * N * BLOCK_SIZE,
  };

  return new Promise((resolve, reject) =>
    scrypt(password.normalize("NFKC"), salt, KEY_LENGTH, options, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}

/** One line without `$` or spaces, safe in an env file. Tests use a lower cost. */
export async function hashPassword(password: string, cost = 17): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, cost);
  return ["scrypt", cost, salt.toString("base64url"), key.toString("base64url")].join(":");
}

function parseHash(stored: string) {
  const [name, cost, salt, key] = stored.split(":");
  const parsed = {
    cost: Number(cost),
    salt: Buffer.from(salt ?? "", "base64url"),
    key: Buffer.from(key ?? "", "base64url"),
  };
  const good =
    name === "scrypt" &&
    Number.isInteger(parsed.cost) &&
    parsed.cost >= 10 &&
    parsed.cost <= 20 &&
    parsed.salt.length === 16 &&
    parsed.key.length === KEY_LENGTH;
  return good ? parsed : null;
}

export const isPasswordHash = (stored: string) => parseHash(stored) !== null;

export async function checkPassword(password: string, stored: string): Promise<boolean> {
  const parsed = parseHash(stored);
  if (!parsed) {
    return false;
  }
  return timingSafeEqual(await derive(password, parsed.salt, parsed.cost), parsed.key);
}

/** Says which password a login was made with, without saying anything about it. */
export function passwordId(stored: string): string {
  return createHash("sha256").update(stored).digest("base64url").slice(0, 16);
}
