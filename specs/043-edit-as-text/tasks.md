# Tasks: Edit as Text

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search all commits that are not on GitHub for keys, passwords, server details, study data and audio, then a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All lines in tests and pictures are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 The choices A to C. *Yes on 2027-01-01: "Yes, ask designer"*
- [x] T002 The drawings. *Yes on 2027-01-01, in the chat of the designer: "Yes, it is OK"*
- [x] T003 **[YES]** This spec, with the open question, and the start of the code. *Yes on 2027-01-01: "Yes, start the code"*
- [x] T004 All tests before the code. *207 files, 2745 of 2745 tests*

## Phase 2: The comparing (US1)

- [x] T005 [P] [US1] `edited-lines.test.ts`: rows and spaces; blanks and hidden signs; an old line with a line break; an old line that nobody can see; U+2028 (FR-001 to FR-004). See it fail
- [x] T006 [P] [US1] The same file: same, moved, changed, new, deleted; cut in two and three; joined; cut and join side by side; a chorus that is changed, moved or deleted; one line written new; two verses that change places; all replaced (FR-006). See it fail
- [x] T007 [P] [US1] The same file: spaces, also a new first line of a paragraph and a deleted paragraph (FR-008); 1,000 and 3,000 lines. See it fail
- [x] T008 [US1] `edited-lines.ts`

## Phase 3: Saving and the cards (US1, US2, US5)

- [x] T009 [P] [US1] `edit-text-data.test.ts`: a lesson with a voice, meanings, breakdowns, exercises and subtitle times is cut and moved; all other data is the same; 0 requests; nothing is saved when one step fails (FR-007, FR-009, FR-010, FR-013, FR-015, SC-001). See it fail
- [x] T010 [P] [US1] The same file: the place in each case, "finished", the date of the last reading, both waiting rounds (FR-011, FR-012, FR-014). See it fail
- [x] T011 [P] [US2] `edit-text-cards.test.ts`: each row of the table, with waiting and known cards, both languages, all columns compared; one syllable; the question with 1, 3, 12, 13 and 24 (FR-016 to FR-019). See it fail
- [x] T012 [P] [US2] The same file: the translation of the line on a card, in both languages, and after "Clear"; an answer of Claude that comes after the save; red words (FR-020 to FR-022). See it fail
- [x] T013 [P] [US5] `edit-text-data.test.ts`: two tabs; the steps of an old page, also with cards; wrong fields; `lines` together with steps (FR-030, FR-031). See it fail
- [x] T014 `sentence-hash.ts`, `card-move.ts`, `content-library-repository.ts`, `card-text-repository.ts`, the services, the route
- [x] T015 The tests of today that the plan names

## Phase 4: The page (US1, US3, US4)

- [x] T016 The list moves into its own file. All its tests pass without a change
- [x] T017 [P] [US1] `edit-text-page.test.tsx`: the field, the numbers, the red marks, each text about the changes, the empty field, what is sent, the question, leaving, a login that ended; an unfinished Korean letter, where nothing writes into the field (FR-023, FR-027, FR-029). See it fail
- [x] T018 [P] [US3] The same file: the switch, the line in view, the cursor, the choice on the device; Enter, a pasted text and an emptied line in the list; the same changes in both views (FR-004, FR-005, FR-024, FR-025, SC-002). See it fail
- [x] T019 [P] [US4] The same file: "Cut into sentences" with 1, 2, 3 and 4 rows, "Undo", a song, the list (FR-026). See it fail
- [x] T020 `edit-text-field.tsx`, `edit-list.tsx`, `content-edit-view.tsx`, `edit-changes.ts`, `edit-view-choice.ts`
- [x] T021 `layout.tsx` and the low window (FR-028)

## Phase 5: The way back

- [x] T022 [US5] The real code of `6b7dea8`, outside the repo, on a copy of invented data: open, edit and review a lesson that was saved as text. Then the new version again (FR-032, SC-006) *13 of 13 checks*

## Phase 6: Check

- [x] T023 All tests, types and builds. Compare with T004 *2887 of 2887 tests. Before the code 2745*
- [x] T024 The built page in Edge with invented data: both views, a song and a text, 320, 390, 768, 1200 and 1440 px, light and dark. Measure, and compare with the drawings (SC-004) *All edges within 1 px*
- [x] T025 Low windows: 390 x 400, 360 x 380, 320 x 380 px. Also the login page, Edit card, the search, "Add a lesson" and Settings (SC-005, SC-007) *In Edit card the last field came in view with the first letter, because this window does not scroll by itself as Android does. The owner looks at it on the phone*
- [x] T026 400 and 1,000 lines: the time for one letter with one change, all lines changed and a new text, also 4 times slower (SC-003). Numbers over 999 on a phone. Korean with the keyboard of the Mac, also Enter in an unfinished letter; Ctrl+Z after a cut *One letter: 1,000 lines 26 ms at the most, 4 times slower 50 ms at the most; 400 lines 19 and 24 ms. Korean letters were tried through the browser, not with the keyboard of the Mac*
- [x] T027 By hand once: the test of the owner, with invented data
- [x] T028 `DESIGN.md`: Edit lesson, Songs, Review. `README.md` when it says something about it. The constitution check again
- [x] T029 Pictures to the owner, as PNG in the chat
- [x] T030 **[YES]** Commit. Search it, then push. `0 0`
- [x] T031 **[YES]** Deploy. Look at the load of the Mac first *Live since 2027-01-01*
- [x] T032 The live release, and the page answers. Only numbers, no live texts
- [x] T033 The owner's test, see the spec. In the same question: the last docs commit *"Good, commit docs", on 2027-01-01*
- [x] T034 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T035 The hand-over note `phase-23-edit-as-text.md` in the shared folder. The vault is the work of the builder session
