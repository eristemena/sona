# Tasks: Sona in the Web Browser

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/web-api.md](./contracts/web-api.md)

No commit and no branch. `[P]` = can run in parallel. Run `npm test` at every checkpoint.

## Phase 1: Setup

- [x] T001 Add `.nvmrc` (26) and `engines` in `package.json`; upgrade to `better-sqlite3` 12.11 in `packages/data/package.json`
- [x] T002 Check the database loads in Node 26 and in Electron 33. Stop and ask if it fails
- [x] T003 Delete the old compiled `.js`, `.d.ts`, `.map` files in `packages/domain/src` and add a test or config that stops them coming back
- [x] T004 Fix the 12 failing tests. For each, decide if the test or the code is wrong; ask if the code is wrong in a way that changes behaviour
- [x] T005 Use one new-card limit: `packages/domain/src/content/review-pacing.ts` (50); remove the copy in `review-card-service.ts`

**Checkpoint**: 0 failing tests, typecheck and build pass.

## Phase 2: Foundation (needed by all stories)

- [x] T006 Move `apps/desktop/src/main/{content,providers}` to `packages/services/src/`; update imports in desktop and tests
- [x] T007 Add `packages/services/src/create-services.ts` and use it in `apps/desktop/src/main/index.ts`
- [x] T008 Add `apps/server` with `app.ts`, `index.ts` (127.0.0.1, `PORT` 5003, `SONA_DATA_DIR`), add `fastify` 5 and `@fastify/static` 11, add `npm run web`
- [x] T009 `apps/server/src/security.ts`: Host and Origin checks, JSON only, 2 MB body limit
- [x] T010 `apps/server/src/errors.ts`: plain messages, no paths or keys
- [x] T011 Serve `apps/renderer/out` from the server
- [x] T012 [P] `apps/renderer/lib/web-api.ts`: the `post` helper ("cannot reach the server") and install `window.sona` when Electron did not
- [x] T013 [P] `tests/integration/server-security.test.ts`: wrong Host, wrong Origin, not JSON, too large, every page asset loads

**Checkpoint**: the page opens in a browser.

## Phase 3: User Story 1, study saved lessons (P1)

- [x] T014 [US1] `packages/data/src/sqlite/migrations/008_web_audio_file_name.sql` and the `web` option in `run-migrations.ts`
- [x] T015 [US1] `scripts/copy-desktop-data.mjs` and `npm run web:copy-data`
- [x] T016 [P] [US1] Tests for the migration (run twice, NULL) and the copy script (source unchanged, existing target refused, `--replace`)
- [x] T017 [US1] Services store and return file names; a missing file is not a cache hit
- [x] T018 [US1] Rename `audioFilePath` to `audioUrl` in contracts, renderer and tests; Electron handlers return `file://` addresses (old full paths still work)
- [x] T019 [US1] `routes/audio.ts`: `GET /audio/:name` with range requests
- [x] T020 [US1] `routes/shell.ts` and `routes/reading.ts` with input schemas, plus `content.listLibraryItems` and `getContentBlocks`
- [x] T021 [US1] Web client for shell, reading and library lists; `keepalive` for progress and lookup log
- [x] T022 [US1] `tests/contract/web-api.test.ts`: routes, bad input, audio ranges, `../` names

**Checkpoint**: in a browser, an old clip plays with the highlight.

## Phase 4: User Story 2, review (P2)

- [x] T023 [US2] `expectedDueAt` in `SubmitReviewRatingInput`, `daily-review-service.ts` and `use-review-session.ts`
- [x] T024 [US2] `routes/review.ts` with input schemas, and the web client
- [x] T025 [P] [US2] `tests/contract/web-api.test.ts`: rating kept after restart, second tab refused

## Phase 5: User Story 3, add content (P3)

- [x] T026 [US3] Remove `browseSubtitleFile` and `filePath` from contract, preload, handlers and `add-content-dialog.tsx`; keep only the file picker; refuse empty or too large files
- [x] T027 [US3] `routes/content.ts` (import, generate, update, delete) with input schemas, and the web client
- [x] T028 [P] [US3] `tests/contract/web-api.test.ts`, and update the file picker tests

## Phase 6: User Story 4, settings and theme (P4)

- [x] T029 [US4] `routes/settings.ts` with input schemas, and the web client
- [x] T030 [US4] Theme in the browser with `prefers-color-scheme` in `web-api.ts`
- [x] T031 [P] [US4] `tests/contract/web-api.test.ts`: keys never in a response; theme follows the system

## Phase 7: Finish

- [x] T032 Check each screen shows the "cannot reach the server" message when the server is stopped
- [x] T033 [P] Update `README.md`, `.github/copilot-instructions.md`, `DESIGN.md` wording
- [x] T034 Browser test in Edge on a copy of the data, following `quickstart.md`
- [x] T035 Check the desktop app builds and opens a copy of the data (`--user-data-dir`), then rebuild `better-sqlite3` for Node
- [x] T036 Check the desktop data is byte for byte unchanged, and run the full tests, typecheck and build

## Order

Phases 1 and 2 first. Story 1 next. Stories 2, 3 and 4 then follow in that order, because they all
change `web-api.ts`.

## Phase: Convergence (2026-12-25)

Code compared with the spec by hand (the repo has no converge command). All found gaps are closed.

- [x] T037 Accept the `buffering` playback state in the save-progress route (FR-004)
- [x] T038 Show one "cannot reach the server" banner on every screen (FR-008)
- [x] T039 Test the routes that had no HTTP test: card edit, known words, grammar, exposure log (FR-002)

## Phase: Final checks (2026-12-25)

T013 and T034 were marked done too early. These tasks close them.

- [x] T040 Test that every file of the built page loads (T013)
- [x] T041 Browser, with the server blocked from the internet: old clips, jump, speed, continue after a reload, the same card in two tabs, a sentence without a clip (T034)
- [x] T042 Browser, on a copy of the data: article from URL, paste, edit, delete, add to deck, mark known and undo, re-seed (T034)
- [x] T043 Say why a lesson with review cards cannot be deleted (FR-008)
- [x] T044 Replace the "desktop bridge" messages (FR-008)
- [x] T045 Test that the theme follows the computer while the page is open (FR-011)
- [x] T046 Make the import dialog test wait for the library, because it failed at random (FR-014)
- [x] T047 Run analyze and correct the documents
- [x] T048 Save the place and the lookups when the page is closed or reloaded, and show Play after it (FR-004, edge case)
- [x] T049 Refuse a save or delete when another tab changed or deleted the lesson, with a clear message (FR-008, edge case)
- [x] T050 When the server is stopped, keep the open card, and do not say that nothing is due or that the library is empty (FR-008, edge case)
- [x] T051 Browser: missing clip, empty, too large and wrong subtitle files, server stopped, voice preview, key test, settings after a reload (US3, US4, edge cases)
- [x] T052 Generate sentences with `anthropic/claude-haiku-5.5`, because OpenRouter removed `anthropic/claude-3-5-haiku` (FR-002, US3)

Not checked in a browser: switching the Mac between light and dark while Sona is open. T045 tests it.

Known and left for later:

- "Test" says an OpenRouter key is valid even when it is not, as in the desktop app. It asks a public address.

- The page loads its font from `cdn.jsdelivr.net`, as the desktop app does.
- Article import also saves menu text from some pages, as the desktop app does.
