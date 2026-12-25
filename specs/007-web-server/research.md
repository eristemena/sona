# Research and Decisions

## API shape
**Decision**: one `POST /api/<group>/<method>` per `WindowSona` method, JSON body.
**Why**: it mirrors the contract one to one, so the client is small and typed. POST with a JSON body
also makes a browser ask permission before another site can send it.
**Rejected**: REST resources (more work, no user value); tRPC (new dependency).

## Input check
**Decision**: a Fastify JSON schema for every route, no extra properties. Body limit 2 MB.
**Why**: built in. Today several handlers pass input through with no check.

## Protection from other web pages
**Decision**: listen on `127.0.0.1`; refuse a `Host` that is not `127.0.0.1:<port>` or
`localhost:<port>`; refuse an `Origin` that is not one of those; accept only JSON bodies; send no
CORS headers.
**Why**: there is no login yet. The `Host` check stops DNS rebinding.

## Errors
**Decision**: expected errors return their plain message. Database and unknown errors return one
general message and are logged on the server. Keys are never logged.

## Shared code
**Decision**: new package `@sona/services`. See plan.md.

## Where clips are
**Decision**: services store a **file name**. Each shell turns it into something playable: the server
gives `/audio/<name>`, Electron gives a `file://` address. The UI field `audioFilePath` becomes
`audioUrl`. A stored full path (old desktop rows) is still accepted by Electron.
**Why**: Electron keeps working without changing the real desktop data.
**Also**: a ready row whose file is missing is treated as not cached.

## File name migration
**Decision**: migration `008_web_audio_file_name` cuts each stored path to its file name. Only the
server runs it (`runShellMigrations(db, { web: true })`).
**Why**: if Electron ran it, starting the old app would rewrite the real desktop data.
**Note**: the desktop data has clips in two folders, `audio-cache` (112 files) and
`reading-audio-cache` (3 files). The copy script puts both in `audio/`. Names do not clash.

## Copying the desktop data
**Decision**: a script copies `sona.db` and its `-wal` file to the target, checkpoints the **copy**,
and copies both audio folders. It never opens the source database. It refuses an existing target
unless `--replace` is given, and then keeps the old folder under a new name.
**Why**: a read-only SQLite open of this database fails, and opening it for writing would change it.
Quit the desktop app before copying.

## Theme
**Decision**: the server stores only the choice. The browser resolves "system" with
`prefers-color-scheme` and listens for changes.

## Saving when the page closes
**Decision**: reading progress and lookup log requests use `keepalive`.

## Two tabs
**Decision**: `submitRating` gets an optional `expectedDueAt`. If the card's due time is different,
the server answers "This card was already reviewed." Other edits: last write wins; a deleted item
gives a "not found" message.

## Node version
**Decision**: Node 26 LTS, with `.nvmrc` and `engines` in `package.json`.
**Why**: it is the newest LTS (since 2026-10-28, supported until 2029-04-30). Node 22 is in
maintenance and ends on 2027-04-30.
**Effect**: better-sqlite3 11.10 has no build for Node 26. It goes to 12.11.
**Rejected**: better-sqlite3 13. Tested 2026-12-25: it works in Node 22 and 26, but crashes (exit
139) in Electron 33, because it needs Node-API 10 and Electron 33 has 9. Move to 13 after Phase 10,
when Electron is gone.
**Rumah (Phase 10)**: install Node 26 next to 22 in `/opt/node`. Tally stays on 22.
