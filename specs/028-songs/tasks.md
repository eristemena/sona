# Tasks: Songs

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search it for secrets, study data and song texts, then push it with a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All texts in tests are invented. All tests use a pretend Claude and a pretend voice. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** The plan with its five choices. *Yes on 2026-12-27, "Accept all five"*
- [x] T002 **[YES]** The drawings. *Yes on 2026-12-27*
- [x] T003 **[YES]** The spec, with the open choice about `[Chorus]`. *Yes on 2026-12-27: no rule, it is a normal line*
- [x] T004 **[YES]** Start with the code. *Yes on 2026-12-27, and the three lines of Phase 17 work.* First `git status` and the newest report of the session of Phase 17. When Phase 17 is still open, the owner decides who goes first
- [x] T005 All tests and the type check with Node 26. Write down the numbers. *167 files, 1593 of 1593. Type check 0 errors*
- [x] T006 Keep a build of the old code outside the repo, for T045 and T046

## Phase 2: What all stories need

- [x] T007 The 13 test files, `tests/container/make-data.mjs` and `scripts/try-line-english.ts` name the columns when they add a lesson. All tests still pass, before the migration
- [x] T008 `tests/integration/songs-data.test.ts`: the new column is there, old lessons have 0, and no old value changed; the mark is in the answer of the list, of saving and of editing; subtitles, web pages and generated lessons have 0. See it fail
- [x] T009 `018_content_library_v7.sql`. Look in `schema_migrations` that it really ran
- [x] T010 `isSong` in the domain, the repository and the services

## Phase 3: User Story 1 - Paste a song (P1)

**Goal**: each line stays one line.
**Test alone**: save an invented song through the server and count the lines.

### Tests first

- [x] T011 [P] [US1] `song-lines.test.ts`: an English part between empty lines; full stops inside a line; the three ends of a line; hidden signs and spaces; a line with only a sign; `[Chorus]` stays a line; no text at all (FR-002, SC-001). See it fail
- [x] T012 [P] [US1] The same file: the title is the first line, also with a full stop in it, and is cut after 48 letters (FR-005). The same text as an article, as a song, and cut in another way (FR-006). See it fail
- [x] T013 [P] [US1] `web-api.test.ts` and `server-pages.test.ts`: `isSong` with a good and a wrong value, and without it; the address `/library/add/song`. See it fail
- [x] T014 [P] [US1] `songs-add.test.tsx`: the six ways with their texts; the fields; the number of lines; "Save the song", "Saving..." and "The song was not saved."; the same text, with and without the hint, also for a generated lesson and for several lessons; the text stays when the way
  changes; the question before leaving (FR-001, FR-003, FR-006, FR-007). See it fail

### Build

- [x] T015 [US1] `song-lines.ts`, and the title in `article-source.ts`. `sentence-splitter.ts` stays as it is (FR-004)
- [x] T016 [US1] `article-content-service.ts` and `routes/content.ts`
- [x] T017 [US1] `address.ts`, `pages.ts` and `add-lesson-page.tsx`

## Phase 4: User Stories 2 and 3 - The Library and the move (P1)

**Goal**: songs have their place, and old ones can go there.
**Test alone**: a Library with all kinds of lessons.

### Tests first

- [x] T018 [P] [US3] `songs-data.test.ts`: the move and the way back for an article and a subtitle; twice the same; a generated lesson and a deleted one are refused; all other data before and after, letter for letter, with a place, cards, audio, meanings and breakdowns (FR-012, FR-013, FR-027, SC-003).
  See it fail
- [x] T019 [P] [US3] `web-api.test.ts`: the request with a good, a missing and a wrong field; the login is needed. See it fail
- [x] T020 [P] [US2] `songs-library.test.tsx`: the five filters and what each shows; the row of a song; "1 line"; the empty filter with its button, and with a search; the name of the browser tab; the address after a reload (FR-008, FR-010, FR-011). See it fail
- [x] T021 [P] [US3] The same file, the menu: the three choices, two for a generated lesson, the arrow keys, opening upward (FR-012). See it fail
- [x] T022 [P] [US3] The same file, after the tap: each row of the table of the guide; the number in the title; "Undo", and "Undo" that fails; sorting and searching with the line in it; the last row of a filter; when the messages go away; a lesson that was deleted on the other device; an ended login (FR-014,
  FR-015, FR-016). See it fail
- [x] T023 [P] [US3] The same file: where the focus is after each step, and what a screen reader gets, once (FR-017). See it fail

### Build

- [x] T024 [US3] `setSong` in the repository, `content-actions.ts`, `routes/content.ts`, `window-sona.ts` and `web-api.ts`
- [x] T025 [US2] The filter, the row and the empty text. The classes of the filters for each width (FR-009)
- [x] T026 [US3] The menu, the state of a move and the line with "Undo"

## Phase 5: User Story 4 - A chorus is paid once (P1)

**Goal**: equal lines of a lesson share the breakdown.
**Test alone**: a lesson with equal lines, and count the requests to the pretend Claude.

### Tests first

- [x] T027 [P] [US4] `breakdown-making.test.ts`: the case "two equal lines each have their own" becomes "share one". Another Korean, another meaning, another language, another lesson and an old form do not count, each one alone. A row from before this phase counts (FR-018, FR-020). See it fail
- [x] T028 [P] [US4] The same file: the newest one counts, also for "nothing", also in the same millisecond, and after "Make it again" at the second line (FR-019). The first line is edited or deleted. "Clear". See it fail
- [x] T029 [P] [US4] The same file: two taps on two equal lines at the same time, with and without saved meanings; "Make it again" on both; the first line is edited or deleted while Claude writes; "Clear" in the meantime (FR-021, FR-022, SC-004). See it fail
- [x] T030 [P] [US4] `breakdown-note.test.tsx`: a new breakdown shows at the next chorus without a request; "Make it again" changes both; it does not open by itself; another meaning has its own (FR-023). See it fail

### Build

- [x] T031 [US4] The search in `line-breakdown-repository.ts`
- [x] T032 [US4] The name of a request and the look after it in `line-breakdown-service.ts`
- [x] T033 [US4] `use-line-breakdown.ts`

## Phase 6: User Story 5 - Lines, not sentences (P2)

**Goal**: the words fit a song.
**Test alone**: the same page with a song and with an article.

- [x] T034 [US5] Tests first, `songs-words.test.tsx`: each row of the table in FR-025 with a song, and the same places with an article (SC-007). See it fail
- [x] T035 [US5] `isSong` for Today, in the query and in `LessonToContinue`
- [x] T036 [US5] Build it: the Library, Delete, Today, Edit lesson, and the question about lost cards

## Phase 7: Everything together

- [x] T037 In Edge next to the drawings, all states, at the widths of SC-005, light and dark. Measure the filters, not only look (FR-009) *Done at 320 to 1440 px. The gap between the filters is 12 px or more, 11.8 at 351, and nothing scrolls to the side. Two faults found and fixed: from 800 to 1299 px the filters stood beside the title, and the line with "Undo" was 1 px too high*
- [x] T038 [P] `DESIGN.md` of the repo: the rules of the guide, with the texts of the app
- [x] T039 [P] `README.md`: six ways to add a lesson, and songs
- [x] T040 [P] `specs/026-break-down-a-line/spec.md`: one line at "Two equal lines", that this is changed here. Only when no other session works on it
- [x] T041 All tests with Node 26, the type check, the builds, the container test, `npm audit --omit=dev`. Write down the numbers. The tests of the task texts pass without a change (FR-026) *172 files, 1691 tests, run in two halves, 681 and 1010, and all pass. On a very busy Mac two older tests failed once, and passed in all 4 runs after it. Type check 0 errors. Container test 95 good, 0 wrong. `npm audit`: 0*
- [x] T042 Break the new rules by hand, one at a time, in a copy outside the repo: does a test find each one? *32 rules broken, 30 found. The two others, two taps at the same time with another meaning or in another lesson, have a test now, and it finds them*
- [x] T043 By hand from start to end, with invented data: paste a song, read a line, break down a chorus, save a word, review it, edit the song, move it, take it out *One request for a chorus that comes two times*
- [x] T044 The Android emulator, not at the same time as T041: the filters, the menu, "Paste a song" with the open keyboard, "Undo" *Android 16, Chrome, 411 px. No fault found*
- [x] T045 A copy of a backup: the migration, all old rows before and after. Then songs in it, and the version before on the same copy: it opens, reads, edits, adds and deletes. Then the new version again: the songs are back (SC-006). Only numbers are read out. Delete the copy *4012 rows in 24 tables: no old value changed. The version before opened, read, edited, added and deleted. The songs were back after it*
- [x] T046 A page of the new version with the old server: "Save the song" and "Move to Songs" give an error, and nothing is saved. A page of the old version with the new server works as before *New page with the old server: 400 and 404, and nothing was saved. The other way round, a request without the mark works as before*
- [x] T047 Read all changes again. Search them for keys, names of servers, private paths, study data and song texts (FR-028). Check the constitution again
- [x] T048 The owner sees what is ready: pictures, the list of files, what was not tested. The designer hears about each difference from the drawings *The gap between the filters is 11.8 px at 351 px. At 320 px the "+" button goes under a long title. The designer knows both*
- [x] T049 **[YES]** The commit: only the files of this phase, the owner's own git name, one line. Then the search and the push *`4a72054`, 70 files. Nothing found in the search*
- [x] T050 `git status` is clean, and no work of another session is in the folder
- [x] T051 **[YES]** Show the exact change, then `npm run deploy` *Live since 2026-12-28, 06:02. The server tried the new version and the one before on a copy of the data: 21 lessons*
- [x] T052 The live site without a login: the new request answers 401 *401. The site answers 401 to every unknown request too, so the proof that it is live is the name of the version on the server*
- [x] T053 The owner's test on the phone and the Mac, the steps in the spec. About $0.05, and only the owner does it. Write the results in `spec.md` *2026-12-28: "All works"*
- [x] T054 The designer hears that it is live, and a hand-over note goes in the shared notes folder
- [x] T055 **[YES]** The commit with the results in the spec

## Order

- T003 and T004 stop everything after them.
- T007 comes before T009, or many tests fail for a reason that has nothing to do with songs.
- Phase 2 is needed by Phases 3, 4 and 6. Phase 5 needs only T004 to T006, so it can wait when Phase 17 still changes these files.
- T051 needs T037 to T050.

**At the same time**: T011 to T014, T018 to T023, T027 to T030, T038 to T040.

## The smallest useful part

Phases 2 to 4: songs come in right and have their place. Phases 5 and 6 come in the same deploy, or later when Phase 17 needs its files.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001, FR-003, FR-007 | T014 | T017 |
| FR-002, FR-005 | T011, T012 | T015 |
| FR-004 | The tests of today, T041 | T015 |
| FR-006 | T012, T014 | T016, T017 |
| FR-008, FR-010, FR-011 | T013, T020 | T017, T025 |
| FR-009 | T037, T044 | T025 |
| FR-012, FR-013 | T018, T019, T021 | T024, T026 |
| FR-014 to FR-017 | T022, T023 | T026 |
| FR-018 to FR-020 | T027, T028 | T031 |
| FR-021, FR-022 | T029 | T032 |
| FR-023 | T030 | T033 |
| FR-024, FR-026 | The tests of today, T041 | none |
| FR-025 | T034 | T035, T036 |
| FR-027 | T018 | T024 |
| FR-028 | T047 | none |
