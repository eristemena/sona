# Tasks: Redesign

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/part-1.md](./contracts/part-1.md),
[contracts/part-2.md](./contracts/part-2.md)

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

FR-007 to FR-011, FR-023 to FR-026, FR-028. Texts and pages: [contracts/part-2.md](./contracts/part-2.md).

### Start

- [x] T014 **[YES]** The commit of part 1, so that both parts stay apart. No change of app code before it
- [x] T015 `DESIGN.md` in the repo: the guide of design A, without images, names and real lesson texts (FR-007)
- [x] T016 The three font packages; `copy-fonts.mjs`; the build, the deploy script and the server without Pretendard; the browser keeps the fonts; a test for the files and the licences (FR-009)

### Tests first

- [x] T017 [P] [US2] `tests/integration/look.test.ts`: all colour pairs of the guide have their contrast; no old token, round sheet, gradient, capital label or fixed colour in the code of a page; no text with "local" (FR-007, FR-011, FR-025). See it fail
- [x] T018 [P] [US2] Tests for the menu (names, number hidden when 0 or not loaded, keys, not in Reading and Edit, a way back), the tab titles, and "Log out" in Settings (FR-008). See them fail
- [x] T019 [P] [US2] Tests for a stopped server on Home, Library, Settings, Reading and Review: the reason in the page, "Try again" works, no bar, no empty library and no 0 cards. See them fail

### Build

- [x] T020 [US2] `globals.css` and `layout.tsx`: colours, fonts, focus line, movement, theme without a flash (FR-007)
- [x] T021 [US2] The shared parts: button, sheet, text field, choice buttons, question, error message, logo, marks of the ratings
- [x] T022 [US2] The menu and the page around the content, tab titles, no bar at the top
- [x] T023 [US2] Login page with its own files, all its states, "This can take a few seconds." after 2 seconds (FR-010)
- [x] T024 [P] [US2] Home
- [x] T025 [P] [US2] Library with the side panel, Add a lesson, delete question
- [x] T026 [P] [US2] Reading, word note and audio bar
- [x] T027 [P] [US2] Edit lesson with its questions
- [x] T028 [P] [US2] Review: front, answer, form, ratings with marks, messages, end, known words
- [x] T029 [P] [US2] Settings with "This device"
- [x] T030 [US2] Texts that come from the server, see the contract (FR-011)
- [x] T031 [US2] Existing tests: only new texts and places. List them

### Check

- [x] T032 [US2] All tests, type check, build, container test, `npm audit`; search for keys, server names and real sentences
- [x] T033 [US2] By hand in Edge on a restored backup, quickstart steps 11 to 19 (SC-003, SC-005, FR-025, FR-026)
- [x] T034 [US2] One picture of each page for the owner (SC-006). The owner sees what is ready
- [x] T035 [US2] **[YES]** `npm run deploy`. Then the live site, both themes, no card rated
- [x] T036 [US2] `proof.md`, the changed screens and texts to the designer session, a hand-over note

## Part 3: Today and Review (User Story 3)

Not planned yet. FR-012 to FR-015.

## Part 4: Reading and Edit (User Story 4)

Not planned yet. FR-016 to FR-020.

## Part 5: Library, Add a lesson and Settings (User Story 5)

Not planned yet. FR-021, FR-022, FR-027.
