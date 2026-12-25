# Implementation Plan: Redesign

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Five parts, each one deploy. This plan has the details of parts 1 and 2. Parts 3 to 5 get theirs when the part
before is live, because each one builds on what was learned.

Part 1 fixes two problems, lets one rated card make a study day, adds the keys, and takes one setting out that
did nothing. The look stays.

Part 2 gives all pages the look of the guide in one version: colours, fonts, shapes, menus, the login page and the
texts. What a page can do, and the order of things on it, stays.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export  
**New dependencies**: none in part 1. Part 2: three font packages, only for the build (`@fontsource/gowun-batang`,
`@fontsource/ibm-plex-sans-kr`, `@fontsource/nanum-pen-script`, all with the Open Font License 1.1)  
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
| 3 to 5 | planned when the part before is live |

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

## Complexity Tracking

No violations.
