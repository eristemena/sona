# Tasks: Listen and Build

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that
another session passes on does not count.

No branch, no worktree, no push. No commit without the owner's word. **Mark a task done only when all of it was really done.**

All lines in tests are invented. All tests use a pretend Claude and a pretend voice.

## Phase 1: Before the code

- [x] T001 **[YES]** The spec, with the choices A to D. *Yes on 2026-12-27, with the advice for all four*
- [x] T002 Ask the designer about "Finish", the page without a line, "Loading..." on a phone, and the shorter phone texts. *Answered on 2026-12-27, with pictures*
- [x] T003 **[YES]** Start with the code, after the owner saw the plan and the tasks. *Yes on 2026-12-27*
- [x] T004 `git status`: no work of another session in the folder. All tests and the type check with Node 26. Write down the numbers. *142 files, 969 tests; one ran out of time on a busy Mac and passed alone*
- [x] T005 Keep a build of the old code outside the repo. Measure Today, Review and Reading with invented data at 390, 768 and 1440 px, light and dark (SC-009)

## Phase 2: What all stories need

### Tests first

- [x] T006 [P] `tests/integration/build-line-words.test.ts`: signs at the start, at the end, in the middle ("3.5"), quotes and brackets inside, a part with only signs, numbers, English words, more than one space; 2, 3, 10 and 11 words; all words equal; no Korean; the place of each word in the line (FR-004, FR-008). See it fail
- [x] T007 [P] `tests/setup/listen.ts`, then `tests/integration/build-line-round.test.ts`, which lines: heard or not, no clip, a clip without its file, only the old HD clip, only the other speed, an edited line with and without a new clip, a deleted line; the same text in two lessons; few words first; 5, 3 and no line; not a line of the round before, and not its copy; how many more; no request to Azure or Claude (FR-004 to FR-007). See it fail
- [x] T008 [P] The same file, the clip: the other speed is made one time; a saved one costs nothing; the line is gone; the line was changed; no key; the limit; the times belong to the words of the round (FR-022, FR-024). See it fail
- [x] T009 [P] The address: `server-pages.test.ts`, `page-addresses.test.tsx` and the list of closed addresses in `server-login.test.ts`; the two requests in `tests/contract/web-api.test.ts` (FR-036). See it fail

### Build

- [x] T010 `packages/domain/src/content/build-line.ts` (FR-004, FR-008)
- [x] T011 `packages/data/src/sqlite/build-line-repository.ts`, `packages/services/src/content/build-line-service.ts`, `packages/services/src/create-services.ts` (FR-004 to FR-007, FR-024)
- [x] T012 `packages/domain/src/contracts/window-sona.ts`, `apps/server/src/routes/listen.ts`, `apps/server/src/app.ts`, `apps/renderer/lib/web-api.ts`
- [x] T013 `/listen` in `apps/renderer/lib/address.ts`, `apps/server/src/pages.ts` and `apps/renderer/components/shell/app-shell.tsx`, with the menus and the number after Review (FR-036, FR-037)

## Phase 3: User Story 1 - Hear a line and build it (P1)

**Goal**: one line, from "Play the line" to the real line.
**Test alone**: open `/listen` with one invented line and a pretend voice.

### Tests first

- [x] T014 [P] [US1] `build-line-words.test.ts`, the order: never the right one, also not by text; place, take back, take back the last one; a free place in the middle; "Check" with 0, 1 and 2 words that stay; two equal words changed with each other; "Next word" in each case of FR-015, with a copy, and when all is right (FR-009 to FR-011, FR-013, FR-015). See it fail
- [x] T015 [P] [US1] `tests/integration/listen-line.test.tsx`: no word before the voice ended, also after a pause; all texts of a computer and of a phone; "Check" at 45% does nothing; nothing about right or wrong before "Check"; "Show the line" is the same page; the voice says the line once more, with the yellow word; "Next line" does nothing in the first half second (FR-012, FR-014, FR-016 to FR-018, FR-023). See it fail. *The browser showed one more: the paper of line 2 was too narrow. It has a test now*
- [x] T016 [US1] The same file, the hidden answer: read all texts, labels, titles and attributes of the page in each step, and the title of the tab. No line, no lesson, no English, no yellow word. Before the words: the same page for a line of 3 and of 10 words (FR-026 to FR-028, SC-003). See it fail

### Build

- [x] T017 [US1] `apps/renderer/lib/build-words.ts` (FR-009 to FR-015)
- [x] T018 [US1] `apps/renderer/lib/use-build-voice.ts`: Play, Pause, the first listen, the speed, the yellow word (FR-017, FR-018, FR-022 to FR-025)
- [x] T019 [US1] `apps/renderer/lib/use-build-round.ts` and `apps/renderer/components/listen/`: the page, the paper, the words, the voice at the bottom; `review-header.tsx`

### Check

- [x] T020 [US1] In a browser next to the pictures: each step at 1440, 768, 641, 390 and 320 px, light and dark. 10 words at 390 × 680 and 320 × 640 px. Each touch area has 44 px (FR-044, SC-006)

## Phase 4: User Story 2 - A round from Today (P1)

**Goal**: one tap on Today starts a round, and it has a small end.
**Test alone**: open Today with heard lines, and play a round.

### Tests first

- [x] T021 [P] [US2] `today-data.test.ts` and `today-page.test.tsx`: the part is there or not; no number; the filled button stays the one of the card or of the lesson; 3 or 5 saved words; "Start" opens `/listen` (FR-001 to FR-003). See it fail
- [x] T022 [P] [US2] `tests/integration/listen-round.test.tsx`: "line 2 of 5" and the squares; "Finish" on the last line; the end with 5, 3 and 1 line; "5 more lines", "3 more lines", and no more; the new round waits for a tap; no line at all; the round cannot be loaded, also the second one; "Stop for now", Back and a refresh; the menus and the number after Review, also on the page without a line (FR-005, FR-006, FR-017, FR-031, FR-032, FR-037). See it fail
- [x] T023 [US2] `build-line-round.test.ts`: a whole round on the real server with a pretend voice. All tables before and after are the same (FR-033, SC-004), and nothing is asked from Azure or Claude (SC-005). See it fail

### Build

- [x] T024 [US2] `packages/domain/src/content/home-dashboard.ts`, `packages/services/src/content/daily-review-service.ts`, `apps/renderer/components/review/home-dashboard-screen.tsx` (FR-001 to FR-003)
- [x] T025 [US2] The end, "5 more lines", the page without a line, and the errors, in `use-build-round.ts` and `components/listen/` (FR-005, FR-006, FR-031, FR-032)

### Check

- [x] T026 [US2] In a browser next to the pictures: Today with and without the part, the end, the page without a line, at the same widths, light and dark

## Phase 5: User Story 3 - The voice does not start (P2)

**Goal**: a round is never stuck.
**Test alone**: a browser that refuses, a clip that comes late, a clip that is gone.

### Tests first

- [x] T027 [US3] `tests/integration/listen-voice.test.tsx`: line 2 starts by itself, with one audio element for all lines; refused; 3 seconds, and the clip that comes after that stays silent; no clip; broken off; nothing is red without a tap, and the reason is red after one; "Loading..." after 500 ms in its three places, and a tap that stops the wait; a pause from outside; Play goes on at the same place; a failure while the owner builds; the other speed while the voice speaks, while it is silent, and when it fails; the line was changed or deleted; leaving the page stops the voice (FR-017 to FR-025). See it fail

### Build

- [x] T028 [US3] The start by itself, the next clip one line ahead, the way out and the reasons, in `use-build-voice.ts` and `use-build-round.ts` (FR-017 to FR-021)

## Phase 6: User Story 4 - The round stays (P2)

**Goal**: a locked phone or a new version does not end a round.
**Test alone**: 2 placed words, 6 minutes away, another version on the server.

### Tests first

- [x] T029 [P] [US4] `come-back.test.tsx`: line 3 with 2 placed words after 6 minutes and on a new day; the end page gets a fresh number after Review (FR-034, SC-007)
- [x] T030 [P] [US4] `new-version.test.tsx`: no loading in a round, nor with "5 more lines"; it loads at the next page; not while the place of a lesson is still being saved (FR-035). See the last one fail

*Some of these pass at once, because nothing has to be written for them. Then break the rule by hand one time, to see that the test finds it.*

### Build

- [x] T031 [US4] The guard in `apps/renderer/lib/use-return.ts` (FR-035)

## Phase 7: User Story 5 - The English of the line (P3)

**Goal**: the owner can read what the line means.
**Test alone**: one line with saved English, one without, and a pretend Claude.

### Tests first

- [x] T032 [US5] `tests/integration/listen-english.test.tsx`: saved English without a tap; the button without it, and no request; the tap; another line of the same lesson in this round has its English then; waiting, a reason, "Try again", the limit; a changed line has no "Reload"; the link opens the lesson at the saved place and changes nothing (FR-029, FR-030). See it fail

### Build

- [x] T033 [US5] `apps/renderer/lib/use-line-english.ts` and `components/listen/`. The tests of the English in Reading stay as they are, and pass (FR-029, FR-030)

## Phase 8: Keys, focus and names

- [x] T034 `tests/integration/listen-keys.test.tsx`: 1 to 9 and 0; Backspace; Enter from the page, a word, a placed word, the voice button, "Next word" and the link; H and ㅗ, also as `Process`; Space; a key that is held; Ctrl, Cmd and Alt; the focus after each step of FR-041; the names of words and places; which text is read and which is not; a whole round with only the keys (FR-038 to FR-043, SC-008). See it fail
- [x] T035 `apps/renderer/lib/use-build-keys.ts`, and the focus and the names in `components/listen/` (FR-038 to FR-044)

## Phase 9: Everything together

- [x] T036 [P] `DESIGN.md` of the repo: Today, the page, the keys, with the answer of the designer. The texts are the ones of the app
- [x] T037 [P] `README.md`: one or two lines about the page
- [x] T038 Measure Today without the part, Review and Reading again, and compare with T005: no difference (SC-009). *36 pictures: Today, Review with its answer and end, Reading with and without the English, at 390, 768 and 1440 px, light and dark. The same pixel by pixel*
- [x] T039 All tests with Node 26, the type check, the builds, the container test, `npm audit --omit=dev`. Write down the numbers. *149 files, 1113 tests, all passed. Container: 95 of 95. Audit: 0*
- [x] T040 A copy of a backup, on a server without keys: how many lines can be used in Slow and Normal; one round; all tables of SC-004 before and after; the time of Today before and after, at most 20 ms more. Only numbers are read out. Delete the copy. *Slow 105 and Normal 110 of 167 heard lines. 21 tables, none changed, nothing paid. Today: 1.4 ms, 0.7 ms of it for the lines. The copy is deleted*
- [x] T041 By hand with invented data: import a lesson, read it, play it, review a card, then a round from Today. The names and texts of each step, as a screen reader gets them. *Edge, with a made-up lesson and a real sound. The card was reviewed in the pages of T005*
- [x] T042 The Android emulator, not at the same time as T039: a round in a tab and from the icon; does line 2 start by itself; a slow clip; a lock in the middle of a line (SC-002, SC-007). *All of it works in a tab and from the icon. Line 2 starts by itself. A clip of 7 seconds gives "Play the line" back after 3. After a lock the words are there*
- [x] T043 Read all changes again. Search them for keys, names of servers, private paths and real sentences. Check the constitution again. *Nothing found*
- [x] T044 The owner sees what is ready: pictures, the list of files, what was not tested
- [x] T045 **[YES]** The commit: only the files of this phase, the owner's own git name, one line. *Yes on 2026-12-27*
- [x] T046 `git status` is clean, and no work of another session is in the folder
- [x] T047 **[YES]** Show the exact change, then `npm run deploy`. *Yes on 2026-12-27. Version 20261227-000810-36bced6*
- [x] T048 The live site without a login: `/listen` asks for the login, and both requests answer 401. *2026-12-27, 07:08*
- [x] T049 The owner's test on the phone and the Mac, 4 steps in the spec (SC-001, SC-002). Write the results in `spec.md`. *2026-12-27: all 4 steps work*
- [x] T050 The changed screens to the designer session, and a hand-over note in the shared notes folder. *2026-12-27*

## Order

- T003 stops everything after it.
- Phase 2 is needed by all stories. T010, then T011, then T012.
- Phase 3, then 4 and 5. Phases 6 and 7 need Phase 4. Phase 8 needs the whole page.
- T047 needs T036 to T046.

**At the same time**: T006 to T009 (different parts), T014 with T015, T021 with T022, T029 with T030, T036 with T037.

## The smallest useful part

Phases 2 to 4: a round from Today with a voice that works. The other phases make it safe. All of them go live in one deploy.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001 to FR-003 | T021, T026 | T024 |
| FR-004 to FR-007 | T006, T007, T022 | T010, T011, T025 |
| FR-008 | T006 | T010 |
| FR-009 to FR-016 | T014, T015 | T017, T019 |
| FR-017 to FR-025 | T008, T015, T022, T027 | T011, T018, T028 |
| FR-026 to FR-028 | T016 | T019 |
| FR-029, FR-030 | T032 | T033 |
| FR-031, FR-032 | T022 | T025 |
| FR-033 | T023, T040 | T011 |
| FR-034, FR-035 | T029, T030, T042 | T031 |
| FR-036, FR-037 | T009, T022, T048 | T013 |
| FR-038 to FR-043 | T034 | T035 |
| FR-044 | T020 | T019, T035 |
