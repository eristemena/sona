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
