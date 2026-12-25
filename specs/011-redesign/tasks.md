# Tasks: Redesign

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/part-1.md](./contracts/part-1.md)

No commit, no push and no branch without the owner's word. `[P]` = can run in parallel. **Mark a task done only
when all of it was really done.** **[YES]** = changes the server or the live data: show the exact step and wait
for the owner's own yes in this session. Nothing of a later part may be in the folder before the part of now is
live.

## Part 1: Safe actions (User Story 1)

### Start

- [x] T001 Tests and type check with Node 26 before any change. *362 tests in 105 files pass, type check is clean*

### Tests first

- [x] T002 [P] [US1] `tests/integration/review-failed-actions.test.tsx`: a failed rating with 500 and without a server, a card that was already reviewed, the card form, a known word and undo (FR-001). See them fail. *all 9 fail on the code before*
- [x] T003 [P] [US1] `tests/integration/login-ended-unsaved-text.test.tsx`: Edit lesson, Add a lesson and Edit card, with Save and with another request; discard; no new text (FR-002). See them fail. *9 of 12 fail on the code before; the 3 without new text already worked*

### Build

- [x] T004 [US1] `use-review-session.ts`, `use-review-queue.ts` and the review components: errors apart from success, the card and its answer stay open, reasons, the card form keeps its text (FR-001)
- [x] T005 [US1] `unsaved-text.ts` and `web-api.ts`, then the three forms (FR-002)
- [x] T006 [US1] Keys and focus in Review, with `tests/integration/review-keys.test.tsx` (FR-006)
- [x] T007 [US1] `012_home_dashboard_v2.sql`, the streak and the week in `content-library-repository.ts`, `prepare-move.ts`; `tests/integration/study-days.test.ts` with old data, midnight, a deleted card and a rating by the version before (FR-003, FR-004, FR-024)
- [x] T008 [P] [US1] Take `maxLlmCallsPerSession` out of the screen, the API, the desktop bridge, the code and `DESIGN.md` (FR-005)

### Check

- [x] T009 [US1] All tests, type check, build, container test, `npm audit`; search the changed files for keys, server names and real sentences. *398 tests in 109 files, 94 container checks, 0 problems in the packages of the server (`npm audit --omit=dev`). The tools that pack the desktop app have old warnings, not changed here*
- [x] T010 [US1] By hand in Edge on a restored backup, all steps of [quickstart.md](./quickstart.md). Compare the count of all rows (SC-004, SC-005). *0 rows lost, 13 study days; the version before opens the data and adds a day*
- [x] T011 [US1] The owner sees what is ready
- [x] T012 [US1] **[YES]** `npm run deploy`. Then the live site: each page, Settings, 13 study days
- [x] T013 [US1] `proof.md`, the changed screens and texts to the designer session, a hand-over note

## Part 2: The new look (User Story 2)

Not planned yet. Starts when the owner says so, after part 1 is live. FR-007 to FR-011, FR-025, FR-026.

## Part 3: Today and Review (User Story 3)

Not planned yet. FR-012 to FR-015.

## Part 4: Reading and Edit (User Story 4)

Not planned yet. FR-016 to FR-020.

## Part 5: Library, Add a lesson and Settings (User Story 5)

Not planned yet. FR-021, FR-022, FR-027.
