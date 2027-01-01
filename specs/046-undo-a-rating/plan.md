# Implementation Plan: Undo a Rating

**Branch**: none (`main`) | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

The server keeps what the last rating of each card changed, and one new request takes it back. The page keeps one "last action" in the place of two, and the line gets a second place for a phone. One migration. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4, ts-fsrs
**New dependencies**: none
**Storage**: SQLite, migration 024
**Testing**: Vitest with jsdom and the real server on invented data; Edge at 5 sizes
**Constraints**: the repo is public, so all test data is invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing goes out. The old numbers never come from the page.
- **II. Learner-owned content**: pass. A wrong rating is now something that the learner can correct. No text changes.
- **III. Bounded review load**: pass, with FR-008. New: none. Cap: 50 new cards, also after Undo. Deferred: the card that started last waits again. Missed days: no change.
- **IV. Reading and listening**: not touched.
- **V. Simplicity**: pass. No package, one small table, one request.
- **Data survives**: pass. The version before opens the data, with a test of its real code.

## Research and decisions

### D1. Where the old numbers stand

`024_daily_vocabulary_review_v2.sql`:

| `last_ratings` | |
|---|---|
| `review_card_id` | Key. Goes away with the card |
| `review_event_id` | The rating. Its id is what the page sends |
| `study_session_id` | The end of the round that was saved with it, or empty |
| `fsrs_state`, `due_at`, `stability`, `difficulty`, `elapsed_days`, `scheduled_days`, `reps`, `lapses`, `last_review_at` | From before the rating |
| `is_undone` | 1 after Undo, for FR-009 |

- One row for each card, so the table never has more rows than there are cards. The next rating of the card writes over it.
- **Not chosen: new columns in `review_events`.** Undo deletes that row, so nothing would be left to answer the same request twice (FR-009).
- **Not chosen: to count the numbers again from all ratings.** Cards can have ratings from before an old learning-step fault ([018](../018-learning-step/spec.md)), so the result would be another one.

### D2. The study day

`study_days` gets the column `ratings`, empty for all old days. The trigger `study_day_of_rating` is made again: a new day starts with 1, and each other rating adds 1. An empty count stays empty, so an old day is never deleted.

- It is a trigger, so the ratings of the version before count too.
- There is no trigger for a deleted rating: it would also run when a card is deleted.
- The day comes from the same words of SQL as in the trigger, with the time of the rating.
- **Not chosen: a mark "this rating made the day".** With two devices, the rating that made the day can be taken back while another one of that day stays.

### D3. Saving a rating

`submitRating` gives all to one function of the repository, which runs in one step: card, rating, end of the round, last rating. The answer gets `ratingId`.

### D4. Undo

New request `review/undoRating` with `{ reviewCardId, ratingId }`. Answer: `{ reviewCardId, dueAt }`. In one step, in this order:

1. No such card: refused. The card is known: refused.
2. The row in `last_ratings` has another rating, or there is none: "reviewed again".
3. It is taken back already: when the card still has the old numbers, the answer is yes. Else "reviewed again".
4. The newest rating of the card is not this one: "reviewed again". This is a rating of the version before, which does not write `last_ratings`.
5. The nine numbers and `updated_at` are written. The rating is deleted, the day counts down, the end of the round is deleted, `is_undone = 1`.
6. When the card has `reps = 0` and more than 50 active cards have `reps = 0`: of the others, the one with the newest `due_at` waits again. A card that starts gets `due_at = now`, so it is the one that started last. Its `due_at` goes back to its `created_at`, as for each waiting card.

All refusals are one error, `UndoRefusedError`, with status 409. So the page can tell them from the 404 of a server without this request.

### D5. The round on the page

In `use-review-session.ts`, `submissionMessage` and `undoKnownWord` become one value:

| `lastAction` | |
|---|---|
| `text` | "빵 comes back in 3 days." |
| `card` | The card as it was in the list, with its old due date |
| `undo` | The request, or nothing when the server gave no id |

- `run` no longer clears the line. A good rating, a known word, a new round and a good Undo do it. So it stays during Edit card (FR-012).
- One function `undo` for both kinds: the id leaves `ratedIds`, the card goes to the front of the list once, no answer is open, and the cards are loaded again. `changeCards` throws away an answer that is on its way, as now.
- `isBusy.current` also holds for `startNextRound` (FR-014).
- The button uses `working="Undo"`: it keeps its colour, and a click does nothing. `disabled` is only for Edit card.
- The card after Undo is always another one than on the screen before, so the key of `useSecondTap` changes. A test holds this.

### D6. The place of the line

- `useIsPhone` decides which of the two places has it. So it is there once, and the order of the buttons is the order on the page.
- The line is its own small part, `components/review/last-action-line.tsx`, used in a round and at the end.
- Up to 640 px: text left, "Undo" right with `-mr-2`, so its last letter is at the edge. From 641 px: 6 px gap and the 8 px inside the button are the 14 px.
- In the line, "Try again." has no free room above it, so two rows are as high as two rows of a text.

### D7. Old versions

| Page | Server | |
|---|---|---|
| Before | New | The answer has one more field. The page does not read it |
| New | Before | The answer has no `ratingId`, so there is no "Undo". An "Undo" from before `--back` gets a 404: "Undo did not work." |
| Before | Before, with data after 024 | Its `INSERT` and `SELECT` name all columns, so the new table and column do not matter |

## The files

| File | |
|---|---|
| `packages/data/src/sqlite/migrations/024_daily_vocabulary_review_v2.sql` | New |
| `packages/data/src/sqlite/last-rating-repository.ts` | New: save a rating and take it back |
| `packages/data/src/sqlite/content-library-repository.ts` | `applyReviewUpdate` and `recordStudySession` move there |
| `packages/services/src/content/daily-review-service.ts` | `submitRating`, `undoRating` |
| `packages/domain/src/content/review-card.ts`, `contracts/` | The new input and answer |
| `apps/server/src/routes/review.ts`, `errors.ts` | The request and its error |
| `apps/renderer/lib/web-api.ts`, `use-review-session.ts` | D5 |
| `apps/renderer/components/review/` | `last-action-line.tsx`, `review-screen.tsx`, `review-end.tsx` |
| `DESIGN.md` | Review, the table of errors, the end of the round, the focus |

## How the risks are tested

| Risk | Test |
|---|---|
| A number of the card is not the same after Undo | A picture of all rows before and after, for 4 ratings x 5 starts: New, Learning at both steps, Review, Relearning. Then a new rating, next to a twin card without the wrong one |
| The study day | The first rating of a day; the second; a card deleted in between; two devices; Undo after midnight; an old day without a count |
| The end of a round | Only its own row goes away, also with a second round of another device. `getLastRoundStart` is as before |
| 51 new cards | 50 and 3 waiting: rate, load, Undo. Also when the started card was rated or marked as known since then, and when a word was added |
| Half of it is saved | A trigger that fails in the middle, for saving and for Undo |
| The version before cannot use the data | Its real code of `aa47ffb`, from `git archive` in the scratchpad folder, on invented data. No worktree |
| The round on the page | The real server and a pretend one: each row of the spec, slow answers, two taps, and a list that comes late |
| The sizes | The built page in Edge next to the drawing |
