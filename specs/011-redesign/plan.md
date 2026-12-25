# Implementation Plan: Redesign

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Five parts, each one deploy. Each part got its details when the one before was live, because each one builds on what
was learned.

Part 1 fixes two problems, lets one rated card make a study day, adds the keys, and takes one setting out that
did nothing. The look stays.

Part 2 gives all pages the look of the guide in one version: colours, fonts, shapes, menus, the login page and the
texts. What a page can do, and the order of things on it, stays.

Part 3 makes the start small: Today shows one card, and Review goes in rounds of five. The streak, the chart of seven
days and the daily goal go away. A calendar shows the study days of this month.

Part 4 changes the lesson. The next sentence starts by itself, and Sona makes its audio one sentence ahead. The text
stands in squares or in normal lines. The word note no longer covers the text. Sona knows when a lesson is finished.
Edit lesson gets its new page.

Part 5 shows the place of each lesson in the Library, and one click opens it there. Add a lesson becomes a full page. The
settings stand in four groups. This is the last part.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export  
**New dependencies**: none in part 1. Part 2: three font packages, only for the build (`@fontsource/gowun-batang`,
`@fontsource/ibm-plex-sans-kr`, `@fontsource/nanum-pen-script`, all with the Open Font License 1.1). Part 3 takes `recharts` out  
**Storage**: SQLite, one new table with two triggers. No change to an existing table  
**Testing**: Vitest with a pretend server; the container test; Edge on a restored backup  
**Constraints**: the version before must open the data; the repo is public; no paid call in a test; every change
on the server needs the owner's own yes  
**Scale/Scope**: one owner, 52 cards, 13 study days

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass. Study days are on the server. Nothing new goes out.
- **Learner-owned content**: pass, and better: new text is not lost any more.
- **Bounded review load**: pass. No new cards, and no change to when a card comes back.
- **Reading and listening**: pass. Not touched in part 1.
- **Complexity**: pass. No new dependency, no new process.
- **Regression coverage and a manual path**: tests for each requirement of part 1; import, read and review by
  hand on a restored backup.

Re-check after design: no change.

## Project Structure, part 1

```text
packages/domain/src/
  contracts/window-sona.ts            without maxLlmCallsPerSession
  settings/study-preferences.ts       same
packages/data/src/sqlite/
  migrations/012_home_dashboard_v2.sql   NEW  study_days, filled once, then by two triggers
  content-library-repository.ts       streak and week use the study days and the ratings
  settings-repository.ts              without maxLlmCallsPerSession
packages/services/src/settings/, apps/server/src/routes/settings.ts, apps/desktop/src/preload/   same
apps/renderer/
  lib/use-review-keys.ts              NEW  space and 1 to 4
  components/ui/error-message.tsx     NEW  the red box, and the login message
  lib/unsaved-text.ts                 NEW  knows if a page has new text, and if the login has ended
  lib/web-api.ts                      a 401 opens the login page only when there is no new text
  lib/use-review-session.ts, use-review-queue.ts   a failure keeps the card open and has its own kind
  components/review/                  error box, keys, focus, card form
  components/reading/content-edit-view.tsx, components/library/add-content-dialog.tsx   the login message
  components/settings/theme-settings.tsx   one field less
scripts/prepare-move.ts               knows step 12 and the new table
```

## Design, part 1

See [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/part-1.md](./contracts/part-1.md) and [quickstart.md](./quickstart.md).

## Order of Work

| Part | Way back |
|---|---|
| 1 Safe actions | `npm run deploy -- --back`. The version before does not know `study_days`, but the triggers still fill it |
| 2 The new look | `npm run deploy -- --back`. The data does not change, so nothing else is needed |
| 3 Today and Review | `npm run deploy -- --back`. The version before does not read the new setting |
| 4 Reading and Edit | `npm run deploy -- --back`. The version before does not read the new column. The triggers keep it right |
| 5 Library, Add a lesson, Settings | `npm run deploy -- --back`. The data does not change |

## Project Structure, part 2

```text
DESIGN.md                             the guide of design A, without images and names
apps/renderer/
  scripts/copy-fonts.mjs              NEW  font parts and one small stylesheet, from the packages to public/fonts
  public/fonts/                       made by the build, not in git. Pretendard goes away
  app/globals.css                     all colours, once. Base styles, focus line, movement
  app/layout.tsx                      the font stylesheet, no fixed theme
  app/web-api-bridge.tsx              without the bar at the top
  components/ui/                      button, dialog, error-message; NEW: sheet, text-field, choice-buttons, logo
  components/shell/
    app-shell.tsx                     a page below a menu
    main-menu.tsx                     NEW  at the top, or at the bottom to 640 px. In place of sidebar-nav*.tsx
    page.tsx                          in place of main-content-placeholder.tsx
  lib/use-page-title.ts               NEW  the name in the browser tab
  components/{review,library,reading,settings}/   the look and the texts, see contracts/part-2.md
apps/server/
  login/                              new page, logo files, one small font file with its licence
  src/login.ts, src/app.ts            the new files; the stylesheet of the fonts is kept by the browser
packages/{domain,services,data}/      only texts that a page shows, and the name "Today" in the menu
scripts/deploy.mjs                    without the copy of Pretendard
tests/integration/look.test.ts        NEW  contrast, and nothing of the old look in the code
```

## Design, part 2

See [research.md](./research.md), [contracts/part-2.md](./contracts/part-2.md) and
[quickstart.md](./quickstart.md). [data-model.md](./data-model.md) does not change: no migration, no new setting.

## Project Structure, part 3

```text
packages/domain/src/
  content/home-dashboard.ts           the data of Today: first card, lesson, study days
  content/review-card.ts              roundSize in the queue, the lesson name on a card
  settings/study-preferences.ts       DEFAULT_ROUND_SIZE, MAX_ROUND_SIZE
packages/data/src/sqlite/             the queries, the setting study.roundSize. No migration
packages/services/src/content/
  daily-review-service.ts             Today takes its first card and its number from getQueue
  known-word-service.ts               Undo from Review
apps/server/src/routes/, apps/desktop/src/preload/   the setting
apps/renderer/
  lib/text-squares.ts                 NEW  one sentence in rows of squares. Part 4 uses it for a lesson
  lib/use-review-session.ts           the round
  lib/use-free-width.ts               NEW  how wide the place for squares is
  components/ui/{practice,text,progress}-squares.tsx, sound-button.tsx   NEW
  components/review/home-dashboard-screen.tsx, study-calendar.tsx, lesson-to-continue.tsx   Today
  components/review/review-*.tsx      Review, and review-end.tsx NEW for the end and for nothing due
  components/shell/app-shell.tsx      no menu in a round, the number after Review
```

## Design, part 3

See [contracts/part-3.md](./contracts/part-3.md), [research.md](./research.md) and [quickstart.md](./quickstart.md).

**The lesson on Today, until part 4 knows "finished"**: the lesson that was open last and is not at its last sentence.
Without one: the newest lesson that was never opened, at sentence 1. Without one: the lesson that was open last. A
lesson without sentences is never offered.

## Project Structure, part 4

```text
packages/domain/src/                  squares and keepPlaying in the lesson and the settings, isFinished on Today
packages/data/src/sqlite/
  migrations/013_sync_reading_audio_v4.sql   NEW  is_finished, and the place of a deleted sentence
  content-library-repository.ts       a finished lesson opens at sentence 1, the lesson on Today
  settings-repository.ts              two switches
packages/services/, apps/server/, apps/desktop/   the settings, one new call
scripts/prepare-move.ts               knows step 13
apps/renderer/
  lib/use-reading-session.ts          the lesson, the current sentence, when the place is saved
  lib/use-lesson-player.ts            NEW  one audio element: which clip is asked for and when, wait, go on, the end
  lib/lesson-words.ts                 NEW  the words of a sentence, and which sign belongs to which word
  components/reading/
    reading-view.tsx, reading-header.tsx, lesson-text.tsx, lesson-sentence.tsx, word-note.tsx, audio-bar.tsx   the page
    content-edit-view.tsx, lesson-source.tsx   Edit lesson
  components/ui/switch.tsx, growing-textarea.tsx, lib/copy-sentences.ts, use-wait.ts, use-covered-height.ts   NEW
  components/settings/theme-settings.tsx   two rows
```

## Design, part 4

See [contracts/part-4.md](./contracts/part-4.md), [data-model.md](./data-model.md), [research.md](./research.md) and
[quickstart.md](./quickstart.md).

## Project Structure, part 5

```text
packages/domain/src/
  contracts/content-library.ts        LibraryLesson with its place, the title of generated sentences
  settings/paid-limit.ts              NEW  the two numbers of the limit, for the server and for Settings
packages/data/src/sqlite/content-library-repository.ts   the place in the list. No migration
packages/services/src/content/generated-content-service.ts, limits/paid-limit.ts   the title, the numbers
apps/server/src/routes/content.ts     the title
apps/renderer/
  lib/content-library-filters.ts      "Last read", the texts of a row, two lessons with one name
  lib/use-content-library.ts          the list, and a new list after a lesson. No chosen lesson any more
  lib/use-reading-session.ts          says when all places are saved
  lib/use-is-phone.ts                 NEW
  components/library/
    content-library-screen.tsx        which page is open: list, add, read, edit
    lesson-list.tsx, lesson-row.tsx, lesson-menu.tsx   NEW, in place of content-library-card.tsx
    content-library-toolbar.tsx       the top of the sheet
    add-lesson-page.tsx, sentence-count.tsx, subtitle-file.tsx   NEW, in place of add-content-dialog.tsx
    lesson-editor.tsx                 NEW  loads the sentences for Edit lesson
  components/shell/app-shell.tsx      no menu in Add a lesson, full paper on a phone
  components/settings/theme-settings.tsx   four groups
```

## Design, part 5

See [contracts/part-5.md](./contracts/part-5.md), [data-model.md](./data-model.md), [research.md](./research.md) and
[quickstart.md](./quickstart.md).

## Risks, part 1

| Risk | Answer |
|---|---|
| A Sona page that was open during the deploy saves a setting with the old field | The server refuses it, and the page says that it was not saved. A reload fixes it. The same is true after a way back |
| The day is worked out by the database and by the program | Both use the time zone of the computer. The server is on the time of the learner. A test compares both around midnight |
| A failed request in the background opens the login page | The page asks first if there is new text, for every request at one place |
| Focus moves and a second press rates a card by accident | After the answer opens, the focus is on the answer, not on a rating |

## Risks, part 2

| Risk | Answer |
|---|---|
| An old colour or a round corner stays somewhere | A test looks for the old names, round corners, gradients and capital labels in the code. One picture of each page in both themes |
| About 290 checks in the tests look for a text on the screen, and many texts change | Change a test only for its text or place, never for what it proves. A list of all changed tests stands in the proof |
| Without the bar at the top, a failed request says nothing | Each page is checked with a stopped server. The place in a lesson is saved in the background: when that fails, the next request that shows something says it |
| The fonts are 8.3 MB on the server | The browser loads only the parts of a page. Measured in the browser for each page |
| Another width than the four breaks | Also 640 and 641 px, 1199 and 1200 px, and page zoom of 200% |
| The menu goes away in a lesson, and there is no way back | Each page without a menu has its own way back. A test checks it |
| Real lesson texts get into the public repo with the guide or a picture | No picture goes into the repo. The guide gets made-up examples. A search before each commit |

## Risks, part 3

| Risk | Answer |
|---|---|
| Today and Review show different cards | One function gives both. Cards with the same due time have a fixed order. Today gives the id of its card to Review, and Review opens only this card |
| A card is due again during its round, and the round never ends or counts wrong | The round counts ratings and remembers the rated cards. A test gives a card back at once |
| Undo loses the card, because more than 20 cards are active. The real data has more | Undo from Review makes the card active again. A test has more than 20 active cards |
| A page that was open during the deploy asks for the old data | A reload fixes it. Saving a setting with the old field is refused and says so, as in part 1 |
| A way back: the version before does not know the new setting | It does not read it. The row of the daily goal stays. The version before is started on the same data |
| The menu goes away in a round, and there is no way back | "Stop for now" is always there. The menu stands on the end, on nothing due, and when the cards cannot be loaded |
| The date of the browser and of the server are not the same | Today uses the day of the server for the calendar and for the words "study day" |
| Squares for a long sentence do not fit, or copy as single letters | Rules with tests, and a check by hand of copy, 200% zoom and a screen reader name |

## Risks, part 4

| Risk | Answer |
|---|---|
| "Keep playing" makes new audio by itself, and that costs money | One sentence ahead, only while a sentence plays. The limit of the server stays. A test counts the requests. Pretend voice in all tests |
| A look inside a finished lesson makes it unfinished | Opening and a click on a word save nothing. The first sentence never ends "finished" |
| The migration changes a real place | It changes only the new column. All rows are compared before and after |
| A way back after the migration | The version before is started on the new data, and saves a place. Then the new one again |
| The page scrolls away while the learner reads somewhere else | It scrolls only when the sentence leaves the middle, and not after a scroll by hand until the next sentence |
| Two sounds at once, or a sentence that starts late | One audio element, and each answer is checked against the current wish |
| A long lesson is slow, because each letter has a square | Only the sentences that changed are drawn again. Checked with the longest real lesson |

## Risks, part 5

| Risk | Answer |
|---|---|
| The Library shows another place than the open lesson | Both read the same row. A test, and by hand a comparison of every lesson on the backup |
| Back from a lesson, the list is loaded before the last place is saved | The list waits for the save. A test with a slow save |
| One click opens a lesson, and a learner only wanted to look | Opening saves nothing. The order and "new" stay |
| A new lesson is hard to find, because "Last read" shows it below the read ones | The new lesson opens at once |
| New text is lost with one click on "Library" | A question first, as on Edit lesson. An ended login keeps the page |
| Enter in the topic field starts a paid request by accident | Only the button starts it |
| 80 squares do not fit in a narrow row | They get narrower, and never push the row. Checked at 375, 768, 1200 and 1440 px |
| A page from before the deploy meets the new server, or the other way round | The new field of the list is not read by an old page. A title is refused by an old server and the page says so |

## Complexity Tracking

No violations.
