# Tasks: Build from Meaning

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's yes, and the push follows each commit. **Mark a task done only when all of it was really done.**

All lines in tests are invented. All tests use a pretend Claude and a pretend voice.

## Phase 1: Before the code

- [x] T001 **[YES]** The spec with the four rules and the choices G to K, the plan and the tasks
- [x] T002 Write the answers of the owner into `spec.md`. Send the new texts of choices H, J and K to the designer session, and wait for its answer before T041. The answer came on 2026-12-29. The designer session reports the owner's yes to its four rules for small phones (plan, D10)
- [x] T003 `git status`: no work of another session in the folder. All tests and the type check with Node 26. 1,951 tests before the code. 12 of them timed out when three parts ran at once, and pass alone
- [x] T004 (before phase 4, from commit b19cd6d) Keep a build of the old code outside the repo. Measure Today, "Listen and build", Reading with a breakdown, and Settings with invented data at 390, 768 and 1440 px, light and dark (SC-009)

## Phase 2: The rules, the task and the checks

### Tests first

- [x] T005 [P] `tests/integration/exercise-forms.test.ts`: about 40 verbs and adjectives with their 7 forms, also the ones that change; a form of another verb; a wrong kind; 있어요 and 있었어요; the three kinds of politeness (check 4). See it fail
- [x] T006 [P] The same file, the words of a meaning: each rule of D3 in both languages, with "mau", "lalu", "belum" and a meaning without a word for the time (check 5). See it fail
- [x] T007 [P] `tests/setup/exercises.ts` with invented lines and good answers, then `tests/integration/exercise-checks.test.ts`: for each check a good answer with exactly one mistake; 가을, 에서는, 3시에, a line without a particle, the same particle two times, a verb of three words; each "too near" pair, with 커피는 안 마셔요 and 를, and 빵만 먹었어요 and 을; a line that is right too and cannot be built is only taken out (checks 1 to 8, SC-004). See it fail
- [x] T008 [P] The same file, which line can be used: 1, 2, 8 and 9 words, Latin letters, two sentences, 학생이에요, 갈 거예요, 아니에요 (FR-004). See it fail
- [x] T009 [P] `tests/integration/exercise-request.test.ts`: Claude gets only Korean and meaning; both languages; the examples of the task pass the checks; the task names "want" for somebody else; the longest answer; a missing line and a double one. `prompts-unchanged.test.ts` stays as it is and passes (FR-010, FR-033). See the first part fail

### Build

- [x] T010 `particles.ts` from `breakdown-checks.ts`. The tests of the breakdown stay as they are, and pass
- [x] T011 `exercise.ts`, `exercise-forms.ts` (FR-004, checks 4 and 5)
- [x] T012 `exercise-prompts.ts`, `exercise-checks.ts` (checks 1 to 8)
- [x] T013 The request in `packages/services/src/providers/claude-text.ts`, and the number of a failed check in the log (FR-012, FR-015)

## Phase 3: The paid test

- [x] T014 `scripts/try-exercise.ts` with the 20 lines of the spec, and `package.json`. Try it with `--pretend` and `--check`
- [x] T015 `--count`: the real number of tokens, for $0. Write the new estimate into `spec.md`
- [x] T016 **[YES]** The paid test. Run 1: $0.117, 3 of 4 requests. Run 2: $0.157, all 20 lines, with the price from T015 said first. About $0.12 for one run, at most $0.30 for all runs
- [x] T017 Compare each other form, each extra particle and each line that is right too with a dictionary. List every mistake, also small ones
- [x] T018 When it is not good enough: a better task or better checks. First `--check` over the saved answers for $0. A second run only when it fits in $0.30, with all 20 lines
- [x] T019 **[YES]** The owner read the page: clear texts, no other form that is right too. Write the result and the real price into `spec.md`

**No screen before T019.**

## Phase 4: The server and the data (User Stories 2 and 3)

### Tests first

- [x] T020 [P] [US2] `tests/integration/exercise-making.test.ts`, choosing: heard or not, a song, no meaning, another language, a breakdown that says no; new lines first, then ready ones; 5, 3 and no line; the same text in two lessons; not a line of the round before; few pieces first (FR-004 to FR-008). See it fail
- [x] T021 [P] [US2] The same file, preparing: one request for 5 lines; a line that Claude left out is not asked again, one that Sona refused gets one second try (choice L); an edited line and another meaning are new; two rounds at the same time; the page is closed; Claude fails with and without ready lines; the limit; a restart; nothing fits (FR-009 to FR-014, choice H). See it fail
- [x] T022 [P] [US3] The same file, the data: a row goes away with its line; "Clear"; the backup counts the table; an old row is checked again with the checks of now; the version before opens the data with rows in it (FR-011, FR-031, FR-032, SC-008). See it fail
- [x] T023 [P] [US1] `tests/integration/exercise-compare.test.ts`: all cases of FR-023; the marks of FR-024 with another order, a moved word, a missing word, a word that is there two times, a particle at the start and one behind the wrong word; small rule 3; "Next piece" from each state (FR-022 to FR-024). See it fail
- [x] T024 [P] The address and the three requests: `server-pages.test.ts`, `page-addresses.test.tsx`, `server-login.test.ts`, `tests/contract/web-api.test.ts`. See it fail

### Build

- [x] T025 Migration `020_content_library_v9.sql`, `line-exercise-repository.ts`, "Clear" (FR-005, FR-011, FR-031, FR-032)
- [x] T026 `exercise-compare.ts` (FR-022 to FR-024)
- [x] T027 `exercise-service.ts`, `create-services.ts` (FR-004 to FR-014)
- [x] T028 `routes/build.ts`, `app.ts`, `pages.ts`, `window-sona.ts`, `web-api.ts`, `address.ts`

## Phase 5: User Story 1 - Build a line from its meaning (P1)

**Goal**: one line, from the meaning to both lines.
**Test alone**: open `/build` with one invented line that is ready.

### Tests first

- [x] T029 [P] [US1] `tests/integration/exercise-pieces.test.ts`: place at the red line, take back, an empty square, left and right, Backspace, two equal pieces (FR-017, FR-018). See it fail
- [x] T030 [P] [US1] `tests/integration/exercise-line.test.tsx`: the rows, the dashed verb, each form, "Check" at 45%, all texts after "Check", the texts of the forms and particles, the link, the server does not answer, "This line was changed.", two fast taps (FR-016 to FR-025, FR-027). See it fail
- [x] T031 [US1] The same file, the hidden answer: the whole page and all answers of the server before "Check" (SC-003, D11). See it fail
- [x] T032 [P] [US1] `tests/integration/exercise-after.test.tsx`, the voice: it starts after "Check", a clip that is missing, the other speed, refused by the browser, the yellow word only in the line of the lesson. The tests of "Listen and build" stay as they are (FR-025). See it fail

### Build

- [x] T033 [US1] `ui/paper-parts.tsx` from `line-paper.tsx`. The tests of "Listen and build" pass without a change
- [x] T034 [US1] `exercise-pieces.ts`, `use-exercise-round.ts`, `use-build-voice.ts`
- [x] T035 [US1] `components/exercise/`: the round, the paper, the pieces and forms, both lines

## Phase 6: User Story 2 - A round from Today (P1)

**Goal**: one tap on Today starts a round, with its waiting, its failures and its end.

### Tests first

- [x] T036 [P] [US2] `today-data.test.ts`, `today-page.test.tsx`: one sheet with two rows, one row, none; no number, no price; "Start" opens `/build`; Today asks nobody (FR-001 to FR-003). See it fail
- [x] T037 [P] [US2] `tests/integration/exercise-round.test.tsx`: waiting after 500 ms, with the text of choice K; "line 1 of 3"; Claude does not answer, the limit, "Try again"; nothing fits; no line; the end with a number and with "More lines"; a new round without the lines before; the menus; Back and a refresh (FR-006, FR-007, FR-028, choices H, J and K). See it fail
- [x] T038 [P] [US2] The same file, all tables before and after a round are the same (FR-029, SC-005)
- [x] T039 [P] `come-back.test.tsx`, `new-version.test.tsx`: `/build` stays open after 6 minutes, on a new day and with a new version (FR-034). See the last one fail

### Build

- [x] T040 [US2] Today: `home-dashboard.ts`, `daily-review-service.ts`, `home-dashboard-screen.tsx`
- [x] T041 [US2] The page around the round: waiting, failures, no line, the end; `app-shell.tsx`, `use-return.ts`
- [x] T042 [US2] The question at "Clear" in `theme-settings.tsx`, with its test in `settings-page.test.tsx` (FR-031)

## Phase 7: User Stories 4 and 5, and the keys

### Tests first

- [x] T043 [P] [US4] `exercise-line.test.tsx`: "Next piece" from an empty paper to the line, with the extra particle in it, and "Show the line" (FR-022). See it fail
- [x] T044 [P] [US5] `exercise-after.test.tsx`: "Break it down" with a saved one, a new one, a failure, "Make it again"; closed on the next line; B only after "Check" (FR-026). See it fail
- [x] T045 [P] `tests/integration/exercise-keys.test.tsx`: all keys of rule 4, also with a Korean keyboard; Enter from each button; a held key; Ctrl, Cmd and Alt; the focus after each step; the names for a screen reader, without the number of places; a whole round with only the keys (FR-035 to FR-037, SC-007). See it fail

### Build

- [x] T046 [US4] "Next piece" and "Show the line" in `use-exercise-round.ts`
- [x] T047 [US5] The breakdown in `components/exercise/`
- [x] T048 `use-exercise-keys.ts`, the focus and the names (FR-035 to FR-038)

## Phase 8: Everything together

- [x] T049 In Edge next to the drawings: each picture at 1440, 1200, 768, 390 and 320 px, light and dark. The longest case, also 10 pieces with three forms such as 이야기하고 싶어요, at 390 × 680 and 320 × 640 px. Each touch area has 44 px (FR-038, SC-006)
- [x] T050 [P] `DESIGN.md`: Today, the page, the keys, the words, "Clear". The rules of the drawings and of this spec
- [x] T051 [P] `README.md`: one or two lines about the page
- [x] T052 Measure the pages of T004 again. Only Today and the question at "Clear" may differ (SC-009)
- [x] T053 All tests with Node 26, the slow ones in parts at the same time; the type check; the builds; the container test; `npm audit --omit=dev`. Write down the numbers *2,325 tests pass. The type check has 0 errors. Container test: 95 checks, 0 wrong. The audit: 0 weak packages*
- [x] T054 A copy of a backup, on a server without keys: the migration, no old row changes, the version before opens it, the time of Today before and after. Only numbers are read out. Delete the copy (SC-008) *Version 19 to 20 in 4 ms. No row of the 26 old tables changed. The version before opened the data with 5 prepared lines in it. Today: 6.9 ms before, 7.0 to 7.8 ms after. The copy is deleted*
- [x] T055 By hand with invented data: add a text, read and hear it, open its meanings, a round from Today, a breakdown, review a card *In Edge with invented lines and a pretend voice: Today, rounds, the yellow word, a breakdown, the end, only the keys. "Listen and build", Reading, Review and Settings have the same positions and colours as the old version*
- [ ] T056 The Android emulator, not at the same time as T053: a round in a tab and from the icon, the voice after "Check", a lock in the middle of a line *Not done: the emulator is not on this Mac any more. The owner tests this on the phone, T063*
- [x] T057 Read all changes again. Search them for keys, names of servers, private paths, study data and song text. Check the constitution again. Stop all servers that were started *Nothing private found. Only invented lines*
- [x] T058 The owner sees what is ready: pictures, the list of files, what was not tested

## Phase 9: Live

- [x] T059 **[YES]** The commit: only the files of this phase, one line. Search all commits that are not on GitHub yet, then `git push origin main`, then `0 0` with origin *Yes on 2026-12-29. The labels and their place on a phone had their own yes and commit*
- [x] T060 `git status` is clean, and no work of another session is in the folder
- [x] T061 **[YES]** Show the exact change, then `npm run deploy` *Yes on 2026-12-29, and again for the labels*
- [x] T062 The live site without a login: `/build` asks for the login, and the three requests answer 401
- [x] T063 The owner's test on the phone and the Mac, with a round of new lines (about $0.03) and a round with only the keys *It works*
- [x] T063a The labels above the pieces (FR-016a), after the first test of the owner: the two tints were not clear
- [x] T064 **[YES]** In the same question as T063: the last docs commit with the status "Live", and its push. The folder is clean, `0 0` with origin
- [x] T065 The last report: the SHA, each changed screen for the designer, and each new table, price and number for the vault notes. A hand-over note in the shared notes folder

## Order

- T001 stops everything after it. T019 stops all screens.
- Phase 2, then 3. T010, then T011, then T012, then T013.
- Phase 4 is needed by all pages. T025 and T026, then T027, then T028.
- Phase 5, then 6, then 7. T002 needs its answer before T041.
- T061 needs T049 to T060.

**At the same time**: T005 to T009, T020 to T024, T029 with T030 and T032, T036 to T039, T043 to T045, T050 with T051.

## The smallest useful part

Phases 2 to 6: a round from Today with prepared lines. Phase 7 makes it complete. All of it goes live in one deploy.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001 to FR-003 | T036 | T040 |
| FR-004 | T008, T020 | T011, T027 |
| FR-005 to FR-008 | T020, T021 | T025, T027 |
| FR-009 to FR-014 | T009, T021 | T013, T025, T027 |
| FR-012 and the checks | T005 to T007 | T011, T012 |
| FR-015 | T021 | T013 |
| FR-016 to FR-021 | T029, T030 | T034, T035 |
| FR-022 | T023, T043 | T026, T046 |
| FR-023, FR-024 | T023, T030 | T026, T035 |
| FR-025 | T032 | T034 |
| FR-026 | T044 | T047 |
| FR-027 | T030, T031 | T035 |
| FR-028 | T037 | T041 |
| FR-029, FR-030 | T038 | T027 |
| FR-031, FR-032 | T022, T042 | T025, T042 |
| FR-033 | T009 | T012 |
| FR-034 | T039, T056 | T041 |
| FR-035 to FR-037 | T045 | T048 |
| FR-038 | T049 | T035, T048 |
