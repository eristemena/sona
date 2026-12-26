# Six Fixes After the Design Check

**Created**: 2026-12-26 | **Status**: Live

The designer compared the whole app with the design and found six differences. The owner said to fix all six. Only the pages
changed: no new call, no change of the data.

| # | Now |
|---|---|
| 1 | After a question, the focus is on the button that opened it. For Delete in the Library, that is the three dots, also when the lesson could not be deleted. After a delete, it is the row next to it |
| 2 | Today, with no cards and all lessons finished: "Read again", no number, and all squares red |
| 3 | Review, "Edit card" and "I know this word": the text is `--ink` on hover. The same for "Edit" in a lesson and "Add a sentence here" in Edit lesson, which the designer found later |
| 4 | A Korean part inside English text has `lang="ko"`. The names of buttons have it too |
| 5 | Add a lesson, 641 to 1199 px: the squares for the number are 44 px high to touch. They still look 30 px high |
| 6 | Curly quotes around the search text and around the name of a lesson |

## Checked on the Mac (2026-12-26)

- 645 tests and the type check are good. `npm audit --omit=dev`: 0 problems. New tests: `question-focus` and `korean-text`. All
  tests of `question-focus` fail without the fix.
- By hand in Edge, with made-up lessons and without keys:
  - The keyboard focus after "Clear", "Add again", "Delete" and "Discard", and after a real delete. The tests also try Esc and
    the safe button of every other question.
  - Today with finished lessons at 390, 768 and 1440 px.
  - Hover: the contrast is 12.0 on Paper and 7.6 on Blackboard.
  - Today and Library with and without `lang="ko"`: all places and sizes are the same at 390, 768 and 1440 px.
  - The touch area is 44 px at 641, 768 and 1199 px. Nothing is wider than the page.

## On the real server (2026-12-26, 09:37)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of the
  data. All rows are the same before and after, and there is no warning in the log.
- The page files on the server are the same as on the Mac.
- In Edge, with saves blocked in the test tab: the focus after "Clear" and Esc, `lang="ko"` in the Library, and the curly quotes.

## Not tested

- A real screen reader, a real phone, and Safari.
- The container test did not run again, because nothing changed on the server.
