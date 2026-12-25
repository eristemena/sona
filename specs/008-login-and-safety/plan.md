# Implementation Plan: Login and Safety

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One check runs in front of every route. Without a valid login it lets through only the login page and
its files. The password hash and the API keys live in a protected file outside the repo and outside the
data folder. A setup command creates that file. Wrong passwords and paid calls are counted in the
server. Article import uses its own safe reader. Next.js goes to 15.5.31.

## Technical Context

**Language/Version**: TypeScript 5, Node 26 LTS
**New dependency**: `@fastify/cookie` 11 (already in Tech Stack). `@fastify/rate-limit` is **not**
needed, see research.md
**Updated**: Next.js 15.1.8 to 15.5.31, and `npm audit fix` for the other packages
**New file from outside**: `PretendardVariable.woff2` (2 MB, from the npm package `pretendard` 1.3.9,
open licence OFL 1.1), stored in the repo
**Storage**: SQLite (one new table), and one protected env file
**Testing**: Vitest with `fastify.inject`, a local test web server for import, and Edge by hand
**Target Platform**: the Mac now, Ubuntu on Rumah in Phase 9
**Constraints**: listens on `127.0.0.1` only; the current look; the repo is public
**Scale/Scope**: one owner

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass. No accounts, no telemetry, no third-party storage. Keys leave the
  study data and never go to the browser. Outside services get the same text as today. One contact with
  another website (the font) is removed.
- **Learner-owned content**: pass. No change to sources or lessons.
- **Bounded review load**: pass. No change.
- **Reading and listening**: pass. At the paid limit, text stays readable and saved clips play.
- **Complexity**: pass. One small dependency. The two counters are one small class, not a service.

Re-check after design: no change.

## Project Structure

```text
apps/server/
  src/config.ts             NEW  reads and checks the protected file
  src/setup.ts              NEW  `npm run web:setup`: password and keys, hidden input
  src/password.ts           NEW  scrypt hash and check
  src/sessions.ts           NEW  create, check, renew and end a login
  src/login.ts              NEW  the check in front of all routes, login and logout routes
  src/visitor.ts            NEW  real visitor address
  src/security.ts           public address, security headers
  login/                    NEW  login page: html, css, js. No app code in it
packages/services/src/
  limits/attempt-counter.ts NEW  counts in a time window, used for logins and paid calls
  providers/public-fetch.ts NEW  safe reader for article import
  providers/                key test, plain error messages, paid limit
packages/data/src/sqlite/
  migrations/009_web_sessions.sql  NEW
  remove-api-keys.ts        NEW  migration 010: delete the keys and clean the file
apps/renderer/              Settings without key fields, "Log out", local font, 401 opens the login page
tests/                      new tests for all of the above
```

**Structure Decision**: login code stays in `apps/server`, because the desktop app does not use it.

## Design

See [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/login-and-safety.md](./contracts/login-and-safety.md) and [quickstart.md](./quickstart.md).

## Order of Work

1. Update Next.js and the other packages. All tests, the build and the type check stay green.
2. Protected file, setup command and the counter.
3. Login, logins in the database, logout, and the check in front of every route.
4. Counting wrong passwords, with the real visitor address.
5. Keys out of the database, Settings screen, key test and error messages.
6. Safe article import, then the paid limit.
7. Security headers and the local font.
8. Browser test in Edge on a copy of the real data. README. Check every requirement.

## Risks

| Risk | Answer |
|---|---|
| Cloudflare saves `.mp3` and `.js` files by itself, and could then give a clip to a visitor without login. Today's answers say `public`. | Every answer behind the login says `private`. A test checks this for each kind of file. Check it again on the public address in Phase 9. |
| Keys are deleted before they are saved in the new place | The server deletes a key from the database only when the protected file has that key. If not, it does not start and says to run setup. |
| Power fails while the database is cleaned | The step is marked as done only after the clean-up. It runs again at the next start. |
| Many wrong passwords at the same moment get past the count | An attempt is counted before the password is checked, and given back when it was right. |
| A stranger makes the owner wait on a new device | Accepted in the spec. A server restart clears the wait. |
| The page is checked at one address and read from another | The connection uses the address that was checked. |
| An old audio error text in the database holds a part of a key | Migration 010 clears those texts. |
| A failed clip is saved as "unavailable" and never tried again (today's behaviour) | Failed clips are tried again. Without this, one hour at the paid limit would silence sentences for ever. |
| Next.js 15.5 changes the build | It is step 1 and is tested alone. |
| The desktop app needs the keys in its own database | The desktop app does not run migrations 009 and 010, as with 008. |

## Complexity Tracking

No violations.
