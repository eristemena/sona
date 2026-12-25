# Proof of Phase 11

## Part 1: Safe actions

| Requirement | State | How it was proved |
|---|---|---|
| FR-001 errors in Review | proved | 9 tests. Edge: a rating without a server and a card rated in another tab. The card form, a known word and undo that fail: by test only |
| FR-002 login ends with new text | proved | 12 tests. Edge: Edit lesson (60 sentences, the message stays in view), Add a lesson and Edit card, each with Save. Another request: by test only |
| FR-003 a day counts from the first rating | proved | Tests, and Edge: two rated cards, no finished review, Home shows today. Both cards deleted: the day stays |
| FR-004 13 days | proved | On a restored backup: the 10 days of finished reviews and 3 older ones |
| FR-005 setting removed | proved | Edge, and the server refuses the old field |
| FR-006 keys | proved | 9 tests. Edge: a click on Review in the menu, then only space, 1, 3 and 4 |
| FR-024 way back | proved | The version before opened the new data and rated a card, and that day was added |

### On the Mac (2026-12-25)

- SC-004: on the code before, all 18 tests about the two problems fail, and the 3 without new text pass.
- 398 tests in 109 files, type check and build are good. Container test: 94 good, 0 wrong.
- `npm audit --omit=dev`: 0 problems. The tools that pack the desktop app have warnings. They were not changed.
- SC-005, all rows of the restored backup before and after the start of the new version: the same, plus one step in
  `schema_migrations` and 13 rows in `study_days`. Logins are not study data: they end with another password.
- The time zone of a study day: a test with the clock of Jakarta around midnight.
- No key, server name or real sentence in the changed files.

### On the real server (2026-12-25, 19:35)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of
  the data, with 14 lessons.
- All rows, the backup from just before against the live data after: the same, plus one step in `schema_migrations` and
  the 13 rows in `study_days`.
- At the public address in Edge: Home, Library with 14 lessons, one lesson, its edit page (nothing changed), Settings
  without the old field, and Review. Space opened an answer. No error on a page or in the log. Memory: 52 MB.
- No card was rated, so a rating, the keys 1 to 4 and the error messages were not tried on the real server.

### Seen, not changed

- After Undo, a known word comes back in the review, but not as the next card. The guide wants it next (part 3).
- The number next to Review in the menu changes only when a page is opened.

### Not tested

- Open: a rating with a real card, by the owner on the live site.
- The desktop app was built, not opened. A phone, and other browsers than Edge.
- A screen reader. The errors have `role="alert"`.

## Part 2: The new look

### On the Mac (2026-12-25)

- 448 tests in 111 files, type check and build are good. Container test: 94 good, 0 wrong.
- New tests: `look.test.ts` (contrast of all colour pairs, no old colour, no "local") and `app-pages.test.tsx` (a stopped server on each page, tab titles, the menu, "Log out").
- `npm audit --omit=dev`: 0 problems. The tools that build and pack Sona have warnings, as before.
- By hand in Edge on a restored backup: all pages at 375, 768, 1280 and 1440 px in the light or the dark theme, the main
  ones in both. Also 320, 640, 641, 1199 and 1200 px. Nothing is wider than the page. All buttons are at least 44 px.
- Audio, the yellow word, the word note, a word without a key, no audio, a rating, and all pages without a server.
- The rows of the backup before and after: nothing was lost. Only two test ratings and the reading were added.
- No key, server name or real sentence in the changed files.

### On the real server (2026-12-25, 20:19)

- The owner saw a picture of each page and said yes in the chat. A backup was made first. The new version and the version
  before both opened a copy of the data, with 14 lessons.
- The backup from just before against the live data after the deploy: the same number of rows in all tables. After the
  look at the pages, one row more in `exposure_log`, because a lesson was opened.
- At the public address in Edge: Today, Library, Settings, Review with an answer, a lesson, its edit page and Add a
  lesson, some in the light and some in the dark theme. Nothing was saved or rated. The three fonts come from Sona.
  No error on a page or in the log. Memory: 53 MB.
- Cloudflare adds its own script for statistics to the pages. The rules of Sona block it, so it does not run.

### Not tested

- On the real server: the login page by eye (it answers, with its font and logo), a phone size, and a rating.
- The desktop app was built, not opened. A real phone, and other browsers than Edge. A screen reader.
- New AI answers and new audio, because these cost money.
