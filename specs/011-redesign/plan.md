# Implementation Plan: Redesign

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

Five parts, each one deploy. This plan has the details of part 1 only. Parts 2 to 5 get theirs when the part
before is live, because each one builds on what was learned.

Part 1 fixes two problems, lets one rated card make a study day, adds the keys, and takes one setting out that
did nothing. The look stays.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export  
**New dependencies**: none in part 1  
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
| 2 to 5 | planned when the part before is live |

## Risks, part 1

| Risk | Answer |
|---|---|
| A Sona page that was open during the deploy saves a setting with the old field | The server refuses it, and the page says that it was not saved. A reload fixes it. The same is true after a way back |
| The day is worked out by the database and by the program | Both use the time zone of the computer. The server is on the time of the learner. A test compares both around midnight |
| A failed request in the background opens the login page | The page asks first if there is new text, for every request at one place |
| Focus moves and a second press rates a card by accident | After the answer opens, the focus is on the answer, not on a rating |

## Complexity Tracking

No violations.
