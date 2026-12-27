# Implementation Plan: Songs

**Branch**: none (`main`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One new column, one new request, one new rule for cutting, and one changed search. The names of files and values here are the plan. They can change a little when the code is written.

1. **The data and the cutting**: the mark, the lines of a song, the move.
2. **The breakdowns**: the search looks at all equal lines of the lesson, on the server and on the page.
3. **The pages**: the way, the filter, the menu, and the word "line".

No new package and no new service.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, one migration that adds one column
**Testing**: Vitest with jsdom, a pretend server and a pretend Claude; the container test; a browser at 8 widths; the Android emulator; the owner's own phone and Mac
**Target**: Chrome on Android 16 and on the Mac. All other browsers of today work too
**Constraints**: the repo is public, so all test texts are invented; the code, the commit and the deploy each need the owner's own yes
**Scale/Scope**: one owner, about 20 lessons and 400 lines

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. The mark is on the owner's server. Nothing new goes out.
- **II. Learner-owned content**: pass. The owner pastes the text, and can edit it. The source stays saved.
- **III. Bounded review load**: pass. No card, no date and no study day changes. A test compares them.
- **IV. Reading and listening**: pass. A song is read and played as each lesson.
- **V. Simplicity**: pass. No package, no table, no new kind of lesson.
- **Data survives**: pass. The migration adds a column and changes no old value. The version before opens the data.
- **Tests and a manual path**: tests come before the code, for each story. Import, read and review are done by hand once more at the end.

Check again when the code is written.

## Research and decisions

### D1. The mark

`packages/data/src/sqlite/migrations/018_content_library_v7.sql`:

```sql
ALTER TABLE content_library_items ADD COLUMN is_song INTEGER NOT NULL DEFAULT 0 CHECK (is_song IN (0, 1));
```

- **The name of the file must have `content_library` in it.** `run-migrations.ts` runs only files with a known name. A file `018_songs.sql` would never run, and nothing would say so.
- `isSong` comes into `ContentLibraryItem`, so it is in the answer of the list, of saving and of editing. **It must be in all three**: the page puts the answer of "Save changes" in the place of the lesson, and without the mark the song would leave "Songs".
- A lesson from a subtitle file, from a web page or from Claude is saved with 0.
- **Not chosen**: a fourth kind `song`. The kind has a rule in two tables, so both would be built again, and "Take out of Songs" would not know what the lesson was.
- **Not chosen**: a table of its own for songs. It would need no change in the tests, but each reading of a lesson would need it too.

**The places that add a lesson without the names of the columns**: 13 files in `tests/`, `tests/container/make-data.mjs` and `scripts/try-line-english.ts`. SQLite refuses them after the migration ("has 11 columns but 10 values were supplied"). They get the names of the
columns. The version before uses the names already, so it can add lessons to the new data.

### D2. The cutting

New file `packages/domain/src/content/song-lines.ts` with `splitSongLines(text)`:

- It cuts at every sign for the end of a line: `\r\n`, `\n`, `\r`, and the two of Unicode.
- Spaces, also the ones of a web page, become one space. A line without a sign that can be seen goes away.
- `sentence-splitter.ts` **does not change by one letter**. So nothing changes for a normal text (FR-004).
- The page counts with the same function that the server cuts with (FR-003).

`ArticleContentService.createFromPaste` gets `isSong` and then uses this function. All else stays: the check of each line, the words, the source "Article paste", the text for the search and for the same text. That last text puts all lines behind each other
with one space, so the same song is found also when it was cut in another way.

**The title**: `deriveArticleTitle` cuts the text itself today. The first line is given to it for a song, and only the part that makes it short is shared.

### D3. Two requests

| Request | Change |
|---|---|
| `content/createArticleFromPaste` | `isSong` is new and optional |
| `content/setSong` | New, with `{ contentItemId, isSong }`. It answers with nothing |

- **`setSong` says what it should be, not "the other one".** So a second tap, or a tap on both devices, does no harm.
- One SQL statement, only for a lesson that is not generated. When it finds no row, it is an error with a reason.
- **After `--back`**: the old server refuses a field and a request that it does not know (`additionalProperties: false`, and `removeAdditional` is off). So a song is never saved as an article that is cut wrong. A test has this rule already for other fields.

### D4. Addresses

| | |
|---|---|
| `/library?show=songs` | The filter. The old version shows "All" |
| `/library/add/song` | The way |

They are in `apps/renderer/lib/address.ts` **and** in `apps/server/src/pages.ts`, or a reload gives the code 404.

### D5. The search for a breakdown

`listLines` in `line-breakdown-repository.ts` is the only place that finds breakdowns. Today it joins them by the line. Now it takes the newest of the lesson with this Korean and this meaning:

```sql
WITH newest AS (
  SELECT saved.*, ROW_NUMBER() OVER (
    PARTITION BY saved.korean, saved.meaning ORDER BY saved.created_at DESC, saved.rowid DESC) AS place
  FROM line_breakdowns AS saved
  JOIN content_blocks AS owner ON owner.id = saved.block_id
  WHERE owner.content_item_id = @contentItemId AND saved.language = @language AND saved.form = @form
)
... LEFT JOIN newest ON newest.place = 1 AND newest.korean = blocks.korean AND newest.meaning = texts.<text>
```

- It compares with what the breakdown was made from, not with what its line says now. So an edit of the first chorus does not take it away from the second.
- `rowid` decides for two in the same millisecond. The newest entry has the highest one.
- `save` stays as it is: one row at the line that was tapped. Nothing is copied.
- "Clear", deleting a line and deleting a lesson need no change.

### D6. One request for equal lines

In `line-breakdown-service.ts`, the name of a running request is now the language, the **lesson**, the Korean and the **meaning**, in the place of the language, the line and the Korean. `find` gives the id of the lesson too.

```text
the request gives only the answer of Claude, and saves it at the line that asked
each line that waited, also the first one:
    ─▶ look again at this line
    ─▶ gone, or other Korean? ──▶ changed
    ─▶ same meaning, and nothing saved for it? ──▶ save it here
    ─▶ the answer of Claude
```

- The third step happens only when the first line was changed while Claude wrote. Without it, the answer was paid and lost.
- The look and the new entry still come directly after each other, without a wait. So two taps can never both ask.
- With another meaning than before, for example after "Clear", it is another request. Today a tap would wait for an answer to the old meaning.

### D7. The breakdowns on the open page

`use-line-breakdown.ts` keeps them by the line. Now it keeps them by the Korean **and** the meaning: the same rule as the server. The meaning of each line is there already (`textOf` of `useLineMeaning`).

- So a new breakdown, also from "Make it again", shows at all equal lines (FR-023).
- What is open, what waits and what failed stays by the line. The breakdown does not open by itself at the next chorus.
- "Writing..." never shows at a chorus that is known.

### D8. The Library

- `LibraryFilter` gets `song`. The rule of a filter stands in one function: a song for `song`, else the kind and no song.
- **The state of a move** is in `use-content-library.ts`: the lesson, the direction, the filter where it happened, and a failure. Another filter, another move or another page forgets it.
- **The line with "Undo"** is a lesson that the list still keeps at its place, and draws as this line. So sorting, searching and the empty list need no rule of their own. The number in the title does not count it.
- The menu gets its choices as a list. Its height for opening upward is calculated from the number of choices, 142 px for three.
- **The focus**: the three dots keep it while the row stays. When the row goes, "Undo" gets it, and after "Undo" the three dots again.
- **A screen reader**: one hidden line of the page, `role="status"`, which is always there. "Moved" itself is hidden from it.

### D9. The filters at each width

Only classes in `content-library-toolbar.tsx`, as the table of the guide says. New steps at 351, 768 and 1300 px, beside the ones of today at 641 and 1200 px. The area of a button on a phone is made with inner space, so there is no gap between two buttons.

### D10. The word "line"

A small function gives "sentence" or "line", with its plural, for a lesson. It stands beside `getSentenceCountLabel` in `content-library-filters.ts`. Edit lesson and the question at Delete have the lesson already. **Today gets `isSong` in
`LessonToContinue`**, from the same query as today.

The question about lost cards comes from the server, in `updateContent`, which reads the lesson anyway.

## Project Structure

### Documentation

```text
specs/028-songs/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
packages/domain/src/
  content/song-lines.ts                NEW  the cutting
  content/content-library-item.ts, home-dashboard.ts, article-source.ts   the mark, the filter, the title
  contracts/content-library.ts, window-sona.ts   the two requests
packages/data/src/sqlite/
  migrations/018_content_library_v7.sql   NEW  one column
  content-library-repository.ts        the list, saving, editing, the move, Today
  line-breakdown-repository.ts         the search
packages/services/src/content/
  article-content-service.ts, content-actions.ts   a song, the move
  generated-content-service.ts, subtitle-block-mapper.ts   no song
  line-breakdown-service.ts            one request for equal lines
apps/server/src/
  routes/content.ts, pages.ts          the requests, the addresses
apps/renderer/
  lib/address.ts, content-library-filters.ts, use-content-library.ts, web-api.ts
  lib/use-line-breakdown.ts            shared between equal lines
  components/library/                  the way, the filters, the row, the menu, the line with "Undo", Delete
  components/reading/content-edit-view.tsx   the word "line"
  components/review/lesson-place.tsx, home-dashboard-screen.tsx   the same
scripts/try-line-english.ts            the names of the columns
tests/integration/
  song-lines.test.ts                   NEW  the cutting, the title, the same text
  songs-data.test.ts                   NEW  the mark, the move, the data before and after
  songs-library.test.tsx               NEW  the filter, the row, the menu, the move
  songs-add.test.tsx                   NEW  the page "Paste a song"
  songs-words.test.tsx                 NEW  the word "line"
  breakdown-making, breakdown-note, web-api, server-pages, page-addresses, add-lesson-page   more cases
DESIGN.md, README.md                   same time as the code
specs/026-break-down-a-line/spec.md    one line: equal lines are changed here
```

**Structure decision**: only the cutting gets a file of its own. All else is a small change where the thing already is.

## Risks

| Risk | What we do |
|---|---|
| The cutting of a normal text changes by accident | Its file is not touched, and its tests stay as they are |
| The song leaves "Songs" after an edit | The mark is in all three answers, with a test for each |
| The shared search shows a wrong breakdown | Only with the same Korean **and** the same meaning, and only in the same lesson. Tests for each of them alone |
| A fix of Phase 17 touches the same breakdown files | `git status` and the newest report of that session just before the code. The owner decides who goes first |
| The filters are too wide with another font size on the phone | Seen on the Android emulator. The owner sees it on the real phone |
| The version before cannot open the data | It is run on a copy with songs in it, before the deploy (SC-006) |
| The Mac is too busy | The emulator and all tests never run at the same time |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
