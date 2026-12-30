# Implementation Plan: Paragraphs

**Branch**: none (`main`) | **Date**: 2026-12-30 | **Spec**: [spec.md](./spec.md)

## Summary

One new column, one small file with the rules of a space, and changes on three screens. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, one migration that adds one column
**Testing**: Vitest with jsdom, a pretend Claude and a pretend voice; the container test; Edge at 5 widths
**Constraints**: the repo is public, so all test texts are invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing new goes out.
- **II. Learner-owned content**: pass. The owner can add and remove each space.
- **III. Bounded review load**: pass. No card and no date changes. A test compares them.
- **IV. Reading and listening**: pass. The voice does not know the space.
- **V. Simplicity**: pass. No package, no table.
- **Data survives**: pass. One column is added. The version before opens the data, with a test.

Checked again on 2026-12-30, with the code: all five still pass.

## Research and decisions

### D1. The mark

`packages/data/src/sqlite/migrations/022_content_library_v11.sql`:

```sql
ALTER TABLE content_blocks ADD COLUMN starts_paragraph INTEGER NOT NULL DEFAULT 0 CHECK (starts_paragraph IN (0, 1));
```

- **The name of the file must have `content_library` in it**, or `run-migrations.ts` never runs it, and nothing says so. A test looks in `schema_migrations`.
- All places that add a line name their columns already (checked: the repository, tests, container test and scripts). So the version before can add lines too.
- `ContentBlock` and `ReadingBlock` get `startsParagraph?: true`. It is there only when it is true, as `cardWords` is. So lessons from Claude and subtitles need no change.
- The two functions that read a row do not know which line is the first. `getContentBlocks` and `getReadingSession` leave the mark of the first row out.
- **Not chosen**: an empty line as a row of its own. It would get a number, a voice and a place in each exercise.

### D2. Finding the empty lines

New file `packages/domain/src/content/paragraphs.ts`. **`sentence-splitter.ts` does not change by one letter.** The cut and the marks are two separate steps:

1. The text is cut as today.
2. The raw text is read once more, line by line. `\r\n` is one line break. At each empty line, Sona notes how many signs that are not blanks came before it.
3. A line starts a paragraph when just as many signs came before it.

This is for a normal text and a web page. It works there because the cut changes only blanks: all other signs stay, in the same order. When a paragraph starts inside a line that was not cut there, no line has this number, and there is no mark (FR-004).

- **Song**: no counting. `splitSongLines` also removes hidden signs inside a line (U+200B, U+2060, U+FEFF) and drops lines that have only Hangul fillers (U+115F, U+1160, U+3164, U+FFA0). Counted signs would then be wrong for all later verses. A song is cut only at the end of a line, so one loop gives each line and its mark together: a line that is dropped is an empty line. `splitSongLines` takes its lines from this loop, and they are the same as today.
- **Web page**: `extractArticleSource` gives a second text for step 2, made from the same HTML, where line breaks of the file are blanks and only `</p>`, `</div>` and `<br>` make line breaks. The first text, for the cut, stays as it is. The scraper passes both on.
- `createDraft` and `add-lesson-page.tsx` use the same function, so the count is always right (FR-007).
- The text for "You have this text already" is made from the lines only. It needs no change (FR-008).

### D3. The rules of the table, once

In the same file, one function: when a line goes away, its mark goes to the next line that stays, and the first line has none. The page uses it for each press on a bin. The server uses it for a page from before the update, and for a new line that stayed empty. So both can never have two different rules.

### D4. Saving

| Field of `content/updateContent` | Change |
|---|---|
| `paragraphStarts` | New, optional: the ids of the lines that start a paragraph now |
| `startsParagraph` in an "add" | New, optional |
| `expected.paragraphStarts` | New, optional: what the page saw at the start |

- **It is not a kind of `edit`.** An edit deletes the cards of its line. The question about cards looks only at deletes and edits, so it does not come (FR-018).
- **It says how it should be**, not "one more" or "one less". So a second save does no harm.
- Without `paragraphStarts`, the page is an old one: the server keeps the spaces by D3 (FR-020), and does not compare them.
- The new page always sends both, also for a lesson without spaces. If not, two tabs would not see each other (FR-021).
- **After `--back`**, the old server refuses fields that it does not know. So a new page that is still open cannot save until it is loaded again. Its text stays on the page. It was the same with Songs.

### D5. Reading

In `lesson-text.tsx`, an empty `div` with a fixed height stands before a line with the mark. So it is outside the block of the line, a tap does nothing, and the measuring of the current line does not change. A margin would melt together with the 4 px that lines have on a phone.

The line gets `data-starts-paragraph`. `copy-sentences.ts` puts an empty line before it when another line is copied before it. It now also writes the text itself for a lesson without squares, when such a line is in the marked part.

### D6. Edit lesson

- Each line on the page has two values: `startsParagraph`, and how it would be without any tap on a space. Deleting and adding a line changes both in the same way. "Added" and "removed" are the difference of the two. So "added and taken away again" is no change, and a deleted paragraph does not count (FR-016).
- **The first press (FR-019)**: `onFocus` of a line moves the buttons while the finger is still down. A press on a button in the list gets `preventDefault` on `mousedown`, so the focus does not move before the click. The keyboard of the phone stays open for the same reason (FR-014). With the Tab key all works as today.
- One handler on the list does it for all its buttons: the bins, the X and the two "Add" buttons.
- "Add a space" that is not possible has `aria-disabled`, not `disabled`: a disabled button loses the focus (FR-012).
- One hidden line, `role="status"`, says "Space added after line 4." and "Space removed."

## Project Structure

```text
packages/domain/src/
  content/paragraphs.ts                NEW  the empty lines and the rules of a space
  content/song-lines.ts                share the rule for an empty line
  content/article-source.ts            the second text of a web page
  content/content-block.ts, reading-session.ts, contracts/content-library.ts
packages/data/src/sqlite/
  migrations/022_content_library_v11.sql   NEW  one column
  content-library-repository.ts        read, save, edit
packages/services/src/
  content/article-content-service.ts, providers/article-scraper.ts
apps/server/src/routes/content.ts      the new fields
apps/renderer/
  lib/copy-sentences.ts
  components/reading/lesson-text.tsx, lesson-sentence.tsx, content-edit-view.tsx
  components/library/add-lesson-page.tsx
tests/integration/
  paragraphs.test.ts                   NEW  the empty lines, the rules
  paragraphs-data.test.ts              NEW  saving, old pages, two tabs, the way back
  paragraphs-reading.test.tsx          NEW  the space, copying
  paragraphs-edit.test.tsx             NEW  the edit page
  songs-add, add-lesson-page, web-api  more cases
DESIGN.md                              same time as the code
```

## Risks

| Risk | What we do |
|---|---|
| The cut changes by accident | Its file is not touched, and its tests stay as they are |
| Saving a space deletes cards | A field of its own, and a test with cards |
| A web page gives too many spaces | Only its own tags count. The X takes one away |
| The first press works in a test but not on a phone | jsdom does not move anything. It is tried in a real browser with a mouse and with touch. The owner tries it on the phone |
| The React of Next has fewer functions than the one of the tests | The built page is looked at in a real browser |
| The version before cannot open the data | A test with the statements of the old version, and a run of its real code on invented data (SC-005) |
| The Mac is too busy for the deploy | Look at the load first |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
