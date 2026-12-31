# Implementation Plan: Listen and Build Waits

**Branch**: none (`main`) | **Date**: 2026-12-31 | **Spec**: [spec.md](./spec.md)

## Summary

One new table with one row, one small request that saves a step, and one more part in the answer for Today. The page starts at the saved place. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, one migration that adds one table
**Testing**: Vitest with jsdom, a pretend Claude and a pretend voice; a real browser at 12 window sizes
**Constraints**: the repo is public, so all test texts are invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. The round is on the learner's server. Nothing new goes out.
- **II. Learner-owned content**: pass. No content changes. Each line keeps its lesson.
- **III. Bounded review load**: pass. No card, no date. At most one round waits.
- **IV. Reading and listening**: pass. The first listen stays.
- **V. Simplicity**: pass. No package, no program in the background. One table, because the old one cannot hold this round (D1).
- **Data survives**: pass. No old table changes. The version before opens the data, with a test.

## Research and decisions

### D1. The table

`packages/data/src/sqlite/migrations/023_content_library_v12.sql`:

```sql
CREATE TABLE listen_rounds (
  -- Always 1: there is one round.
  number INTEGER PRIMARY KEY NOT NULL CHECK (number = 1),
  id TEXT NOT NULL,
  -- [{ "blockId": …, "korean": … }] in their order. The text shows if the line was changed.
  lines TEXT NOT NULL,
  place INTEGER NOT NULL,
  is_shown INTEGER NOT NULL CHECK (is_shown IN (0, 1)),
  started_at INTEGER NOT NULL
);
```

- **Not chosen: `exercise_rounds`.** Its language must be "en" or "id", with one row for each. To change this, the table must be built again, and the version before would read a row that it does not know.
- The name of the file must have `content_library` in it, or `run-migrations.ts` never runs it. A test looks in `schema_migrations`.
- The place counts in the saved lines, not in the ones that are left. All lines behind the learner: the round is over. This is the same as in 036.

### D2. The repository

New file `packages/data/src/sqlite/listen-round-repository.ts`, beside `exercise-round-repository.ts`: `find()`, `start()` and `goTo(id, place, isShown)`.

**Only forward (FR-007)** is one condition in the `UPDATE`, so two requests cannot get between a read and a write:

```sql
UPDATE listen_rounds SET place = @place, is_shown = @isShown
WHERE id = @id AND (place < @place OR (place = @place AND is_shown < @isShown))
```

`SqliteBuildLineRepository` gets `findLines(ids, language)`: the same columns as `listHeardLines`, by id and without the list of what was heard.

### D3. The service

`BuildLineService` gets the new repository.

| Function | What |
|---|---|
| `findOpenLines(language)` | Reads the row and its lines by id. Leaves out a line that is gone, has another text (`normalizeSpeechText`) or does not fit (`canBuild`). The line of now is the first one that is left at the place or after it. None: null. It writes nothing |
| `findWaitingRound()` | For Today: `{ line, lineCount }` or null. It uses `findOpenLines`, so both always count in the same way |
| `getRound({ language, without })` | The open round, or a new one. When `without` has all lines of the open round, it is finished first (FR-012) |
| `goTo({ round, line, isShown })` | `line: null` is "Finish" |

- **`isShown` counts only when the line of now is the one at the saved place.** When that line left the round, the next one starts new.
- **The clip** of an open round is `findClip`, which can be null. `BuildLine.clip` becomes `Clip | null`.
- **A new round**: `take(5, [...shuffle(others), ...shuffle(lines of the last round)])`, and `without` stays out in each case. "Others" are found by the saved text, so it also works when a line is gone. `take` needs a clip in the speed of now, as today.
- **No line for a new round** (nothing was heard, or the others were deleted before "5 more lines"): `start()` is not called, and `id` is null. The finished row stays, with the lines of the last round (FR-020).
- `more` counts as now: lines that this round does not have.
- `getRound` has no `await`, so two devices cannot start two rounds.

### D4. Between page and server

| | New |
|---|---|
| `BuildRound` | `id?: string \| null`, `place?: number`, `isShown?: boolean` |
| `listen/goTo` | `{ round, line: id or null, isShown: boolean }`, no answer. The same name as `build/goTo` |
| `HomeDashboardSnapshot` | `waitingListenRound?: WaitingRound \| null` |

All of them are optional in the type, so the page has to think of an old server.

**An open page from before with the new server**: it sends `language: 'chosen'` too, so the server cannot see a difference. It shows the round from line 1 and never calls `listen/goTo`. Its voice already works with a line without a clip: it asks for one at the tap.

### D5. The page

- `use-build-round.ts`: `index` starts at the place. `step` starts at `line` when the line was shown, else at `listen`. `save()` goes out in `showLine`, `goOn` and "Finish", and only with the id of a round. It never waits and catches each error.
- `use-build-voice.ts`: one new option, `first` (0 without it), for the line it starts with. "Build from meaning" gives no lines and no `first`, so nothing changes there.
- A shown line starts its voice once after the page opens, as `use-exercise-round.ts` does, but only when its clip is there (FR-006).
- `listen-screen.tsx`: the key of the round is its id, or the ids of its lines with an old server.
- `ExercisesSheet`: `waitingRound={snapshot.waitingListenRound ?? null}` for "Listen and build". `Exercise` can already draw it.
- **Sentences that are not right any more**: "It saves nothing" in the service and in `window-sona.ts`, "Only this page knows the round" in `listen-screen.tsx`, "Nothing of it is saved" in `use-build-round.ts`.

### D6. The way back

Two proofs, because a test in the repo has only the code of now:

1. A test in the repo: after migration 023, the statements of the version before work on `exposure_log`, `content_blocks` and `exercise_rounds`. All old tables have the same definition as before.
2. Once by hand: `git archive edf573f` into the scratchpad folder, build it, and open invented data after 023 with it: Today, a lesson, a card, both exercises. Also `clearAnnotationCache`. No worktree.

The deploy itself also tries the version of now on a copy of the new data.

## Project Structure

```text
packages/data/src/sqlite/
  migrations/023_content_library_v12.sql   NEW
  listen-round-repository.ts               NEW
  build-line-repository.ts                 lines by id
packages/domain/src/
  content/build-line.ts, content/home-dashboard.ts, contracts/window-sona.ts
packages/services/src/
  content/build-line-service.ts, content/daily-review-service.ts, create-services.ts
apps/server/src/routes/listen.ts           the small request
apps/renderer/
  lib/use-build-round.ts, lib/use-build-voice.ts, lib/web-api.ts
  components/listen/listen-screen.tsx, line-round.tsx
  components/review/today-sheets.tsx
tests/integration/
  listen-waits.test.ts                     NEW  the server
  listen-come-back.test.tsx                NEW  the page
  build-line-round.test.ts, today-waiting-round.test.ts, today-page.test.tsx,
  today-old-versions.test.tsx, listen-round.test.tsx   more cases, and the old rule goes away
DESIGN.md, README.md                       same time as the code
```

## Risks

| Risk | What we do |
|---|---|
| Line 3 is on the page and the voice says line 1 | Both get the place from one value, with a test that looks at the clip in the player |
| Today makes a clip or starts a round | A read of its own, and a test that compares all rows and counts the requests |
| The answer is in the page of a line that was not shown | The test of 023 for the hidden answer also runs at a saved place |
| "Build from meaning" changes by accident | Its tests stay as they are and must pass (SC-005) |
| The way back does not work | D6 |
| Today gets higher on the phone | Measured in the built page before the commit. If it does not fit, the owner gets the number |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
