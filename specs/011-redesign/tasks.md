# Tasks: Redesign

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/part-1.md](./contracts/part-1.md),
[contracts/part-2.md](./contracts/part-2.md), [contracts/part-3.md](./contracts/part-3.md),
[contracts/part-4.md](./contracts/part-4.md), [contracts/part-5.md](./contracts/part-5.md)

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

FR-012 to FR-015, FR-023 to FR-026, SC-001. API, rules of a round and texts: [contracts/part-3.md](./contracts/part-3.md).

### Start

- [x] T037 A restored backup outside the repo, all rows counted
- [x] T038 `DESIGN.md`: only the lines of this part from the newest guide

### Tests first

- [x] T039 [P] [US3] `tests/integration/today-data.test.ts`: study days of the month, total and last day, also around midnight; the lesson and its sentence; the first card is the first card of Review; an old daily goal does not matter and stays (FR-013, FR-014, FR-024)
- [x] T040 [P] [US3] `tests/integration/review-round.test.tsx`: a round of the setting and of fewer cards; a card that is due again after "Again"; "I know this word" and Undo; "5 more words"; nothing left; the next cards cannot be loaded; Stop (FR-012)
- [x] T041 [P] [US3] `tests/integration/today-page.test.tsx`: all cases of Today, no streak and no full number as a title, space then a number (SC-001), the menu number after a rating, a known word and Undo
- [x] T042 [P] [US3] `tests/integration/text-squares.test.ts`: all rules of the guide for a sentence in squares
- [x] T043 See them fail

### Build

- [x] T044 [US3] `settings-repository.ts`, `study-preferences*.ts`, the routes, the desktop bridge and Settings: the round in, the daily goal out (FR-012, FR-015)
- [x] T045 [US3] `home-dashboard.ts`, `content-library-repository.ts`, `daily-review-service.ts`: the data of Today, the lesson name on a card, a fixed order for cards with the same time
- [x] T046 [US3] `known-word-service.ts`: Undo from Review makes the card active again
- [x] T047 [US3] The shared parts: practice squares, text squares, progress squares, calendar, sound button
- [x] T048 [US3] Today, with first use and "Add basic words"
- [x] T049 [US3] Review: the round, header, front, answer, form, strip, end and nothing due; the menu number
- [x] T050 [US3] Take the week chart, `recharts` and the old known words box out
- [x] T051 [US3] Existing tests: only new texts, places and data. List them

### Check

- [x] T052 [US3] All tests, type check, build, container test, `npm audit`; search for keys, server names and real sentences
- [x] T053 [US3] By hand in Edge on the restored backup, quickstart steps 21 to 30. Count all rows (SC-001, SC-003, FR-023 to FR-026)
- [x] T054 [US3] Pictures of Today, Review and the end of a round for the owner
- [x] T055 [US3] **[YES]** `npm run deploy`. Then the live site, no card rated
- [x] T056 [US3] `proof.md`, the changed screens and texts to the designer session, a hand-over note

## Part 4: Reading and Edit (User Story 4)

FR-016 to FR-020, FR-023 to FR-026, SC-002, SC-003, SC-005, SC-007. API, rules and texts:
[contracts/part-4.md](./contracts/part-4.md).

### Start

- [x] T057 `plan.md`, `data-model.md`, `research.md`, `quickstart.md`, the contract, and the lines of this part in `DESIGN.md`
- [x] T058 Three gaps of part 3: the top of Today on a phone, Edit card below 1200 px without ratings, fields that grow with their text
- [x] T059 A restored backup outside the repo, all rows counted

### Tests first

- [x] T060 [P] [US4] `tests/integration/finished-lesson.test.ts`: finished after the last sentence, played or chosen; it stays with sentence 1 and ends with another one; the lesson at its last sentence before the update; a deleted place, also many and a whole lesson; the lesson on Today; the version before on the new data, and back (FR-018, FR-024)
- [x] T061 [P] [US4] `tests/integration/keep-playing.test.tsx` with a pretend voice: the next sentence by itself, the end, one sentence ahead, nothing while nothing plays, fast clicks, waiting, pause while waiting, the limit, the setting off, nothing yellow before the voice (FR-018, FR-019, SC-002)
- [x] T062 [P] [US4] `tests/integration/reading-page.test.tsx`: squares and lines, the switch, the note while playing, keys, signs, copy, opening saves nothing (FR-016, FR-017)
- [x] T063 [P] [US4] `tests/integration/edit-lesson-page.test.tsx`: all parts of the page, the source with its address, a refused save keeps all text (FR-020)
- [x] T064 See them fail. The data tests failed first. The page tests came after the pages, and one of them found a real fault: a failed clip was asked for again and again

### Build

- [x] T065 [US4] Migration 013, `content-library-repository.ts`, `prepare-move.ts`: finished, the deleted place, the lesson on Today
- [x] T066 [US4] The two settings: repository, service, route, desktop bridge, Settings
- [x] T067 [US4] `use-reading-session.ts` and `use-reading-playback.ts`: saving, requests, one ahead, waiting, the end
- [x] T068 [US4] Reading: header, sentences in squares and lines, word note, audio bar and its strip
- [x] T069 [US4] Edit lesson
- [x] T070 [US4] Today: "Read again"
- [x] T071 [US4] Existing tests: only new texts, places and data. List them

### Check

- [x] T072 [US4] All tests, type check, build, container test, `npm audit`; search for keys, server names and real sentences
- [x] T073 [US4] By hand in Edge on the restored backup, quickstart steps 31 to 43. Count all rows
- [x] T074 [US4] Pictures of a lesson with and without squares, a word note, the end and Edit lesson for the owner
- [x] T075 [US4] **[YES]** `npm run deploy`. Then the live site, no new audio
- [x] T076 [US4] `proof.md`, the changed screens and texts to the designer session, a hand-over note

## Part 5: Library, Add a lesson and Settings (User Story 5)

FR-021, FR-022, FR-023 to FR-028, SC-003, SC-005, SC-006. API, rules and texts:
[contracts/part-5.md](./contracts/part-5.md).

### Start

- [x] T077 `plan.md`, `data-model.md`, `research.md`, `quickstart.md`, the contract, and the lines of this part in `DESIGN.md`
- [x] T078 A restored backup outside the repo, all rows counted

### Tests first

- [x] T079 [P] [US5] `tests/integration/library-places.test.ts`: the place in the list and in the open lesson are the same, finished, new, a deleted sentence, the order "Last read", the title of generated sentences (FR-021, FR-027)
- [x] T080 [P] [US5] `tests/integration/library-page.test.tsx`: one click, the texts of a row, the same name twice, back from a lesson with a slow save, the three dots, nothing found, no lessons, no server (FR-021, FR-022)
- [x] T081 [P] [US5] `tests/integration/add-lesson-page.test.tsx`: the four ways, the slider, the title, the same text again, files, the limit, a wrong address, leaving with new text, the phone (FR-026)
- [x] T082 [P] [US5] `tests/integration/settings-page.test.tsx`: the four groups, the limit, a change that was not saved, "Same as phone"
- [x] T083 [US5] See them fail

### Build

- [x] T084 [US5] The place in the list, the title, the numbers of the limit: domain, data, services, server
- [x] T085 [US5] Library: the list, the rows, the three dots, the top, back from a lesson
- [x] T086 [US5] Add a lesson as a page
- [x] T087 [US5] Edit lesson from the Library
- [x] T088 [US5] Settings
- [x] T089 [US5] Existing tests: only new texts and places. List them

### Check

- [x] T090 [US5] All tests, type check, build, container test, `npm audit`; search for keys, server names and real sentences
- [x] T091 [US5] By hand in Edge on the restored backup, quickstart steps 44 to 53. Count all rows
- [x] T092 [US5] Pictures of the Library, Add a lesson and Settings for the owner
- [x] T093 [US5] **[YES]** `npm run deploy`. Then the live site, nothing new made
- [x] T094 [US5] `proof.md`, the changed screens and texts to the designer session, a hand-over note
