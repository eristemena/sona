# Implementation Plan: Edit as Text

**Branch**: none (`main`) | **Date**: 2027-01-01 | **Spec**: [spec.md](./spec.md)

## Summary

One new file with the rules of a text and the comparing, one new input for saving, one rule for the cards on the server, and one new field on the page. No migration. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, no migration
**Testing**: Vitest with jsdom, a pretend Claude and a pretend voice; the container test; Edge at 5 widths
**Constraints**: the repo is public, so all test texts are invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing new goes out. The browser keeps only the word "text" or "list".
- **II. Learner-owned content**: pass. A card keeps a true source: its sentence is always the text of its line.
- **III. Bounded review load**: pass. No card is made, and no date changes. A test compares them.
- **IV. Reading and listening**: pass. Lines that were not touched keep their voice.
- **V. Simplicity**: pass. No package, no table. The two ways of saving end in one function.
- **Data survives**: pass. The version before opens the data, with a test.

## Research and decisions

### D1. The rows and the comparing

New file `packages/domain/src/content/edited-lines.ts`. It has no database and no page in it:

| Function | Does |
|---|---|
| `readRows(text)` | The lines of the field with their spaces. It is `splitSongParagraphs`, so the rules for blanks, hidden signs and line breaks are there once |
| `writeText(lines)` | The text of the field from the lines |
| `matchLines(old, rows)` | For each row: its old line, and `same`, `moved` or `changed`; or nothing for a new one |
| `countChanges(old, rows, compared)` | The numbers for the text, also the spaces, with `moveMarks` |

**The three steps**, tried outside the repo with invented lines (Node 26 on the Mac):

1. The equal start and the equal end are taken off first. In the middle, the longest common order is found with a list of the places of each text (Hunt-Szymanski). So 1,000 equal lines are no problem either.
2. Equal lines that are left, in their order.
3. Pairs of letters with an index, only between two lines that stay.

| Lines | One letter changed | Each line changed | All replaced |
|---|---|---|---|
| 400 | 0.2 ms | 6 ms | 6 ms |
| 1,000 | 0.4 ms | 21 ms | 25 ms |
| 3,000 | 1.3 ms | 158 ms | 172 ms |

- Step 3 is left out at a place with more than 2,000,000 pairs of an old line and a row (about 1,400 lines, all changed). Those lines are then new and deleted. The cards do not need step 3, so none is lost by it.
- **Not chosen**: single letters in the place of pairs. 요, 가 and 를 stand in nearly all lines, so lines without anything in common would belong together.
- **Not chosen**: a package for comparing texts. They compare letters or rows, but have no "moved" and no "changed".

### D2. Saving

`content/updateContent` gets one new field:

| Field | |
|---|---|
| `lines` | New, optional: all rows as `{ korean, startsParagraph? }` |
| `blockOps` | Stays as it is. The new page sends an empty list |
| `expected` | Stays as it is. With `lines` it must be there |

- The answer about lost cards gets `lostWords`, beside its message and its number. An old page shows only the message, so the message has the words too.
- With `lines`, the server runs `matchLines` with its own lines. With `blockOps`, it builds the same kind of list from the steps: there the page says which line is which. **From there on, both have one way.** `lines` together with steps is refused.
- A row can have as many letters as a line in `expected` (500,000). A step of today can have only 10,000.
- **After `--back`**, the old server refuses a field that it does not know. A new page that is still open cannot save until it is loaded again. Its text stays on the page. It was the same with Songs and Paragraphs.

### D3. The order inside the one step

The number of a line is unique in its lesson, and the database refuses to delete a line that has a card.

1. The new place. The trigger of migration 013 finds the next line by its number, but the numbers change in step 2 and 3. So the same rule runs here in code, with the old order, and the trigger has nothing to do. With no old line left, the place is empty, and Reading opens at line 1. It does this already for very old data.
2. All old numbers go up by 100,000, as today.
3. Changed lines get their new text, as today. New lines are added. All rows get their new numbers and spaces.
4. The cards move, or are deleted.
5. The red words of a lesson from the cards are copied.
6. Deleted lines go away.
7. The search text and the text for "You have this text already".

A changed line that is the place gets `playback_state = 'idle'` and time 0. `updated_at` stays, because a trigger looks at it to set "finished".

### D4. The cards

New file `packages/data/src/sqlite/card-move.ts`, called by `updateContent`. It runs before the question, only to look, and again in the step that saves.

- Only cards whose line changed or goes away.
- The words of a row come from `localJsSegmenter`, as everywhere. Only the server needs them, so another browser cannot see other words.
- Which row: the most pairs of letters in common with the old sentence, as a part of both together. An equal line has 100%. In a tie the first.
- What is written: `sentence_context`, `source_block_id`, `sentence_context_hash`, and `sentence_translation = NULL` here and in `card_indonesian`. For an equal line only `source_block_id`. `updated_at` stays.
- `hashSentenceContext` moves from the services to `packages/data`, because the repository needs it. The services import it from there.
- **Not chosen**: to make the card new and copy its dates. The ratings hang on its id.

### D5. The translation on a card

`cardTexts.find` reads the text of the line with it: `line_english` and `line_indonesian`, only when `korean` there is the sentence of the card. `readSides` takes it when the card has none. Nothing is written, so "Clear" in Settings takes it away again until "Meaning" is opened.

`fill` gets the sentence that was asked, and leaves the translation out when the card has another one now (FR-021).

### D6. The page

`content-edit-view.tsx` is 660 lines long now. It is cut into parts:

| File in `components/reading/` | |
|---|---|
| `content-edit-view.tsx` | The frame: title, level, switch, changes, saving, questions |
| `edit-list.tsx` | The list of today. Only moved, then with FR-004 and FR-005 |
| `edit-text-field.tsx` | The field and the copy behind it |
| `lib/edit-changes.ts` | All texts about the changes |

- **One state**: in Text it is the text, in List the rows, each with a key for React. A switch turns one into the other. The comparing always gets rows.
- "Edited" and "New" in the list come from the comparing too.
- **The field** is a normal `<textarea>` with its value from React, as in "Add a lesson". So unfinished Korean letters work as there. The copy behind it is `aria-hidden` and has one memo block for each row.
- The comparing runs together with the letter. It needs 2 to 8 ms for 1,000 lines, so `useDeferredValue` was not needed. *Changed while building*
- The bar at the bottom stands under the part that scrolls, not on it (`sticky`), so nothing can be behind it. *Changed while building*
- When Sona itself writes into the field, or the page gets lower, the page scrolls to the cursor. A browser does that only after a letter. *Found while measuring*
- **Cut**: one `document.execCommand('insertText')` from the first to the last cut row, so Ctrl+Z takes one step. "Undo" does the same with the old text. When the browser has no such command, the value is set, and only "Undo" works.
- A pasted text with U+2028 or U+2029 goes in with normal line breaks, in the same way.
- **A press on a button** does not take the focus, as now in the list. So the keyboard of the phone stays open.
- The choice of the view is in `localStorage`, beside the theme. Without it: Text.

### D7. The open keyboard

`interactiveWidget: 'resizes-content'` in `app/layout.tsx`. The low bar is only CSS: a new variant for up to 640 px wide and less than 500 px high. So it can be tried in each browser without a phone.

This changes all pages with a text field on Android: the login page (a page of the server, looked at too), Edit card, the search, "Add a lesson" and Settings.

## Project Structure

```text
packages/domain/src/
  content/edited-lines.ts              NEW  rows, comparing, counting
  contracts/content-library.ts         `lines`
packages/data/src/
  sentence-hash.ts                     NEW  moved from the services
  sqlite/card-move.ts                  NEW  which card goes where
  sqlite/content-library-repository.ts one way for `lines` and `blockOps`
  sqlite/card-text-repository.ts       the translation of the line; the sentence that was asked
packages/services/src/content/         card-text-service.ts, annotation-cache-service.ts
apps/server/src/routes/content.ts      the new field
apps/renderer/
  app/layout.tsx, app/globals.css      the open keyboard, the low window
  lib/edit-changes.ts, lib/edit-view-choice.ts   NEW
  components/reading/content-edit-view.tsx, edit-list.tsx, edit-text-field.tsx
tests/integration/
  edited-lines.test.ts                 NEW  rows, comparing, counting
  edit-text-data.test.ts               NEW  saving, places, rounds, two tabs, old pages
  edit-text-cards.test.ts              NEW  each row of the table, both languages, red words
  edit-text-page.test.tsx              NEW  the field, the switch, the cut, the question
DESIGN.md                              same time as the code
```

## Risks

| Risk | What we do |
|---|---|
| A card gets a wrong sentence or loses its dates | The table of the spec, line by line, with all columns compared before and after |
| Page and server count differently | One function, and a test that saves each case and compares |
| The numbers do not stand at their rows | The copy has the same letters, width and `word-break`. Measured in a real browser at each width, with long lines |
| Typing Korean breaks | jsdom cannot type it. Tried in Edge with the keyboard of the Mac, then by the owner on the phone |
| The keyboard setting harms another page | Each page with a field is looked at in a low window |
| The list changes by accident | First it only moves into its own file, and its tests stay as they are. Then the new rules |
| The version before cannot open the data | Its real code on invented data (SC-006) |

## Tests of today that change

They say what the spec now changes: the question about lost cards (`web-api`, `songs-data`, `review-failed-actions`), cards that go away with a corrected line (`edit-lesson-page`, `card-lesson-marks`), and the texts about the changes in the list (`paragraphs-edit`). The report names each one, and also any other that must change.

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
