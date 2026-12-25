# Tasks: Login and Safety

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/login-and-safety.md](./contracts/login-and-safety.md)

No commit and no branch. `[P]` = can run in parallel. Tests are written with the code of each phase.
Run the tests and the type check at every checkpoint. **Mark a task done only when all of it was
really done.** Browser tasks need a real browser, not a unit test.

## Phase 1: Updates (FR-024)

- [x] T001 Run the tests, type check and build with Node 26 before any change, and write down the result
- [x] T002 Next.js 15.5.31 in `apps/renderer/package.json`, then `npm audit fix` (never `--force`). Check that `npm audit --omit=dev` shows nothing critical or high (FR-024)
  - Done by hand, package by package: `npm audit fix` changed far too much, so it was undone
- [x] T003 Add `@fastify/cookie` 11 to `apps/server/package.json`

**Checkpoint**: tests, type check and build are as green as in T001.

## Phase 2: Foundation (needed by all stories)

- [x] T004 [P] `packages/services/src/limits/attempt-counter.ts`: count in a time window, take before and give back after, time to wait, old entries removed from memory. Test with a false clock
- [x] T005 [P] `apps/server/src/password.ts`: scrypt hash and check, minimum 12 characters. Test: right, wrong, two hashes of one password differ, broken hash refused (FR-003)
- [x] T006 `apps/server/src/config.ts`: read `SONA_ENV_FILE`, check the file mode, password hash and public address. Plain message for each reason not to start (FR-004). Values do not go into `process.env`
- [x] T007 `apps/server/src/setup.ts` and `npm run web:setup`: password twice with hidden input, move keys from the web database, ask for missing keys, ask before replacing, write new file then rename, mode 600 (FR-003, FR-013)
- [x] T008 `createServices` takes the keys and the paid counter from outside; the desktop app keeps reading its own database
- [x] T009 `tests/setup/web-server.ts`: test server with a test password, logged in by default
- [x] T010 [P] Test for setup and config: file mode, no password, readable by others, keys moved, run twice, stopped halfway, nothing secret printed

**Checkpoint**: the server starts only with a good protected file.

## Phase 3: User Story 1, only I can open Sona (P1)

- [x] T011 [US1] `009_web_sessions.sql`, web data only, and `apps/server/src/sessions.ts`: create, check, renew at most once per hour, end, 30 days, ends with a new password (FR-005, FR-006, FR-007)
- [x] T012 [US1] `apps/server/src/login.ts`: one check in front of every route, before the body is read; `/api/login`, `/api/logout`; page requests go to `/login`; same 401 for existing and missing items (FR-001)
- [x] T013 [US1] `apps/server/login/`: small page in the current look, light and dark, phone-sized, works with a password manager, shows the reason of a refusal, no user name, sign-up or reset (FR-002, FR-008)
- [x] T014 [US1] `apps/server/src/security.ts`: accept `SONA_PUBLIC_URL` in Host and Origin; `Secure` cookie there (FR-021)
- [x] T015 [US1] Files behind the login say `private` and API answers `no-store`, never `public`
- [x] T016 [US1] `apps/renderer/lib/web-api.ts`: 401 opens `/login`, and nothing is shown as saved. `account.logOut` in the contract, and "Log out" in `sidebar-nav.tsx`, only in the browser
- [x] T017 [US1] `tests/integration/server-login.test.ts`: walk over **every** registered route without login, audio, page files, missing items; login, logout with a copied cookie, 30 days, server restart, new password, public address, cache headers, no app code in the login page, a call from another website refused (SC-001)

**Checkpoint**: nothing but the login page without a login.

## Phase 4: User Story 2, guessing is slow (P1)

- [x] T018 [US2] `apps/server/src/visitor.ts`: `X-Real-IP` only from `127.0.0.1` and only for the public address; IPv6 by /64; missing or wrong header shares one count (FR-011)
- [x] T019 [US2] Count 5 per 15 minutes for one visitor and 50 per hour for everyone, before the password is checked; 429 with the time to wait (FR-009, FR-010)
- [x] T020 [US2] `tests/integration/server-login-limit.test.ts`: right password refused while waiting, another visitor works, many addresses, logged-in device works, false `X-Forwarded-For` and `X-Real-IP`, 20 at the same moment, wait ends (SC-002)

**Checkpoint**: both login stories pass. This is the smallest safe version.

## Phase 5: User Story 3, my API keys are safe (P2)

- [x] T021 [US3] `packages/data/src/sqlite/remove-api-keys.ts` (migration 010): the server deletes a key only when the protected file has it, clears saved audio error texts, `secure_delete`, `VACUUM`, empties the `-wal` file, and records the step last (FR-012)
- [x] T022 [US3] Remove the key fields from `theme-settings.tsx`, the contract, `web-api.ts`, `routes/settings.ts`, the desktop preload and handlers; delete the unused `use-study-preferences.ts`. Show "key is set" or "key is not set", and keep "Test" (FR-014)
- [x] T023 [US3] `openrouter-settings-service.ts` asks `/api/v1/key` (FR-016)
- [x] T024 [US3] Own words for each failure in the OpenAI and OpenRouter providers; the service's text is dropped (FR-015)
- [x] T025 [US3] A clip that failed is tried again later instead of staying "unavailable" for ever
- [x] T026 [US3] Tests: search every byte of `sona.db`, `-wal` and `-shm` for the keys and parts of them, with a key replaced earlier and one in an old error text; stop between delete and clean-up; key missing in the file means no start; row counts unchanged; fake key refused; service text with a key part never reaches the answer or log; key fields refused with 400

**Checkpoint**: on a test database, no key is left and the services still get their key.

## Phase 6: User Story 4, safe article import (P2)

- [x] T027 [US4] `packages/services/src/providers/public-fetch.ts` as in research.md, used by `article-scraper.ts`, with a plain message for each reason (FR-018, FR-019, FR-020)
- [x] T028 [US4] `tests/integration/public-fetch.test.ts` with a local test web server: all special ranges, unusual forms, IPv6 forms of IPv4, a name with one internal and one public address, a name that changes its target, redirect to internal, 6 redirects, other ports and protocols, too slow, too large, too large after unpacking, a normal article (SC-006)
  - Also `article-source-hostile-page.test.ts`: a page that is slow on purpose

**Checkpoint**: 100% of the internal address list is refused.

## Phase 7: User Story 5, paid limit (P3)

- [x] T029 [US5] Count 100 per hour and 300 per day just before a real call in the three providers and the voice preview. One new clip counts as one (FR-017)
- [x] T030 [US5] The limit message reaches the reading, lookup, review, import and Settings screens. A refused clip or word is not saved as failed
- [x] T031 [US5] Tests with a pretend service: no call at the limit, message with the time, saved clip, saved word and review still work, works again after the wait

## Phase 8: Browser rules and finish

- [x] T032 Security headers in `security.ts`, with the hashes of the Next.js scripts calculated at start (FR-023)
- [x] T033 `apps/renderer/public/fonts/`: `PretendardVariable.woff2` from npm `pretendard` 1.3.9 and its licence; remove the CDN line from `globals.css` and `DESIGN.md` (FR-023)
- [x] T034 Test: headers on every kind of answer, every inline script allowed by its hash, no address of another website in the built page
- [x] T035 [P] `README.md` and `.github/copilot-instructions.md`: setup, protected file, change a key or the password. No server details
- [x] T036 Copy the real data to a folder outside the repo, with the source only read. Setup with a test password. Compare the row counts before and after, and search the copy for the keys without printing them (SC-004, SC-005)
- [x] T037 Browser test in Edge on that copy: every step of `quickstart.md`, and one path from import to study to review (FR-025, SC-003). List what was not tested
  - Not tested: a real phone, a browser restart, https behind a real proxy, the desktop app window. See `proof.md`
- [x] T038 Full tests, type check, build with the desktop app (FR-022, FR-026, FR-027, SC-007), and check that the desktop data is unchanged
- [x] T039 Check every requirement and success criterion one by one, with its proof
- [x] T040 Delete the copy, its protected file and the test password. Check that no secret is in the repo

## Order

Phases 1 and 2 first, then the stories in this order. Stories 1 and 2 belong together. Stories 3, 4
and 5 do not need each other, but 3 and 5 change the same providers, so 5 comes after 3.
