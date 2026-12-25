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

## Part 3: Today and Review

### On the Mac (2026-12-25)

- 490 tests in 112 files, type check and build are good. Container test: 94 good, 0 wrong. `npm audit --omit=dev`: 0
  problems.
- When the Mac is very busy, a few tests can run out of their 5 seconds. Alone they need about 1 second.
- New tests: `today-data`, `today-page`, `review-round` and `text-squares`. Gone, because their page is gone:
  `home-dashboard-summary`, `home-dashboard-resume-reading` and `known-word-onboarding-first-launch`. Other tests
  changed only in texts, places and data.
- SC-001: on Today, space and one number rate the first card. A full round and "5 more words" work with keys only.
- By hand in Edge on a restored backup: Today, Review and the end of a round at 375, 642, 768, 900, 1200, 1280 and
  1440 px, a window of 550 px height, and 720 x 450 for a page zoom of 200%. Light and dark. Nothing is wider than the
  page. Also rounds of 1, 3, 5, 12 and "50", nothing due, no lessons, no known words, and a stopped server on Today,
  on an answer and at the end.
- A copy from the squares gives the normal sentence, also over two or three rows. The sound of a sentence plays.
- Rows before and after a round of 3 with one known word: 3 ratings, 1 study day, 1 session, 1 known word and 1
  setting more. All other tables are the same.
- The server of the version before starts on the data of the new version and gives its old daily goal.
- Found by hand and corrected: the calendar at 768 px, the menu and the header of Review at 641 px, the header with a
  round of more than 10 cards, and a failed "more words", which had its message below the screen.
- No key, server name or real sentence in the changed files.

### On the real server (2026-12-25, 21:11)

- The owner saw pictures of Today, Review and the end of a round, and said yes in the chat. A backup was made first. The
  new version and the version before both opened a copy of the data, with 14 lessons.
- The number of rows in all tables is the same before the deploy, after it, and after the look at the pages.
- Before the deploy, the live site already had 8 new ratings of today. So a rating with a real card works there, with
  the pages of part 2.
- At the public address in Edge, computer size: Today in the dark theme, Review with an answer in the light one, "Stop
  for now", Library and Settings. No error on a page or in the log. Memory: 50 MB.

### Not tested

- On the real server: a rating, a full round and a known word with the new pages. The sound was not pressed.
- A real phone, and other browsers than Edge. A screen reader. The desktop app was built, not opened.

## Part 4: Reading and Edit

### On the Mac (2026-12-25)

- 533 tests in 116 files, type check and build are good. Container test: 94 good, 0 wrong. `npm audit --omit=dev`: 0
  problems.
- New tests: `finished-lesson`, `keep-playing`, `reading-page`, `reading-word-highlight` (in the place of
  `reading-playback-highlight`, its code is gone) and `edit-lesson-page`. Also one in `web-api` that counts the cards
  of changed and deleted sentences.
- Old tests changed in names, places and data. Four also follow a new rule: audio is asked at Play and not when the
  lesson opens, nothing is yellow before the voice plays, the word note closes with its cross or Esc and not with a
  click outside, and the place in the last sentence is not kept, because the lesson is finished.
- Found by a test and corrected: a clip ahead that failed was asked again and again.
- By hand in Edge on a restored backup, at 375, 390, 686 (a page zoom of 200%), 741, 768, 1280 and 1372 px, light and
  dark. Nothing is wider than the page.
- Keep playing with a slow voice: nothing is yellow while it waits, "Loading..." after half a second, the long text
  after 5 seconds. 8 fast clicks on Next made 3 requests. At the limit it stops with the reason, and saved audio plays.
- Finished: a lesson played to its end opens at sentence 1. After a look, Today does not offer it. After sentence 2 it
  does. All lessons finished: "Read again".
- The place in a deleted sentence goes to the next one. A reload while it plays keeps the sentence.
- Only keys: one Tab stop for the text, arrows, Enter, Esc, and the bar. A copy over two sentences gives normal text.
- Without squares there are 14 px between two words, and the red circle has 6 px free on both sides.
- The update on the backup: only the new step is added, and 1 of 11 lessons is finished. The version before opens the
  data of the new one and saves a place, and the new one reads that. Tested in both directions.
- Corrected by hand: Cmd+C without marked text changed the clipboard. And the question before cards are lost counted
  only the cards of deleted sentences, not those of changed ones.
- No key, server name or real sentence in the changed files.

### On the real server (2026-12-25, 22:20)

- The owner saw pictures of a lesson with and without squares, a word note, the end of a lesson, Edit lesson and the
  phone, and said yes in the chat. A backup was made first. The new version and the version before both opened a copy of
  the data, with 14 lessons.
- The number of rows in all tables is the same before the deploy, after it, and after the look at the pages. Only the
  step of the update is new. 2 of 12 lessons with a place are finished now.
- At the public address in Edge, computer size, dark theme: Today, a lesson, its edit page and Settings. The lesson
  opened at its saved sentence with nothing yellow, and asked for no audio. No error in the log. Memory: 50 MB.

### Not tested

- On the real server: Play, a click on a word, a save on Edit lesson, and a lesson from a web page with its address.
- Keep playing with new paid audio.
- A real phone, and other browsers than Edge. A screen reader. The desktop app was built, not opened.
- A mouse selection that starts at the right edge of an empty square marks nothing. Elsewhere it works.

## Part 5: Library, Add a lesson, Settings

### On the Mac (2026-12-26)

- 583 tests, type check and build are good. Container test: 94 good, 0 wrong. `npm audit --omit=dev`: 0 problems.
- New tests: `library-places`, `library-page`, `add-lesson-page` and `settings-page`.
- Old tests changed in names, places and data: `article-paste-flow`, `app-pages`, `import-review-boundary`,
  `library-import-dialog-submit`, `login-ended-unsaved-text`, `today-page` and `content-library-client-side-querying`.
  Three also follow a new rule: one click opens the lesson, so there is no side panel (`content-library-browse`,
  `content-library-provenance-labels`), and Add a lesson is a page with a way back, so Esc does not close it
  (`library-import-dialog-a11y`).
- By hand in Edge on a restored backup, at 320, 360, 375, 390, 641, 720, 768, 1200, 1280 and 1440 px, light and dark.
  Nothing is wider than the page. All text has a contrast of 4.5 : 1 or more.
- The place of all 14 lessons in the list is the same as in the open lesson.
- Add a lesson: pasted text, the same text again, a subtitle file, a wrong file, three wrong addresses, AI without a
  key. After a refusal the text stays. Leaving with new text asks first.
- Delete: works, and is refused for a lesson with cards. Edit from the list goes back to the list.
- Settings: changes are there after a reload. With a stopped server, the row or the group says so.
- Corrected by hand: on a phone the three dots of the last row opened behind the menu, a lesson above 80 sentences had a
  wrong bar, and the name of two equal lessons was cut to one letter. At 1200 px the names of the tabs broke while
  searching. After a delete the keyboard lost its place.
- No new database step. The version before opens the same data, and then the new one again. The number of rows stays the
  same, only the login of the test is new.
- No key, server name or real sentence in the changed files.

### On the real server (2026-12-26, 06:00)

- The owner saw pictures of the Library, Add a lesson, Settings and the phone, and said yes in the chat. A backup was
  made first. The new version and the version before both opened a copy of the data, with 14 lessons.
- The number of rows in all tables is the same before the deploy, after it, and after the look at the pages.
- At the public address in Edge, computer size, dark theme: Today, the Library, a lesson and the way back, Add a lesson
  and Settings. The place of all 14 lessons in the list is the same as in the open lesson, 3 are finished. No error in
  the log. Memory: 45 MB.

### Not tested

- On the real server: a new lesson, Edit and Delete from the Library, and a change in Settings.
- Making practice sentences with a real key, and a real web page as a lesson.
- A real phone, and other browsers than Edge. A screen reader. The desktop app was built, not opened.
