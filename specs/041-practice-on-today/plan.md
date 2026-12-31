# Implementation Plan: Practice on Today

**Branch**: none (`main`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

One small read on the server, a shorter menu, and a new Today. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite. No migration, and no new write
**Testing**: Vitest with jsdom and a pretend Claude; a real browser at 12 window sizes
**Constraints**: the repo is public, so all test texts are invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing new goes out.
- **II. Learner-owned content**: pass. No content changes.
- **III. Bounded review load**: pass. The same cards, the same round size. No number of due cards in the menu, so less pressure.
- **IV. Reading and listening**: pass. Cards, lesson and both exercises stand together.
- **V. Simplicity**: pass. No package, no table. One request and one list go away.
- **Data survives**: pass. Nothing is written. `--back` is safe.

## Research and decisions

### D1. The round that waits

`ExerciseService.getRound` can start a round and a paid request, so Today never calls it. `findOpen` makes `more` too, which reads all lines.

The first half of `findOpen` becomes its own function: it reads the last round, takes the lines that are still there, and finds the line of now. `findOpen` uses it, and so does the new `findWaiting(language)`, which gives `{ line, lineCount }` or null. So both always count in the same way (FR-019).

`HomeDashboardSnapshot` gets:

| Field | What |
|---|---|
| `waitingRound?: { line: number; lineCount: number } \| null` | `line` counts from 1 |
| `language?: MeaningLanguage` | From `getQueue`, which knows it already |
| `recentVocabulary: []` | Always empty, with a note why |

The two new fields are optional in the type, so the page has to think of an old server. `listRecentVocabulary` in the repository goes away.

### D2. The menu

- `'review'` leaves `NavigationDestinationId` and the list. In `app-shell.tsx`, the page `review` belongs to `dashboard`.
- `MainMenu` gets the list of the page itself, not `state.navigation` (FR-003). The server still sends its list, for windows from before.
- **The key of `main`** is now `exercise ?? activeDestination`. It becomes the name of the page for `review`, `listen` and `build`, and else the destination. The Library, Add a lesson and a lesson keep one key, because one screen holds them and must stay open.
- `needsDueCount`, `reviewDueCount`, `freshCount` and `onDueCountChange` go away.

### D3. A tap on Today while on Today

`go()` does nothing for the same address, and this stays. `use-return.ts` already has the list of everything that gets fresh numbers after a long time. It gets one small function that calls them now. On Today these are the numbers and the date. The page does not go blank, because `useHomeDashboard` keeps the old numbers until the new ones are there. The shell also goes to the top.

### D4. One structure for three widths

Each sheet has its parts once, in the order for a screen reader: number and name, content, button, small text. CSS puts them in place:

| Width | Way |
|---|---|
| Up to 1199 px | A grid with two columns. The button stands in the first row, on the right |
| From 1200 px | A column. The content stands in the middle, the button at the bottom |

So there is no part that exists two times, and no code asks for the width. An exercise is a grid too: on a phone its button stands on the right of two rows of text, from 641 px under them.

**The sizes** come from the source of the drawings:

| Part | Up to 640 px | 641 to 1199 px | From 1200 px |
|---|---|---|---|
| Sheet | 14, 20, 16 px room | 26, 36, 28 px | 28 px, from 1440 px 32 and 36 px |
| Number and name | 34 px row, 20 px letters | 42 px, 27 px | 48 px, 32 px |
| Squares of the word | At most 70 px | 96 px | 90 px |
| Sentence of the card | 20 px | 24 px | 22 px |
| Name and sentence of the lesson | 17 and 17 px | 22 and 20 px | 27 and 22 px |
| Buttons | 46 px high | 54 and 46 px | 54 px, full width. Exercises 46 px |

### D5. The lesson

`LessonPlace` is also used at the end of a round of cards. Its form for Today (`isOnToday`) goes out of it, and what stays is the form for the end of a round, class by class the same. Today gets its own sheet. `LessonSquares` is used by both: `isOnToday` now means "a bar where the squares are too narrow", at each width.

### D6. The numbers for a screen reader

`<ol role="list">` with three `<li>`. A list without its own signs is not read as a list in Safari, so the role is written. The red number is normal text before the `<h2>`, so it is read once, and the heading is only "Cards".

## Project Structure

```text
packages/domain/src/
  content/home-dashboard.ts            two new fields, one empty list
  contracts/shell-bootstrap.ts         three items
packages/data/src/sqlite/
  content-library-repository.ts        the list of the last words goes away
packages/services/src/
  content/exercise-service.ts          the small read
  content/daily-review-service.ts, create-services.ts
apps/renderer/
  lib/use-return.ts                    fresh numbers now
  components/shell/app-shell.tsx, main-menu.tsx
  components/review/home-dashboard-screen.tsx    the page, the first use, the errors
  components/review/today-sheets.tsx   NEW  the three sheets
  components/review/lesson-place.tsx, review-screen.tsx, review-end.tsx
tests/integration/
  today-waiting-round.test.ts          NEW  the small read, with the real server
  today-page.test.tsx                  the three sheets, the menu, the tap on Today
  today-old-versions.test.tsx          NEW  an old server, an old answer
  more cases and changed names in the tests of the menu, the rounds and the return
DESIGN.md, README.md                   same time as the code
```

## Risks

| Risk | What we do |
|---|---|
| Today starts a round or a paid request | A read of its own, and a test that compares all rows and counts the requests |
| It does not fit at 390 x 844 px | Measured in the app before the commit. If not, the owner gets the number |
| The page shakes, as before `4b3d2f5` | The room for the scroll bar stays, with its test |
| The end of a round changes by accident | Its boxes are measured before and after |
| An open window from before breaks | The empty list stays in the answer, with a test |
| The React of Next has fewer functions than the one of the tests | The built page is looked at in a real browser |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
