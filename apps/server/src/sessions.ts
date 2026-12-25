import { createHash, randomBytes } from "node:crypto";

import type Database from "better-sqlite3";

const DAY = 24 * 60 * 60 * 1000;
export const LOGIN_DAYS = 30;
const RENEW_AFTER_MS = 60 * 60 * 1000;

const hash = (token: string) => createHash("sha256").update(token).digest("base64url");

export class SessionStore {
  constructor(
    private readonly database: Database.Database,
    private readonly passwordId: string,
    private readonly now: () => number = Date.now,
  ) {}

  create(): string {
    const token = randomBytes(32).toString("base64url");
    const now = this.now();

    this.database
      .prepare("DELETE FROM web_sessions WHERE password_id <> ? OR last_used_at <= ?")
      .run(this.passwordId, now - LOGIN_DAYS * DAY);
    this.database
      .prepare(
        "INSERT INTO web_sessions (token_hash, password_id, created_at, last_used_at) VALUES (?, ?, ?, ?)",
      )
      .run(hash(token), this.passwordId, now, now);
    return token;
  }

  /** `renewed` asks for a new cookie, so 30 days start again. */
  check(token: string | undefined): { valid: boolean; renewed: boolean } {
    const now = this.now();
    const session = token
      ? this.database
          .prepare<[string, string], { last_used_at: number }>(
            "SELECT last_used_at FROM web_sessions WHERE token_hash = ? AND password_id = ?",
          )
          .get(hash(token), this.passwordId)
      : undefined;

    if (!token || !session || session.last_used_at <= now - LOGIN_DAYS * DAY) {
      return { valid: false, renewed: false };
    }
    if (session.last_used_at > now - RENEW_AFTER_MS) {
      return { valid: true, renewed: false };
    }

    this.database
      .prepare("UPDATE web_sessions SET last_used_at = ? WHERE token_hash = ?")
      .run(now, hash(token));
    return { valid: true, renewed: true };
  }

  end(token: string | undefined) {
    if (token) {
      this.database.prepare("DELETE FROM web_sessions WHERE token_hash = ?").run(hash(token));
    }
  }
}
