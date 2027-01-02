# Tasks: Word Search

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search all commits that are not on GitHub for keys, passwords, server details, study data and audio, then a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All words, lines and lessons in tests are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** The spec, with the three choices *"Yes, write the plan", 2027-01-02*
- [x] T002 **[YES]** This plan and these tasks, and the start of the code *"Yes, start the code", 2027-01-02*
- [x] T003 All tests and the type check with Node 26, before the first change. *224 files, 3243 tests, types clean. One test failed in the full run, `backup-restore` "is complete while Sona is writing". Alone it passed 3 of 3 times*

## Phase 2: The rule (US1)

- [x] T004 [US1] `verb-forms.test.ts`: 130 common words and their forms, and words that must not fit (FR-003, FR-004, FR-010). See it fail
- [x] T005 [US1] `word-search.test.ts`: nouns, one syllable, 바다, Latin letters, numbers, signs, two words, the other Unicode form, saved forms, 공부 with 공부해요, each row of the title table, the same line twice, `canBecome`, 10,000 lines in 50 ms (FR-002 to FR-009, FR-012, FR-022). See it fail
- [x] T006 [US1] `verb-forms.ts` and `word-search.ts`
- [x] T007 [US1] The count on a restored backup, only numbers. Delete the copy. Worse than FR-011: stop and make the rule better. *114 of 116 and 147 of 150 found, 8 of 122 and 3 of 150 wrong words, 29 of 266 wrong names (11%), 1 ms for a search*

## Phase 3: The lines (US1)

- [x] T008 [P] [US1] Tests with the real server: the answer and its schema, the number of a line, both languages, an old translation, saved forms from three tables, "unclear", no login (FR-013, FR-014). See it fail
- [x] T009 [US1] `lesson-lines-repository.ts`, the route, the contract, `web-api.ts`
- [x] T010 [US1] `lesson-lines.test.ts`: each row of the table of FR-014, and an old answer that comes late. See it fail. Then `lesson-lines.ts`

## Phase 4: The results in the Library (US1, US4, US5)

- [x] T011 [US1] `word-search-results.test.tsx`: names, title, groups, 3, 4 and 12 lines, songs, tabs, order, two lessons with one name, the links, the focus after "9 more lines" (FR-015 to FR-019). See it fail
- [x] T012 [P] [US4] `word-search-typing.test.tsx`: each row of the drawing, composition, Enter, Esc, the time (FR-020 to FR-024). See it fail
- [x] T013 [P] [US5] `word-search-states.test.tsx`: loading, no server, "Try again", nothing in this tab, nothing at all, no lessons (FR-032 to FR-034). See it fail
- [x] T014 `use-word-search.ts`, `line-results.tsx`, the toolbar, the mark in a name, the status line for a screen reader (FR-036)
- [x] T015 The phone: the menu, the field at the top, the keyboard closes (FR-035)

## Phase 5: The lesson (US2, US3)

- [x] T016 [US2] `open-at-line.test.tsx`, with the real server: each row of FR-028, and the saved place after each look (FR-029, SC-003). See it fail
- [x] T017 [P] [US2] The address tests: `?line=`, Edit, a login, a refresh, a jump in the history (plan, D6). See them fail
- [x] T018 [US2] `address.ts`, `pages.ts`, `use-lesson-player.ts`, `reading-view.tsx`
- [x] T019 [US3] `word-note-lines.test.tsx`: the number, when it is there, late basic forms, no lines yet, each word against the page that opens, Back two times (FR-025 to FR-027, FR-030, FR-031, SC-001). See it fail
- [x] T020 [US3] `use-word-lookup.ts`, `word-note.tsx`, `openLibraryWith`
- [x] T021 [US2] The list note: opened groups, the clicked row, the place after slow lines (FR-018, US2.5). Test first

## Phase 6: Check

- [x] T022 All tests, types and builds. Compare with T003
- [x] T023 The built page in a hidden browser with invented data, light and dark: 1440 x 900 first, then 768 x 1024, 390 x 844 and 320 x 640 px. Next to the 14 pictures (SC-006)
- [x] T024 All requests, addresses and the log of that run: the word is nowhere (SC-004). The time of the list and of a lesson next to the version before (SC-005)
- [x] T025 The version before on the same data and history, then the new one again (FR-037)
- [x] T026 `DESIGN.md`. The constitution check again
- [x] T027 Impeccable reviews the built page in the local copy. Only a report. Its files are not committed
- [x] T028 The count of T007 once more, when the rule changed after it
- [x] T029 Pictures to the owner, with what is different from the drawings
- [x] T030 **[YES]** Commit. Search it, then push. `0 0` *`9f8c6ed`*
- [x] T031 **[YES]** Deploy. Look at the load of the Mac first *Yes on 2027-01-02. Both versions opened a copy of the real data in the deploy*
- [x] T032 The live release, and the page answers. Only numbers, no live texts *Live since 2027-01-02*
- [x] T033 The owner's test on the Mac and the phone, see the spec. In the same question: the last docs commit *"Works, commit docs", 2027-01-03*
- [x] T034 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T035 The hand-over note `phase-26-word-search.md` in the shared folder. The vault is the work of the builder session
