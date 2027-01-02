# Implementation Plan: Word Search

**Branch**: none (`main`) | **Date**: 2027-01-02 | **Spec**: [spec.md](./spec.md)

## Summary

One new request gives all lines to the browser. A pure rule in `packages/domain` finds the words. The Library shows the results, the word note shows the number, and a lesson can open at a line. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Tailwind 4, Fastify, SQLite
**New dependencies**: none
**Storage**: no migration. The server only reads. `history.state` of the tab gets two new fields
**Testing**: Vitest with jsdom and the real server on invented data; a hidden browser at 1440, 768, 390 and 320 px
**Constraints**: the repo is public, so all test data is invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing goes out. The word stays in the browser.
- **II. Learner-owned content**: pass. Each line stands under the name of its lesson.
- **III. Bounded review load**: not touched. A search makes no card.
- **IV. Reading and listening**: pass. One word leads to real sentences, and back into the lesson.
- **V. Simplicity**: pass. No package, no search index, no table. The rule is the big part, and it is one pure module.
- **Desktop first**: pass. Built and tested at 1440 px first.

## Research and decisions

### D1. The rule

| File in `packages/domain/src/content` | |
|---|---|
| `verb-forms.ts` | `isFormOf(basicForm, word)` and `guessVerbs(word)`. The irregular verbs, the endings and the helper verbs |
| `word-search.ts` | The particles, `readSearch`, `searchLines`, `countOthers` and `canBecome` |

- It starts from the trial of the spec, which was counted. It is written again with tests first, and not copied.
- `readSearch(text, lines, saved)` gives the names for the title and a test for each word (FR-002 to FR-009).
- A match gives the start and the end in the line as it is saved. So the mark is right in both Unicode forms.
- A word is a row of letters or numbers. `K-pop` is one word, as in `word-place.ts`. Not with `Intl.Segmenter`: each browser has its own one.
- `canBecome(text, words)` takes the last syllable apart and compares letter by letter. Then it tries the typed word with a few endings, so 춥 can become 추워요 (FR-022).
- **Speed**: the different words are collected once for each set of lines. A search tests each different word once, and then takes their lines.
- **Not chosen: make `other-ending.ts` wider.** That rule decides if a card is lost, so it must never be wrong. This one may give a line too many.
- **Not chosen: an index in SQLite.** The word would be in a request.

### D2. The request

`content/listLines`, with the language as the only input.

```
{ lines: [{ lesson, number, korean, text }], words: [{ word, basicForm, kind, lesson?, number? }] }
```

- `number` is counted as in the lesson, and not taken from `sentence_ordinal`.
- `text` comes from `LINE_TEXTS`, only when it is for this Korean.
- `words` come from `annotations`, `annotations_indonesian` and `card_word_types`, checked with `checkWordType`. The server finds the line with the sentence hash, so the hash does not go out. "unclear" is left out.
- The route has a schema for the answer too, so no other field can go out.
- A new small file `word-search-repository.ts`. The big repository does not grow.

### D3. The lines in the browser

`lib/lesson-lines.ts` holds one set of lines for the whole page, with `load`, `forget`, `addWord` and `addText`.

| Who calls it | |
|---|---|
| The Library, at the first letter or with a saved word | `load` when nothing is there, or when this Library was opened after the last load |
| A lesson, after its text is on the page and the browser has time | `load` when nothing is there. A failure says nothing |
| Save, delete and a finished lesson from cards, another language | `forget` |
| The word note, when a basic form comes; a new line translation | `addWord`, `addText` |

- An answer that started before `forget` is thrown away.
- **Not chosen: with the list of lessons.** The list would wait for all lines each time.

### D4. The search in the Library

`lib/use-word-search.ts` takes the text of the field and gives: the names (at once), the lines, the title and the state.

| State | When |
|---|---|
| `as before` | The text ends with half a syllable, or it can still become a word |
| `results` | 0.5 s after the last key, or Enter |
| `loading` | The lines are on their way. Empty rows after 200 ms |
| `failed` | The lines did not come |
| `nothing` | 1 s after the last key, or Enter |

- Enter reads the value of the field itself. On a Mac one Enter can come twice while a syllable is open, so a second one changes nothing.
- The names use the old way (letters anywhere, source too) and the rule.
- The count in the title of the page no longer speaks by itself. One hidden status line says lessons and lines together (FR-036).
- New part `components/library/line-results.tsx`, with the title, the groups, the rows and the states. The mark is one span with a 2 px line inside the same text, so a word is never cut for a screen reader. That is checked in the accessibility tree.

### D5. The notes in the history

`sonaList` gets `open` (the lessons with all lines shown) and `opened` (the row that was clicked).

- A note without them is good too. The version before reads only the fields that it knows.
- The place of the list is set when the rows **and** the lines are there. Else a long page would stop too high.
- `openLibraryWith(word)` in `address.ts` makes a new step, with the word in its note from the start. The address is `/library`.

### D6. Opening at a line

- `readPage` gives `{ name: 'lesson', key, line }`. `lessonAddress(id, line)` makes the address.
- `setLine(line | null)` changes the address of this step, without a new step and without loading the lesson again. It is used for FR-030 and when the look is over.
- **The player** starts at that line with time 0 and `isLook: true`. While it is true, nothing is saved.
- The look ends with Play, a click on a line (also the same one), or a key that goes to another line. The place is then saved **at once**, also when the sound does not come. So the sentence "Your place is still line 28." is never wrong.
- The number of the saved place and "finished" come from the list of the Library, which a lesson has already. The sentence shows when the list is there.
- Two steps of the same lesson can follow each other when the owner jumps in the history. So the lesson opens again for each visit.

**Two places in the code of now would break**, found while reading:

| | | Fix |
|---|---|---|
| 1 | `leaveFor` compares the page before Edit with `/lessons/123`. With `?line=24` it does not fit, and Back could open Edit again | It compares the page, not the text of the address |
| 2 | The server keeps the address for after the login only when it knows all of it. `?line=24` is not known, so the lesson would be lost | `pages.ts` learns `?line=` with 1 to 5 digits, only for a lesson |

### D7. The word note

- The number is counted in the same step that shows the answer, in `use-word-lookup.ts`, and then it stays.
- The button calls `setLine` and then `openLibraryWith`.
- It also shows when Claude cannot explain the word, because the count needs no Claude. The drawing has no picture of this. It stands at the same place, under the buttons.

### D8. The phone

- The bottom menu goes away with CSS, while the search field has the focus. The sheet then scrolls so that the field is at the top.
- A scroll by hand, or the search key, takes the focus away from the field. The scroll that Sona makes itself does not.
- The field gets `enterkeyhint="search"`.

### D9. Old versions

| Page | Server | |
|---|---|---|
| Old | New | As before. The new request is not used |
| New | Old, after `--back` | The request fails, so the state is `failed`. Names work. `/lessons/123?line=24` gives the page, and after a login Today opens |
| Old, after `--back` | History of the new one | It does not know `?line=` and opens the saved place |

## The files

| File | |
|---|---|
| `packages/domain/src/content/verb-forms.ts`, `word-search.ts` | New, D1 |
| `packages/domain/src/contracts/content-library.ts`, `window-sona.ts` | The new request |
| `packages/data/src/sqlite/word-search-repository.ts`, `packages/services/src/create-services.ts` | New, D2 |
| `apps/server/src/routes/content.ts`, `pages.ts` | D2, D6 |
| `apps/renderer/lib/lesson-lines.ts`, `use-word-search.ts` | New, D3, D4 |
| `lib/web-api.ts`, `content-library-filters.ts`, `use-content-library.ts`, `use-list-note.ts`, `address.ts` | D2 to D6 |
| `components/library/line-results.tsx` | New, D4 |
| `components/library/content-library-screen.tsx`, `content-library-toolbar.tsx`, `lesson-list.tsx`, `lesson-row.tsx` | D4, D8, the mark in a name |
| `components/ui/button.tsx` | The kind "Shows more lines" |
| `lib/use-lesson-player.ts`, `components/reading/reading-view.tsx` | D6 |
| `lib/use-word-lookup.ts`, `use-line-meaning.ts`, `components/reading/word-note.tsx` | D3, D7 |
| `DESIGN.md` | Library, Reading, buttons, the red pen, errors, widths, accessibility, words |

## How the risks are tested

| Risk | Test |
|---|---|
| A look changes the saved place | The real server: open at a line, then close, hide, refresh, change the speed, click a word, Edit and back. The row in the database is the same. Then Play, the same line and another line: it changes once |
| The rule gets worse | 130 common words with the limits of FR-010, and the count of FR-011 as a script that prints only numbers. It stays outside the repo |
| The note and the Library say different numbers | One test clicks each word of an invented lesson, and compares the number with the page that the button opens |
| Typing Korean | The steps of the drawing, with composition events, one Enter and two. The real keyboard is the test of the owner |
| "Nothing found" too early | Slow lines, no lines, a word that can still come |
| The place of the list after Back | Long results, opened groups, slow lines, a refresh |
| Old lines | Edit a word away, delete a lesson, change the language, while an older answer is still on its way |
| The word goes out | All requests, addresses and the log of a run are searched for it |
| Library and lesson get slower | Both versions next to each other, 5 times each, on the same data (SC-005) |
| The version before | Its real page on the same history and data, then the new one again |

In older tests, only the words "Search" in the field and the count that speaks can change.
