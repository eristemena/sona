# Tasks: Undo a Rating

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search all commits that are not on GitHub for keys, passwords, server details, study data and audio, then a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All words in tests are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** This spec, with the three questions, and the start of the code *Yes on 2027-01-01, "Accept all, start"*
- [x] T002 Write the answers into the spec. All tests and the type check with Node 26. Write down the numbers *Before the code: 216 files, 2971 tests, no type errors*

## Phase 2: The server (US1, US2, US4)

- [x] T003 [US1] `undo-rating.test.ts`: all rows before and after, for 4 ratings x 5 starts, then a new rating next to a twin card (FR-001, FR-003 to FR-005, SC-001, SC-002). See it fail
- [x] T004 [P] [US1] The same file: the study day, in all cases of the plan (FR-006). See it fail
- [x] T005 [P] [US2] The same file: the end of the round (FR-002, FR-007, SC-003). See it fail
- [x] T006 [P] [US1] The same file: the waiting cards (FR-008). See it fail
- [x] T007 [P] [US4] The same file: twice, rated again, deleted, known, known and back, changed texts, an error in the middle (FR-009, FR-010, SC-003). See it fail *51 of 51 failed before the code, and pass now*
- [x] T008 `024_daily_vocabulary_review_v2.sql`, `last-rating-repository.ts`, `content-library-repository.ts`
- [x] T009 `daily-review-service.ts`, the types, `routes/review.ts`, `errors.ts`, `web-api.ts`

## Phase 3: The page (US1 to US4)

- [x] T010 [US1] `undo-rating-round.test.tsx`: back to the card, the number, the focus, an open answer, "Again", the next rating, Edit card in between, two taps, a double tap (FR-011 to FR-014, FR-019). See it fail
- [x] T011 [US2] The same file: the end page and back, with the real server; "5 more words" while Undo works; "Stop for now" (FR-011, FR-014). See it fail
- [x] T012 [US3] `review-card-known-word-undo.test.tsx`, `review-round.test.tsx`: the same line, only the last action, question 1 for a known word (FR-013). See it fail *Written in `undo-rating-round.test.tsx`. Only `review-round.test.tsx` changed, for question 1*
- [x] T013 [US4] `review-failed-actions.test.tsx`: an error, each refusal, no server, an unknown request, a login that ended (FR-010, FR-015, FR-018). See it fail *Written in `undo-rating-round.test.tsx`. The older file stays as it was and passes. 27 of 29 page tests failed before the code*
- [x] T014 `use-review-session.ts`, `last-action-line.tsx`, `review-screen.tsx`, `review-end.tsx`
- [x] T015 [US2] The place of the line at 640 and 641 px, and on "No words to review now." (FR-016, FR-017)

## Phase 4: Versions (US4)

- [x] T016 [US4] A page from before with the new server, and a new page with a server without the request (FR-020) *With tests, and in Edge with both real versions*
- [x] T017 [US4] The real code of `aa47ffb`, outside the repo, on a copy of invented data: open, rate, edit, and rate a card that was taken back. Then the new version again (FR-021, SC-006) *11 of 11 checks*

## Phase 5: Check

- [x] T018 All tests, types and builds. Compare with T002 *218 files, 3051 tests, all pass. Types and builds good*
- [x] T019 The built page in a real browser with invented data, light and dark: 1440 x 900, 768 x 1024, 390 x 844, 375 x 667 and 320 x 640 px. In a round, at the end, a known word, a long word, an error. The sizes go into the spec (SC-004, SC-005)
- [x] T020 `DESIGN.md`. The constitution check again
- [x] T021 Pictures to the owner *Shown with the question for the commit*
- [x] T022 **[YES]** Commit. Search it, then push. `0 0` *`ed26489`*
- [x] T023 **[YES]** Deploy, with the migration. Look at the load of the Mac first *Yes on 2027-01-01. Both versions opened a copy of the real data in the deploy*
- [x] T024 The live release, and the page answers. Only numbers, no live texts *Live since 2027-01-01*
- [x] T025 The owner's test, see the spec. In the same question: the last docs commit *"Good, commit docs", 2027-01-01*
- [x] T026 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T027 The hand-over note `phase-24-undo-a-rating.md` in the shared folder. The vault is the work of the builder session
