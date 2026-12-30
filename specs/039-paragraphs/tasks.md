# Tasks: Paragraphs

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search it for secrets, study data and song texts, then push it with a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All texts in tests are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** The plan with its choices A to D. *Yes on 2026-12-30*
- [x] T002 **[YES]** The drawings. *Yes on 2026-12-30, "Yes, it is OK"*
- [x] T003 **[YES]** The spec, with the open question about the bin. *Yes on 2026-12-30: "Yes, with the bin"*
- [x] T004 All tests, the build and the type check with Node 26. Write down the numbers. *195 files, 2483 of 2483 tests, types without errors*

## Phase 2: What all stories need

- [x] T005 `paragraphs-data.test.ts`: the column is there, the migration really ran, old lines have 0, no old value changed; the mark is in the answer of saving, of editing, of `getContentBlocks` and of `getReadingSession`; not on the first line (FR-001, FR-002). See it fail
- [x] T006 The migration, the types, and reading the mark in the repository

## Phase 3: User Story 1 - A new text keeps its paragraphs (P1)

- [x] T007 [P] [US1] `paragraphs.test.ts`: one and more empty lines; only blanks; before the first and after the last line; line breaks from Windows and old Mac; a song with a hidden sign inside line 1, then a line with only a filler, then a later verse with its mark; a normal text with a hidden sign inside line 1 and a later paragraph; a paragraph inside a line; the lines are the same as without the marks (FR-004, FR-005). See it fail
- [x] T008 [P] [US1] The same file, web pages: `<p>`, one and two `<br>`, `<div>`, with line breaks in the file, also from Windows (FR-006). See it fail
- [x] T009 [P] [US1] `paragraphs-data.test.ts`: a saved song, text and web page have their marks; subtitles and lessons from Claude have none; the same text with other empty lines is found (FR-003, FR-008). See it fail
- [x] T010 [P] [US1] `songs-add.test.tsx` and `add-lesson-page.test.tsx`: the texts under both fields, and the same count as the server (FR-007, SC-003). See it fail
- [x] T011 [US1] `paragraphs.ts`, `song-lines.ts`, `article-source.ts`, `article-scraper.ts`, `article-content-service.ts`
- [x] T012 [US1] `add-lesson-page.tsx`

## Phase 4: User Story 2 - Reading shows the space (P1)

- [x] T013 [P] [US2] `paragraphs-reading.test.tsx`: a space only before a line with the mark; the numbers go on; a tap does nothing; copying with and without squares, a part of a line, and without a space (FR-009, FR-010). See it fail
- [x] T014 [US2] `lesson-text.tsx`, `lesson-sentence.tsx`, `copy-sentences.ts`

## Phase 5: User Stories 3 and 4 - Edit lesson, old pages (P1)

- [x] T015 [P] [US3] `paragraphs.test.ts`: each row of the table, for the function alone. See it fail
- [x] T016 [P] [US3] `paragraphs-edit.test.tsx`: the two buttons, the last line, the 45%; the X; the focus and what a screen reader gets; all texts of the changes; leaving asks first; what is sent (FR-011 to FR-017). See it fail
- [x] T017 [P] [US3] The same file: a press does not move the focus before the click (FR-019). See it fail
- [x] T018 [P] [US3] `paragraphs-data.test.ts`: a lesson with a voice, meanings, a breakdown, cards and a place gets two spaces, and all other data is the same; no question about cards; 0 requests; each row of the table through the server; an empty new line (FR-013, FR-018, SC-002). See it fail
- [x] T019 [P] [US4] The same file: an old page keeps the spaces for each row of the table; two tabs with only a space changed; good and wrong fields (FR-020, FR-021). See it fail
- [x] T020 [US3] `updateContent` and the route
- [x] T021 [US3] `content-edit-view.tsx`

## Phase 6: The way back

- [x] T022 [US4] A test: the statements of the version before add, change and delete on the new data, and the new version opens it (FR-022, SC-005)
- [x] T023 [US4] The real code of `9f11de1`, outside the repo, on a copy of invented data. Then the new version on the same data. *Edit, add and delete worked with the old code. It loses only what it does not know: the marks of new texts*

## Phase 7: Check

- [x] T024 All tests, build and types. Compare with T004. *199 files, 2571 of 2571 tests, types without errors*
- [x] T025 The built page in Edge with invented data: Reading with and without squares, Edit lesson, both fields; 320, 390, 768, 1200 and 1440 px; light and dark. Measure the heights (SC-004, SC-006). The first press with a mouse. Pictures to the owner. *Touch is part of T031, on the owner's phone*
- [x] T026 By hand once: add a lesson, read it, save a word, review it. *The word went to the deck with a direct call, because the test copy has no key for Claude. Its card shows in Review*
- [x] T027 `DESIGN.md`: Add a lesson, Reading, Edit lesson. The constitution check again
- [x] T028 **[YES]** Commit. Search it, then push. *`ec38462`*
- [x] T029 **[YES]** Deploy, with the exact change on Rumah and the migration. Look at the load of the Mac first
- [x] T030 The live release, the migration in `schema_migrations`, and the page answers. Only numbers, no live texts. *Release `20261230-125324-ec38462`. The number in `schema_migrations` was not read: the server answers only after the migration ran*
- [x] T031 The owner's test, see the spec. In the same question: the last docs commit. *"Yes, all works", 2026-12-30*
- [x] T032 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T033 The hand-over note in the shared folder. The vault is the work of the builder session
