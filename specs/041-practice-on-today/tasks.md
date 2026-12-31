# Tasks: Practice on Today

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search it for secrets, server details and study data, then push it with a plain `git push origin main`. **Mark a task done only when all of it was really done.**

All texts in tests are invented. Nothing in this phase is paid.

## Phase 1: Before the code

- [x] T001 **[YES]** The drawing D and the choices A to C. *Yes on 2026-12-31, "Yes, D" and "Accept all three", in the planning session*
- [x] T002 All tests and the type check with Node 26. Write down the numbers. *203 files, 2670 of 2670 tests, types without errors*
- [x] T003 **[YES]** This spec. *Yes on 2026-12-31, "Yes, start the code"*
- [x] T004 Pictures and boxes of the end of a round of cards, from the version of now, for SC-005

## Phase 2: The server (US2)

- [x] T005 [US2] `today-waiting-round.test.ts`: line 3 of 5; opened and left; finished; one line deleted, before and after the line of now; all deleted; each language has its own; a round that waits when no line is there for a new one; ten answers change no row and ask nobody (with no waiting card in the data, because `getQueue` gives such a card a free place); the language in the answer; the empty list (FR-018 to FR-020, SC-002). See it fail
- [x] T006 [US2] `home-dashboard.ts`, `exercise-service.ts`, `daily-review-service.ts`, `create-services.ts`. `listRecentVocabulary` goes away

## Phase 3: The menu (US3)

- [x] T007 [P] [US3] `main-menu.test.tsx`, `main-menu-keyboard.test.tsx`: three items, no number, the arrow keys. See it fail
- [x] T008 [P] [US3] `today-page.test.tsx`: a tap on Today asks again, keeps the page and goes to the top; the end of a round of cards and of an exercise marks Today, and a tap opens it; the Library and Settings ask no number of cards; a new `main` for each page (FR-001 to FR-006). See it fail
- [x] T009 [US3] `shell-bootstrap.ts`, `app-shell.tsx`, `main-menu.tsx`, `use-return.ts`
- [x] T010 [US3] `review-screen.tsx`, `review-end.tsx`: the name "Cards", and no number for the menu (FR-022)

## Phase 4: Today (US1, US2)

- [x] T011 [P] [US1] `today-page.test.tsx`: the three sheets and their numbers; each case of FR-009 to FR-013, with both texts of an exercise and the width where each one shows; the line above and its rule for the days; one filled button in each case; the space key; what a screen reader gets (SC-003). See it fail
- [x] T012 [P] [US4] `today-old-versions.test.tsx`: an answer without the two new parts; a menu with "Review" from an old server; `/review` without a card; the answer has what an old page reads (FR-020, FR-021). See it fail
- [x] T013 [US1] `today-sheets.tsx`, `home-dashboard-screen.tsx`, `lesson-place.tsx`
- [x] T014 The tests that know the old Today, the old menu or the name "Review"

## Phase 5: Check

Result of T015 on 2026-12-31: 205 files, 2687 of 2687 tests, types without errors, the build passes. Result of T016 and T017: see "Measured" in the spec.

- [x] T015 All tests, build and types. Compare with T002
- [x] T016 The built page in a real browser with invented data, light and dark: 390 x 844, 390 x 680, 320 x 640, 640, 641, 768 x 1024, 1199, 1200, 1280 x 680, 1280 x 800, 1440 x 760 and 1440 x 900 px, with long texts, a round that waits, no line, no card. The heights go into the spec (SC-001, SC-004)
- [x] T017 The end of a round of cards, compared with T004 (SC-005)
- [x] T018 By hand once: a card, a lesson, both exercises, "Stop for now", Continue, Back in the browser
- [x] T019 `DESIGN.md` and `README.md`. The constitution check again
- [x] T020 Pictures to the owner, also the calendar at 768 px and "No lesson yet."
- [x] T021 **[YES]** Commit. Search it, then push
- [x] T022 **[YES]** Deploy. Look at the load of the Mac first. *Live since 2026-12-31*
- [x] T023 The live release, and the page answers. Only numbers, no live texts
- [x] T024 The owner's test, see the spec. In the same question: the last docs commit. *"ok works", on 2026-12-31*
- [x] T025 **[YES]** The docs commit, pushed, `0 0`, a clean folder
- [x] T026 The hand-over note in the shared folder. The vault is the work of the builder session
