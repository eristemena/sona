# Sona

Sona is a private Korean study web app. The repository is a TypeScript monorepo containing a small Fastify server with a Next.js static-export renderer, local SQLite persistence, Azure Speech for the Korean voice, and the Claude API for new lessons, words and grammar.

The product direction is intentionally narrow:

- The learner owns the server and the data
- Learner-owned source material and provenance
- No telemetry or third-party cloud storage; API keys stay on the server
- Study screens for a computer and a phone, with calm, durable UI

## Features

- **Content library** with article paste, subtitle (SRT) import, and LLM-generated practice content
- **Reading interface** with synchronized TTS audio playback, word-level highlighting, and inline annotations
- **Spaced-repetition review** using FSRS scheduling with daily vocabulary cards, recall ratings, and sentence audio
- **Listen and build**: hear a line of a lesson without its text, then put its words in the order of the voice. It uses the lines and the clips that are there already
- **Unified audio cache** so reading, review, and listen and build share a single content-addressed TTS cache
- **Meanings in English or Indonesian**: one switch in Settings for cards, tapped words and lines. The app itself is in English. Claude writes the cards that miss the language after one tap, with the price beside it. `npm run try-indonesian` writes the Indonesian of invented texts to a file, so a person can read it first
- **Known word tracking** with onboarding seed packs and manual marking
- **Home dashboard** with daily review summary and resume-reading entry points
- **Settings** for theme preference, a test of the API keys and a sample of the voice
- **Login** with one password, with a limit on wrong passwords and on paid requests
- Saved lessons and old audio work without API keys

## Prerequisites

- Node.js 26 (`nvm use`)
- npm
- macOS for `npm run deploy` and the backup job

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

It saves them in `~/.config/sona/sona.env`, which only you can read. What you type is not shown.

Run the web app, then open <http://127.0.0.1:5003> and log in:

```bash
npm run web
```

It listens on this computer only. Its data is in `~/Library/Application Support/sona-web/`. Set `PORT`, `SONA_DATA_DIR` or `SONA_ENV_FILE` to change them.

To change the password or a key, run `npm run web:setup` again and restart Sona. A new password logs out all devices.

To open Sona from the Internet, put a web proxy with https in front of it and add its address to the file, for example `SONA_PUBLIC_URL="https://sona.example.com"`. The proxy must run on the same computer, keep `Host` as it is, and always set `X-Real-IP` to the visitor's address.

To have Sona on an iPhone with its own icon and without the address bar: log in in Safari, tap Share, then "Add to Home Screen". The screen stays on while a lesson plays, from iOS 18.4. The page needs https for this. On Android: log in in Chrome, open the menu, then "Add to Home screen" and "Install".

Renderer-only development:

```bash
npm run dev:renderer
```

## Run Sona on a Server

The server needs Ubuntu 22.04 or newer, systemd, nginx, and Node 26 in `/opt/node/v26.x.x/`. It also needs something in front with https that sends the name of Sona to nginx on `127.0.0.1:80`, like a Cloudflare tunnel. This Mac needs to reach it with `ssh`, with `sudo` there. Everything is built on this Mac, so the server never runs `npm`.

Write the real names in `~/.config/sona/deploy.env`. They never go in this repository:

```bash
SONA_SERVER="user@server.example.com"
SONA_PUBLIC_NAME="sona.example.com"
```

First time, in this order:

1. Choose the study data: a backup that you opened with `npm run backup:restore` (see below), or `~/Library/Application Support/sona-web` of the web app on this Mac. Stop that web app first.
2. `npm run deploy -- --setup` makes the services and installs the first version. Sona does not run yet.
3. `npm run server:password` asks for the password and the keys, hidden. The keys can also come from the Keychain, see below.
4. `npm run deploy -- --data "<data folder>"` sends the data and starts Sona.
5. On the server: `sudo sona-admin publish`. It needs a simple nginx site for the name first, and keeps it for the way back.

After that:

- **New version**: `npm run deploy`. The server makes a backup, tries the new version on a copy of the data, and also tries the old version on that copy. If something fails, the version from before stays.
- **Go back**: `npm run deploy -- --back`. The data does not change.
- **New password**: `npm run server:password`.
- **Voice key**: `npm run server:voice-key` sends the Azure Speech key from the Keychain of this Mac (item `sona-azure-speech`, account `sona`) and never shows it. Sona keeps to the 20 requests a minute of the free tier.
- **Claude key**: `npm run server:claude-key` does the same for the key of the Claude API (item `sona-claude-api`, account `sona`). All text uses one model, `TEXT_MODEL` in `packages/domain/src/content/generation-request.ts`.
- **Take a key out**: `sudo sona-admin remove-key <name>` on the server.
- **Old clips in the new voice**: `sudo sona-admin renew-clips` on the server. It first keeps a copy of everything, then makes a slow and a normal clip of each sentence, at most 15 clips a minute. Sona keeps running, and it can stop and start again.
- **How it is**: `sudo sona-admin status` on the server. `sudo sona-admin` alone shows every command.

### Backup and Restore

The server makes a backup of the data and all clips every night at 03:30 and keeps 14 days in `/var/backups/sona`. A backup has no API key and no password in it.

`scripts/mac-backup.sh install` starts a job on this Mac that gets the newest backup every hour, for example into Google Drive. It shows a message when the newest one is more than 2 days old. The top of that file says which settings it needs. Its key can only read backups: `sudo sona-admin backup-key add < backup_key.pub` on the server.

To open a backup on this Mac in a new folder and check every file:

```bash
npm run backup:restore -- sona-2026-12-26-033000.tar.gz ~/Desktop/sona-restored
```

To put it on the server: `npm run deploy -- --data ~/Desktop/sona-restored --replace`. The data that was there is kept in a folder next to it. After a total loss, do the first-time steps 2 to 5 on a new server, with this folder in step 4 and the API keys typed in step 3.

### Test the Server Part

`tests/container/run.sh` makes a pretend server with Podman and tests all of this in about 2 minutes, with crashes, a full disk and bad versions.

## Workspace Scripts

- `npm test` runs the Vitest suite
- `npm run test:watch` runs Vitest in watch mode
- `npm run build` builds all packages, the renderer, and the server
- `npm run typecheck` typechecks all workspaces
- `npm run web` builds everything and starts the web server
- `npm run web:setup` sets the password and the API keys of the web app
- `npm run deploy` puts a new version on the server, `-- --back` goes back
- `npm run server:password` sets the password on the server
- `npm run server:voice-key` sends the voice key to the server
- `npm run server:claude-key` sends the Claude key to the server
- `npm run backup:restore` opens and checks a backup
- `npm run dev:renderer` starts the renderer dev server
- `npm run spike:tokenizer` runs the tokenizer spike
- `npm run spike:llm-fallback` runs the fallback-spec generator
- `npm run spike:sqlite-concurrency` runs the SQLite concurrency spike

## Repository Layout

```text
apps/
  renderer/    Next.js renderer and UI
  server/      Fastify web server

packages/
  data/        SQLite access, migrations, repository, workloads
  domain/      Shared contracts, content models, review logic, settings
  integrations/ LLM and TTS provider adapters
  services/    Study logic of the server

spikes/
  tokenizer/
  llm-fallback/
  sqlite-concurrency/

deploy/        What runs on the server: sona-admin, services, nginx site

tests/
  container/   The server part on a pretend server
  contract/    Schema and API contract coverage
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
  009-go-live/
  010-voice-and-ai/
  011-redesign/
  012-slower-voice/
```

## Specifications

The repo uses Spec Kit artifacts as the planning source of truth. Each spec directory documents a feature phase from analysis through implementation.

Useful documents:

- `DESIGN.md` defines the UI direction, tokens, layout, and interaction style
- `.specify/memory/constitution.md` defines the non-negotiable product and architecture constraints

## Architecture Notes

- Only the server reads SQLite
- The renderer uses one typed contract, `window.sona`, over HTTP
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
