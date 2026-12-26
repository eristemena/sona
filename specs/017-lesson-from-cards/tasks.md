# Tasks: Lesson from My Cards

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

No commit, no push and no branch without the owner's word. **Mark a task done only when all of it was really done.** **[YES]** = costs
money, or changes the repo or the server: wait for the owner's own yes in this session.

## Start

- [x] T001 The owner says yes to the spec. *2026-12-26*
- [x] T002 Tests and type check with Node 26 before any change
- [x] T003 The designer draws the three missing states

## Data and words

- [x] T004 `tests/integration/card-lesson-words.test.ts`: which words (FR-001 to FR-005). See it fail
- [x] T005 `tests/integration/card-lesson-marks.test.ts`: each row of "What changes the marks", the note and the deck (FR-020 to FR-022).
  See it fail
- [x] T006 The migration, the repositories, `card-lesson.ts`, and the marks in the reading session, the status and "Add to deck"

## Making the lesson

- [x] T007 `tests/integration/card-lesson-making.test.ts`: what Claude gets, the checks, which answer is saved, and each reason (FR-006 to
  FR-012a). See it fail
- [x] T008 `tests/integration/card-lesson-state.test.ts`: over the server, with a slow Claude, a second click, a failure, a stop in the
  middle, and "Close" (FR-013 to FR-018). See it fail
- [x] T009 The prompts, `claude-text.ts`, `card-lesson-service.ts`, the four calls, the address, and the desktop app

## Screens

- [x] T010 `tests/integration/card-lesson-page.test.tsx`: the page in all its states, and the Library. See it fail
- [x] T011 `tests/integration/card-lesson-reading.test.tsx`: the line, the circle, the text above, and the note. See it fail
- [x] T012 `tests/integration/card-lesson-round-end.test.tsx`: the button at the end of a round. See it fail
- [x] T013 The page, the Library, Reading, and the end of a round
- [x] T014 `DESIGN.md` in the repo

## Check

- [x] T015 All tests, type check, all builds, container test. Search the changed files for keys, server names and real sentences
- [x] T016 By hand in Edge, with invented lessons and a pretend Claude: step 4 of "Checks" in the spec
- [x] T017 Compare with the images at 390, 768 and 1440 px, light and dark
- [x] T018 **[YES]** The paid test: 3 invented lessons, at most $0.50. The owner reads the sentences. The cost goes into the spec
- [x] T019 On a copy of a backup: the migration runs, all old rows stay the same, the version before opens the data. Delete the copy
- [x] T020 **[YES]** Commit
- [x] T021 **[YES]** Deploy, then a look at the live site
