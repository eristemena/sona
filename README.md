# Sona

Sona is a private Korean study web app. The repository is a TypeScript monorepo containing a small Fastify server with a Next.js static-export renderer (and the older Electron app, kept as a way back), local SQLite persistence, OpenAI TTS integration, and OpenRouter LLM integration for annotations and content generation.

The product direction is intentionally narrow:

- The learner owns the server and the data
- Learner-owned source material and provenance
- No telemetry or third-party cloud storage; API keys stay on the server
- Desktop-first study flows with calm, durable UI

## Features

- **Content library** with article paste, subtitle (SRT) import, and LLM-generated practice content
- **Reading interface** with synchronized TTS audio playback, word-level highlighting, and inline annotations
- **Spaced-repetition review** using FSRS scheduling with daily vocabulary cards, recall ratings, and sentence audio
- **Unified audio cache** so reading and review share a single content-addressed TTS cache
- **Known word tracking** with onboarding seed packs and manual marking
- **Home dashboard** with daily review summary and resume-reading entry points
- **Settings** for theme preference, a test of the API keys, TTS voice and mode selection
- **Login** with one password, with a limit on wrong passwords and on paid requests
- Saved lessons and old audio work without API keys

## Prerequisites

- Node.js 26 (`nvm use`)
- npm
- macOS for the current desktop packaging flow

## Getting Started

Install dependencies:

```bash
npm install
```

Run the test suite:

```bash
npm test
```

Build all workspaces:

```bash
npm run build
```

Set the password and the API keys, once:

```bash
npm run web:setup
```

It saves them in `~/.config/sona/sona.env`, which only you can read. Keys that are still in the web data are moved there. What you type is not shown.

Run the web app, then open <http://127.0.0.1:5003> and log in:

```bash
npm run web
```

It listens on this computer only. Its data is in `~/Library/Application Support/sona-web/`. Set `PORT`, `SONA_DATA_DIR` or `SONA_ENV_FILE` to change them.

To change the password or a key, run `npm run web:setup` again and restart Sona. A new password logs out all devices.

To open Sona from the Internet, put a web proxy with https in front of it and add its address to the file, for example `SONA_PUBLIC_URL="https://sona.example.com"`. The proxy must run on the same computer, keep `Host` as it is, and always set `X-Real-IP` to the visitor's address.

To copy your desktop data into the web app (quit the desktop app first; the desktop data is only read):

```bash
npm run web:copy-data
```

Add `-- --replace` to copy again. The old web data is kept as a backup folder. The copy has the API keys of the desktop app in it, so run `npm run web:setup` after it. Sona takes them out of the web data at its next start, but a backup folder still has them: delete it when you do not need it.

The desktop app is built for Electron's SQLite. After `npm run rebuild:native` in `apps/desktop`, run `npm rebuild better-sqlite3` before you use the web app or the tests again.

Launch the desktop app:

```bash
npm run dev:desktop
```

Package the desktop app:

```bash
npm run package:desktop
```

Renderer-only development:

```bash
npm run dev:renderer
```

## Workspace Scripts

- `npm test` runs the Vitest suite
- `npm run test:watch` runs Vitest in watch mode
- `npm run build` builds all packages, the renderer, the desktop app, and the server
- `npm run typecheck` typechecks all workspaces
- `npm run web` builds everything and starts the web server
- `npm run web:setup` sets the password and the API keys of the web app
- `npm run web:copy-data` copies the desktop data for the web app
- `npm run dev:renderer` starts the renderer dev server
- `npm run dev:desktop` builds all packages then starts the Electron app
- `npm run package:desktop` builds and packages the macOS desktop app
- `npm run wipe:library` resets the content library while preserving settings
- `npm run spike:tokenizer` runs the tokenizer spike
- `npm run spike:llm-fallback` runs the fallback-spec generator
- `npm run spike:sqlite-concurrency` runs the SQLite concurrency spike

## Repository Layout

```text
apps/
  desktop/     Electron main process, preload bridge, packaging config
  renderer/    Next.js renderer and UI
  server/      Fastify web server

packages/
  data/        SQLite access, migrations, repository, workloads
  domain/      Shared contracts, content models, review logic, settings
  integrations/ LLM and TTS provider adapters (OpenAI, OpenRouter)
  services/    Study logic shared by the server and the desktop app

spikes/
  tokenizer/
  llm-fallback/
  sqlite-concurrency/

tests/
  contract/    Bridge, schema, and API contract coverage
  integration/ Feature integration coverage
  benchmark/   Spike benchmark coverage

specs/
  001-feasibility-spike-foundation/
  002-desktop-app-shell/
  003-add-content-library/
  004-sync-reading-audio/
  005-daily-vocabulary-review/
  006-home-library-settings/
  007-web-server/
  008-login-and-safety/
```

## Specifications

The repo uses Spec Kit artifacts as the planning source of truth. Each spec directory documents a feature phase from analysis through implementation.

Useful documents:

- `DESIGN.md` defines the UI direction, tokens, layout, and interaction style
- `.specify/memory/constitution.md` defines the non-negotiable product and architecture constraints

## Architecture Notes

- Only the server (or the Electron main process) reads SQLite
- The renderer uses one typed contract, `window.sona`: HTTP in the browser, preload bridge in Electron
- TTS audio is content-addressed on disk so reading and review share cached files
- Review scheduling uses the FSRS algorithm with per-card difficulty and stability tracking
- Background workloads handle annotation refresh, reading-exposure logging, and SRS harvesting

## Product Principles

Sona is governed by a small set of product rules that shape all work:

- Learner-owned server
- Learner-owned content pipeline
- Bounded review load
- Reading and listening reinforce each other
- Personal-use simplicity with public-ready architecture

If you are extending the app, read the constitution and the active feature spec before changing persistence, scheduling, provenance, import or export behavior, or any TTS and LLM path.
