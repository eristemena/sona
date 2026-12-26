# Tasks: Go Live

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/server-commands.md](./contracts/server-commands.md)

No commit, no push and no branch without the owner's word. `[P]` = can run in parallel. Tests are
written with the code of each phase. **Mark a task done only when all of it was really done.**
**[YES]** = changes the server or an account: show the exact change and wait for the owner's own yes.

## Phase 1: Start

- [x] T001 Run tests, type check and build with Node 26 before any change, and write down the result
- [x] T002 Write down how every other site on the server answers now (status code of each name), with a small script in the scratch folder, so it can run before and after each server step (FR-017, SC-007)
- [x] T003 [P] Test early if a macOS background job may write in the Google Drive folder and show a message, with a test file that is removed after

## Phase 2: User Story 6, icon (P3, small and needed by the first release)

- [x] T004 [US6] Copy `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and `icon-192.png` to `apps/server/login/`, and add exactly these four to the list in `apps/server/src/login.ts`
- [x] T005 [US6] Icon tags in `apps/server/login/index.html` and `apps/renderer/app/layout.tsx`
- [x] T006 [US6] `tests/integration/server-login.test.ts`: the walk over every route allows exactly these four more; each opens without a login with the right type; other addresses next to them are refused (FR-028, FR-009)

## Phase 3: User Story 1, the move (P1)

- [x] T007 [US1] `scripts/prepare-move.ts`, final copy: refuse while the desktop app or any program has a database open; copy both databases and all audio folders; folder mode 700; checksums of the source before and after are the same (FR-004, FR-005)
- [x] T008 [US1] Join: run the web migrations on second copies, add cards whose word is not in the main data, tie a card to the same sentence in the main data or bring its lesson with its clips (FR-003)
- [x] T009 [US1] Take the keys out with `removeApiKeys`, put them in their own file (mode 600), and search every byte of the prepared data for each key and parts of it, without printing one (FR-006)
- [x] T010 [US1] Compare each row of every table and the content of each clip with the source. Write a report. Stop at a difference that is not on the list of research.md (FR-001, FR-002)
- [x] T011 [US1] `tests/integration/prepare-move.test.ts`: normal move; open database refused; a removed row, a changed row and a missing clip each stop the move; same sentence is reused; no key left; source unchanged; runs again after a stop
- [x] T012 [US1] Run it on copies of the real data as a rehearsal, start Sona on the result **without API keys**, and look at an added lesson, an added card, an old clip and a review in Edge. What needs a key says so, and the rest works

**Checkpoint**: the numbers of data-model.md, and no unexpected difference.

## Phase 4: User Story 4, backup and restore (P1)

- [x] T013 [US4] `apps/server/src/backup-command.ts`: SQLite online backup, checks (integrity, foreign keys, no key settings, every clip there), one packed file, other name until complete, clean up after 14 days only after a good new one (FR-018, FR-019, FR-024)
- [x] T014 [US4] `backup-command.ts open` and `npm run backup:restore`: open in a new folder, check, show the counts, never overwrite (FR-023)
- [x] T015 [US4] `tests/integration/backup-restore.test.ts`: backup while another connection writes; same rows and clips after the restore; damaged file refused; missing clip refused; a failed backup removes nothing; day 15 goes away
- [x] T016 [US4] `deploy/send-backup.sh`: only `newest` and `get` (FR-021)
- [x] T017 [US4] `scripts/mac-backup.sh` with an installer for the background job: ask every hour, check the checksum, final name at the end, keep 14, message when the newest is older than 2 days or Google Drive is not running, at most one message a day (FR-020, FR-022)

## Phase 5: User Stories 2, 3 and 5, the server part (P1, P2)

- [x] T018 [US3] `deploy/sona.service`, `sona-backup.service`, `sona-backup.timer` as in research.md (FR-013, FR-014, FR-015)
- [x] T019 [US2] `deploy/nginx.conf`: local addresses only, `Host` kept, `X-Real-IP` always from `CF-Connecting-IP` (FR-010, FR-011, FR-012)
- [x] T020 [US5] `deploy/server.sh` with all commands of the contract (FR-025, FR-026, FR-027)
- [x] T021 [US5] `scripts/deploy.mjs`: build, only the needed files and packages, `better-sqlite3` for Linux x64, one archive with a checksum, send, install, `--back`. Names and addresses come from `~/.config/sona/deploy.env` (FR-025, FR-029)
- [x] T022 [US3] `npm run server:password`: sends the keys over SSH from their own file, then hidden password. `apps/server/src/setup.ts`: end text that fits a server too (FR-016)
- [x] T023 [US5] Look into the archive: no database, audio, env file, test data or desktop code. Start the Linux x64 files in an x64 container
- [x] T024 [US3] `tests/container/`: Ubuntu 22.04 with systemd and nginx, started by one command. Setup two times, password, load data, install, kill (30 seconds), restart of the container, still logged in, memory limit, write outside the data folder refused, private and own public address refused
- [x] T025 [US5] In the container: a version that does not start, a version whose data the old one cannot read, `rollback` in less than 1 minute with a review made in between, wrong checksum
- [x] T026 [US2] In the container: false `X-Real-IP` and `X-Forwarded-For` from a visitor are not counted; the public name asked on another network address gives no Sona
- [x] T027 [US4] In the container: nightly backup by the timer, backup during writes, full disk, backup key cannot open a shell, a tunnel, another file or another command; `undo` keeps data and backups
- [x] T027a [US2] One password check at a time (`apps/server/src/password.ts`). `tests/integration/server-parallel-login.test.ts`, and in the container: 5 and 50 wrong passwords at once do not stop Sona, the limit still counts (FR-011, FR-014)

**Checkpoint**: everything works without the real server.

## Phase 6: Full check on the Mac

- [x] T028 `README.md`: run Sona on a server, update, go back, backup, restore, total loss. No real names (FR-023, FR-029)
- [x] T029 Full tests, type check, build, `npm audit --omit=dev`. Search the changed files for server details, keys and study data (FR-029, FR-031, SC-008)

## Phase 7: On the server, with a test copy of the data

- [x] T030 [YES] Step A: `setup` and the first release, not started. Other sites the same before and after
- [x] T031 [YES] Step B: the owner runs `npm run server:password` alone. Check only mode and owner of the file (FR-016)
- [x] T032 [YES] Step C: load the rehearsal data and start Sona. Check service, memory, log, kill and return, block on private and own addresses (FR-013, FR-014, FR-015, SC-003)
- [x] T033 [YES] Step D: `publish`. Other sites the same before and after. Tell the owner: this is a **test copy**, reviews made here are deleted at the final move
- [x] T034 [US2] At the public address without a login: pages, API, clips, page files, made-up addresses, four icon files; the same clip again after the owner played it; Cloudflare's header says nothing was kept; the page is not changed on the way (FR-009, FR-010, SC-002)
- [x] T035 [US2] Wrong passwords from two networks; the server asked directly by its number (FR-011, FR-012)
- [x] T036 [US1] In Edge: import, study, explain, add a card, review, old clip, new sentences with the time they take (FR-008)
- [x] T037 [US1] The owner, on a real phone (say again that it is a test copy): log in, close the browser, still logged in
- [x] T038 [YES] [US5] Put a second version live and go back on the server, with the time (FR-027, SC-006)
- [x] T039 [YES] [US4] Step E: the backup key and the Mac's background job. First file in Google Drive with the same checksum

## Phase 8: The final move

- [x] T040 [US1] Tell the owner clearly: stop using the desktop app now. Close it
- [x] T041 [US1] Final copy, join and compare directly after that. Show the report
- [x] T042 [YES] [US1] Load the final data in place of the test copy. Compare a backup from the server with the prepared data, table by table and clip by clip (SC-001)
- [x] T043 [YES] [US7] Put the installed desktop app away (FR-007). Delete the file with the keys. Keep the final copy and the prepared data
- [x] T044 [US1] The owner logs in again (the test logins are gone) and studies

## Phase 9: The next days

- [x] T044a [US4] On 25 December, with the newest backup of that day from Google Drive: restore it on the Mac, open Sona on it, compare (FR-023, SC-005)
- [x] T045 [US4] The next morning: new backup on the server and in Google Drive. Restore it on the Mac, open Sona on it, compare (FR-018, FR-020, FR-023, SC-004, SC-005)
- [x] T045a [YES] [US4] Delete the prepared data and the rehearsal data on the Mac, and the test copy on the server. The final copy stays
- [x] T046 Check every requirement and success criterion one by one, with its proof, in `proof.md`. Say what was not tested
- [x] T047 List every changed screen, message and setting for the designer session
- [ ] T048 [YES] [US7] *(27 December: everything is done, but not live yet.)* After the owner's yes: remove `apps/desktop`, its tests and mock, the desktop scripts, packages and words in README and `.github/copilot-instructions.md`. Full tests and build. Put this version live (FR-030)

## Order

Phase 1 first. Phase 2 is small and goes in the first release. Phases 3 and 4 do not need each other.
Phase 5 needs Phase 4. No server step before Phase 6 is green. Steps A to E go in this order. T040 to
T043 go directly one after the other. T048 waits for the owner.
