# Implementation Plan: Sona in the Web Browser

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

A small Fastify server replaces Electron as the way to run Sona. It serves the existing Next.js
static export, a JSON API and the audio files on `127.0.0.1`. The UI keeps using `window.sona`; in a
browser it is a new `fetch` version. Business logic moves to a shared package, so Electron keeps
working from the same code until Phase 10.

## Technical Context

**Language/Version**: TypeScript 5, Node 26 LTS
**Primary Dependencies**: Fastify 5, @fastify/static 11 (both new, listed in Tech Stack), Next.js 15
static export, better-sqlite3 12.11 (upgrade from 11, needed for Node 26)
**Storage**: SQLite file plus an `audio/` folder in one data folder. Default
`~/Library/Application Support/sona-web/`, set with `SONA_DATA_DIR`
**Testing**: Vitest, with `fastify.inject` for the API
**Target Platform**: the Mac now, Ubuntu on Rumah in Phase 10
**Constraints**: listens on `127.0.0.1` only; no login yet; UI look unchanged
**Scale/Scope**: one learner

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass. Data stays in the data folder. No accounts, third-party storage or
  telemetry. Keys never sent to the browser. Outside services and the text they get do not change.
  Saved lessons, saved clips and review work when they are down.
- **Learner-owned content**: pass. No change to sources. SRT import keeps the file name.
- **Bounded review load**: pass. No new review work. New card limit 50, defined in one place.
- **Reading and listening**: pass. Same link; a missing clip falls back to text.
- **Complexity**: pass. A newer Node and SQLite driver, two small dependencies and one local process that the learner starts by hand.

Re-check after design: no change.

## Project Structure

```text
packages/services/          NEW. Moved from apps/desktop/src/main/{content,providers}
  src/content/
  src/providers/
  src/create-services.ts    builds all services from a database and a data folder
apps/server/                NEW
  src/index.ts              read env, run migrations, listen on 127.0.0.1
  src/app.ts                Fastify app (used by tests too)
  src/security.ts           Host and Origin checks
  src/routes/{shell,settings,content,reading,review,audio}.ts
apps/renderer/lib/web-api.ts   NEW. fetch version of WindowSona
apps/desktop/               stays; imports @sona/services
scripts/copy-desktop-data.mjs  NEW
tests/                      new server, web client, migration and copy tests
```

**Structure Decision**: a new `packages/services` package. Both shells need the same logic. A server
that imports from `apps/desktop` would break when the desktop app is removed in Phase 10.

## Design

See [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/web-api.md](./contracts/web-api.md) and [quickstart.md](./quickstart.md).

## Order of Work

0. Move to Node 26 and better-sqlite3 12.11. Run the tests and check that the desktop app still
   opens a copy of the data. Stop and report if it does not.
1. Make the current tests green (before any move), and remove the old compiled `.js`/`.d.ts` files
   in `packages/domain/src` that tests load instead of the `.ts` files.
2. Move services to `packages/services`. Tests stay green.
3. Server with shell routes, static files and security checks.
4. Data copy script and the file name migration.
5. Routes and web client: reading and audio, then review, content, settings.
6. UI changes: file picker, audio URL, theme.
7. Browser test with the copied data, README, Electron build check.

## Risks

| Risk | Answer |
|---|---|
| Opening a sentence with another voice or speed setting deletes its saved clip record (today's behaviour). After 2027-01-06 it cannot be made again. | Keep the logic. The files stay on disk, and the desktop data is untouched. Phase 8 makes all clips again. |
| better-sqlite3 13 crashes in Electron 33 (tested 2026-12-25) | Use 12.11, which ships builds for Node 26 and Electron 33. Check both in step 0. |
| `better-sqlite3` 12 is built for Node or for Electron, not both | The desktop start script already rebuilds. Run `npm rebuild better-sqlite3` after it. |
| `assetPrefix: './'` breaks nested pages | Sona has one page. Keep it, because Electron needs it. A test loads every asset. |
| Two tabs rate the same card | The client sends the due time it saw; the server refuses if it changed. |

## Complexity Tracking

No violations.
