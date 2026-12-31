# Tasks: Listen and Build Waits

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search all commits that are not on GitHub for keys, passwords, server details, study data and audio, then a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All lines in tests are invented, with a pretend Claude and a pretend voice. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** This spec, with the choices A to C, and the start of the code. *Yes on 2026-12-31, "Yes, start the code"*
- [x] T002 Write the answers into the spec. All tests and the type check with Node 26. Write down the numbers *Before the code: 205 files, 2687 tests, no type errors*

## Phase 2: The server (US1, US3, US4)

- [x] T003 [US1] `listen-waits.test.ts`: the same round at the same line, not shown and shown; the last line before "Finish"; "Finish"; "Finish" that did not arrive; a step of an old round; a line that is not in the round; an earlier step after a later one; only the new table changes (FR-001 to FR-009, FR-012, SC-003). See it fail *The new tests before the code: 50 of 108 failed*
- [x] T004 [US3] The same file: each row of "While the round waits". The waiting line of one lesson when another lesson has the same text (FR-011, FR-013). See it fail
- [x] T005 [US4] The same file: a new round with 5 others, with 2 others, with only 5 lines in all, on another day; "5 more lines"; no line for a new round, before the first one and after "5 more lines": the row stays the same and Today shows no round (FR-010, FR-020). See it fail
- [x] T006 `023_content_library_v12.sql`, `listen-round-repository.ts`, `build-line-repository.ts`
- [x] T007 `build-line.ts`, `build-line-service.ts`, `window-sona.ts`, `routes/listen.ts`, `create-services.ts`
- [x] T008 `build-line-round.test.ts`: the rule "changes no row" becomes "changes only the round"

## Phase 3: Today (US2)

- [x] T009 [P] [US2] `today-waiting-round.test.ts`: line 3 of 5; opened and left; finished; a line that left; all gone; no clip in the speed of now; both rounds wait; ten answers change no row, make no clip and ask nobody (SC-002). See it fail
- [x] T010 [P] [US2] `today-page.test.tsx`: "Continue" and "line 3 of 5" for one, for the other and for both, and each button opens its own round. See it fail
- [x] T011 [US2] `home-dashboard.ts`, `daily-review-service.ts`, `create-services.ts`, `today-sheets.tsx`

## Phase 4: The page (US1)

- [x] T012 [US1] `listen-come-back.test.tsx`, with the real server and with a pretend one: leave and come back before the first listen, with half of the words, after "Check", after "Show the line", and on the last line; the voice has the line of the saved place; a shown line without a clip asks for nothing before a tap; a refused sound is not red; the steps that go out; a step that fails says nothing; the hidden answer at a saved place. See it fail
- [x] T013 [US1] `use-build-voice.ts`, `use-build-round.ts`, `line-round.tsx`, `listen-screen.tsx`, `web-api.ts`
- [x] T014 The old tests that say "a refresh starts a new round" or "nothing is saved"

## Phase 5: Versions (US5)

- [x] T015 [US5] `today-old-versions.test.tsx` and `listen-come-back.test.tsx`: an old server without the new parts; an old page that never saves a step (FR-017). See it fail before the code where it can
- [x] T016 [US5] The way back: the test in the repo, and once by hand with the code of `edf573f` (plan, D6, SC-006) *The old code opened invented data after 023: Today, both exercises, a lesson, a new card with a rating, a deleted lesson and "Clear". The saved round stayed as it was*

## Phase 6: Check

- [x] T017 All tests, types and builds. Compare with T002. The tests of "Build from meaning" are unchanged (SC-005)
- [x] T018 The built page in a real browser with invented data and both rounds waiting, light and dark: 390 x 844, 390 x 680, 320 x 640, 640, 641, 768 x 1024, 1199, 1200, 1280 x 680, 1280 x 800, 1440 x 760 and 1440 x 900 px, with normal and long texts. The heights go into the spec (SC-004) *Not met: with a card sentence of three rows the page is 854 px. Not from this phase, see "Measured"*
- [x] T019 By hand once: come back to a line before and after "Check", with a refresh and with "Continue"
- [x] T020 `DESIGN.md` and `README.md`. The constitution check again
- [x] T021 Pictures to the owner
- [x] T022 **[YES]** Commit. Search it, then push. `0 0`
- [x] T023 **[YES]** Deploy, with the migration. Look at the load of the Mac first *Live since 2027-01-01*
- [x] T024 The live release, and the page answers. Only numbers, no live texts
- [x] T025 The owner's test, see the spec. In the same question: the last docs commit *"Works, commit docs", on 2027-01-01*
- [x] T026 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T027 The hand-over note `phase-22-listen-waits.md` in the shared folder. The vault is the work of the builder session
