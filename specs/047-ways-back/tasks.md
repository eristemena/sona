# Tasks: Ways Back

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search all commits that are not on GitHub for keys, passwords, server details, study data and audio, then a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All lessons in tests are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** This spec, with the question, and the start of the code *Yes on 2027-01-02, "yes, start, the menu opens the Library fresh"*
- [x] T002 Write the answer into the spec. All tests and the type check with Node 26. Write down the numbers *Before the code: 218 files, 3051 tests, all pass, no type errors.*

## Phase 2: The history (US1, US2)

- [x] T003 [US1] `address-after-refresh.test.ts`: the place of each step, a refresh, notes of the version before, notes that do not fit (FR-002, FR-004, FR-018). See it fail *The new tests on the old code: 95 of 102 failed.*
- [x] T004 [US1] `ways-back.test.tsx`: each row of the table of FR-005 with the word, the arrow, Back and Back once more; a refresh, Edit, Forward, two quick taps (FR-001 to FR-006, SC-001, SC-002). See it fail
- [x] T005 [P] [US2] The same file: Add a lesson on a computer and on a phone, all cases of the plan, and new text (FR-007 to FR-009). See it fail
- [x] T006 `lib/address.ts`

## Phase 3: The pages (US1, US2, US3, US5)

- [x] T007 [P] [US3] `page-links.test.tsx`: each link of FR-011 with a plain click, Enter, space, Cmd, Ctrl, Shift and the middle button; a stopped second tap; new text (FR-012). See it fail
- [x] T008 [P] [US5] `main-menu-keyboard.test.tsx`: the arrow keys do nothing (FR-017). See it fail
- [x] T009 [P] [US1] `today-page.test.tsx`: the focus after a lesson (FR-010). See it fail
- [x] T010 [US3] `page-link.tsx`, `back-link.tsx`, `button.tsx`, the rows, the menu, the two exercises *The arrow is in `page-link.tsx` too, not in a file of its own.*
- [x] T011 [US1] The headers, Add a lesson, the pages of FR-008, the end of a round, Today
- [x] T012 "button" becomes "link" in the older tests. Nothing else in them, or say what and why *Also: "Back to library" is now "Back to Library", and the arrow of Add a lesson is read as "Back to ...". `onBack` and `onBackToLibrary` are gone. Two tests go another way, because the arrow now takes the place of a page opened by its address: Forward in `page-addresses`, and the phone in `songs-add`.*

## Phase 4: The Library (US4)

- [x] T013 [US4] `library-remembers.test.tsx`: all cases of the plan (FR-013 to FR-015, SC-005). See it fail
- [x] T014 [US4] `use-content-library.ts`, `content-library-screen.tsx`, `app-shell.tsx`

## Phase 5: Check

- [x] T015 All tests, types and builds. Compare with T002 *221 files, 3150 tests, all pass, no type errors. 99 tests more than before.*
- [x] T016 The built page in a real browser with invented data, light and dark: 1440 x 900 first, then 768 x 1024, 390 x 844, 375 x 667 and 320 x 640 px. Next to the version before and the drawing. The sizes go into the spec (SC-003, SC-004)
- [x] T017 The page of the version before on the same history, then the new one again (FR-018)
- [x] T018 `DESIGN.md`. The constitution check again
- [x] T019 Pictures to the owner
- [x] T020 **[YES]** Commit. Search it, then push. `0 0` *`8da3173`*
- [x] T021 **[YES]** Deploy. Look at the load of the Mac first *Yes on 2027-01-02. Both versions opened a copy of the real data in the deploy*
- [x] T022 The live release, and the page answers. Only numbers, no live texts *Live since 2027-01-02*
- [x] T023 The owner's test, see the spec. In the same question: the last docs commit *"All good, commit docs", 2027-01-02*
- [x] T024 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T025 The hand-over note `phase-25-ways-back.md` in the shared folder. The vault is the work of the builder session
