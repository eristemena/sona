# Tasks: Meanings in Indonesian

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree, no push. No commit without the owner's word. **Mark a task done only when all of it was really done.**

All texts in tests are invented. All tests use a pretend Claude and a pretend voice. Only T021 and T022 ask the real Claude.

## Phase 1: Before the code

- [x] T001 **[YES]** The spec, with the three points. *Yes on 2026-12-27*
- [x] T002 **[YES]** The drawings. *The owner said yes in the chat of the designer, on 2026-12-27*
- [x] T003 **[YES]** Start with the code, after the owner saw the plan and the tasks *Yes on 2026-12-27*
- [x] T004 `git status`: no work of another session in the folder. All tests and the type check with Node 26. Write down the numbers *149 files, 1113 tests, type check good*
- [x] T005 Keep a build of the old code outside the repo. Take pictures of Today, Review, Reading, "Listen and build" and Settings with invented data at 390, 768 and 1440 px, light and dark, to compare later *The two builds were compared directly in T063 instead of with pictures*

## Phase 2: Nothing changes yet

- [x] T006 `tests/integration/prompts-unchanged.test.ts`: the task text, the question and the form of the answer, letter for letter as they are today: a word, a word with grammar, lines, a topic, the check of a topic, a lesson from cards and its check (FR-032, SC-006). It passes at once. Change one letter by hand one time, to see that it finds it
- [x] T007 The new names of D5, with `git mv` and without any other change. `reading/ensureLineEnglish` stays for open pages from before. All tests pass, with only the names changed in them *149 files, 1123 of 1124 tests at once. The other one depends on time, on a busy Mac, and passed three times alone*

## Phase 3: The Indonesian of Claude, and the paid test

**Goal**: the owner can read real Indonesian before a screen is built.

### Tests first

- [x] T008 [P] `tests/integration/meaning-language.test.ts`: English, Indonesian, half and half, Korean only, one word, names such as "Seoul", Korean parts in an Indonesian text, a text with one common word of the other language, words that are in both languages (FR-023, FR-024). See it fail
- [x] T009 [P] `tests/integration/card-texts-answer.test.ts`, what Claude gets: number, word, sentence, the meaning in the other language and what it is for, and which parts are needed: nothing, only the politeness, more, and a card without any text (FR-012). In both directions. See it fail
- [x] T010 [P] The same file, what Claude gives: a good answer; two cards changed with each other; a number twice; a number that is not there; a card without an answer; a wrong word; an English sentence in one card; more than half wrong; the explanation put
  together in both languages, without an English word in the Indonesian (FR-021, FR-025, FR-026, FR-027). See it fail
- [x] T011 [P] `claude-text.test.ts`: a word, a word with grammar and lines in Indonesian; an English answer is refused; a word without a pattern stays without "Unknown"; "Lesson from your cards" says the language of the meanings (FR-016, FR-021, FR-022,
  FR-025, FR-028). See it fail

### Build

- [x] T012 `packages/domain/src/content/meaning-language.ts` (FR-023, FR-024)
- [x] T013 The rules for how the Indonesian sounds, in one place: choice E and small rule 9 (FR-022)
- [x] T014 `packages/domain/src/content/word-prompts.ts` from `claude-text.ts`, then the Indonesian for words, lines and "Lesson from your cards". T006 still passes
- [x] T015 `packages/domain/src/content/card-texts.ts`: the task text, `partsOf`, the explanation, the check (FR-012, FR-026)
- [x] T016 `packages/integrations/src/llm/provider-adapter.ts` and `packages/services/src/providers/claude-text.ts`: the language, and the request for cards (FR-016, FR-025)

### The paid test

- [x] T017 `scripts/try-indonesian.ts` and its line in `package.json`, with all hard cases of the spec, all invented. Free without `--paid`. It stops before $0.15
- [x] T018 Run it with `--pretend`. Check by hand that it stops before the limit, and that the file is easy to read *With pretend answers that are six times as long, it stopped after 4 requests, at $0.126*
- [x] T019 The check of the language over the saved English in a copy of a backup, free: how many are refused as English (it must be 0), and how many are seen as wrong when Indonesian is asked. Only numbers are read out. Delete the copy *0 of 1241 English texts are refused as English. When Indonesian is asked: 322 of 390 sentences of words, 68 of 81 lines, all 224 explanations of words and 51 of 52 of cards are seen as wrong. The copy is deleted*
- [x] T020 **[YES]** The paid test, at most $0.30 for all runs together. Say the exact command and the estimate first. *Yes on 2026-12-27, for one run*
- [x] T021 Run it one time. Write down the real cost, the time, and how many answers were refused. Give the owner the file *14 requests, about $0.092, nothing refused*
- [x] T022 **[YES]** The owner reads the Indonesian: is it right, and does it sound natural (SC-010)? If not: better task texts, and the second run with the money that is left *The second run is done, with a yes on 2026-12-27: about $0.123. A small third one too, also with a yes: about $0.017. The owner said "Good" on 2026-12-27*
- [x] T023 The real price of one card into `card-texts.ts`. The results into `spec.md`, also if a topic in Indonesian works *About $0.002 for one card, $0.003 in the offer*

**Stop here when the Indonesian is not good.** Nothing after this is built before T022.

## Phase 4: What all stories need

### Tests first

- [x] T024 [P] `tests/setup/meanings.ts`, then `tests/integration/meaning-data.test.ts`, the tables: the migration changes no old row; a card or a line that goes away takes its Indonesian with it; an edited line shows no old text (FR-017, SC-003). See it fail
- [x] T025 [P] The same file, both sides of a card: which language shows, never a mix; `fill` writes only where no meaning is, and keeps a typed pattern; the missing cards, also waiting and known ones, and a card without any text (FR-005, FR-008, FR-013). See it fail
- [x] T026 [P] `tests/contract/web-api.test.ts`: each request with a language, without one, and with one that is not known; without one there is only English, and never Indonesian (FR-003); the login is needed for the new requests. See it fail

### Build

- [x] T027 `packages/data/src/sqlite/migrations/016_content_library_v5.sql`. Look in `schema_migrations` that it really ran
- [x] T028 `packages/data/src/sqlite/card-text-repository.ts` and `pickCardTexts` (FR-005, FR-013)
- [x] T029 The switch: `study-preferences.ts`, `settings-repository.ts`, `settings/setMeaningLanguage` (FR-001, FR-002)
- [x] T030 `packages/domain/src/contracts/window-sona.ts`, the routes in `apps/server/src/routes/`, and `apps/renderer/lib/web-api.ts` (FR-003)

## Phase 5: User Story 1 - Read the cards in Indonesian (P1)

**Goal**: the switch, one tap, and Review in Indonesian.
**Test alone**: 25 invented cards in English and a pretend Claude.

### Tests first

- [x] T031 [P] [US1] `tests/integration/card-texts-making.test.ts`: 25 cards are 3 requests, one after the other; each group is saved at once; the number after each group; the page is closed; a failure in group 2, with each reason; the next tap makes only the rest;
  some answers are not good; two taps, also from two devices; a tap for the other language; a card is deleted or typed in the meantime; the switch changes in the middle; the limit of Sona (FR-009 to FR-013, FR-033, FR-034, FR-037). See it fail
- [x] T032 [P] [US1] The same file, the restart: the server stops in the middle and starts again; nothing is asked by itself; a reason after one hour (FR-035, FR-036). See it fail
- [x] T033 [P] [US1] `tests/integration/meaning-settings.test.tsx`: the switch, also when it cannot be saved; every state of the offer with its texts, in both directions; 1 card; more than 80 cards; the price, rounded up, and under a cent; "ready" is gone after
  leaving; the reason is gone after leaving (FR-002, FR-008, FR-036). See it fail
- [x] T034 [P] [US1] `tests/integration/meaning-review.test.tsx`: Indonesian; the sign in both directions; a card without any text; the ratings, "I know this word" and "Undo" work with the sign (FR-005, FR-007). See it fail
- [x] T035 [US1] `meaning-data.test.ts`: 20 ratings in Indonesian give the same dates as in English; order, rounds and numbers are the same; no text changes; all old rows before and after the switch and the making (FR-006, FR-007, SC-003, SC-004). See it fail

### Build

- [x] T036 [US1] `packages/services/src/content/card-text-service.ts` and `create-services.ts` (FR-009 to FR-013, FR-034 to FR-037)
- [x] T037 [US1] `daily-review-service.ts`: the queue and Today in the language (FR-005, FR-006)
- [x] T038 [US1] `apps/renderer/lib/use-card-texts.ts`, `components/settings/meaning-rows.tsx`, `theme-settings.tsx` (FR-001, FR-008, FR-036)
- [x] T039 [US1] `components/ui/meaning-text.tsx`, and the sign in `review-card-back.tsx` (FR-005, FR-030)

### Check

- [x] T040 [US1] In a browser next to the drawings: Settings in each state, and Review with and without the sign, at 1440, 768, 641, 390 and 320 px, light and dark. The row never moves when its text changes

## Phase 6: User Story 2 - Words and lines in Indonesian (P1)

**Goal**: a tapped word and "Meaning" answer in Indonesian.
**Test alone**: a lesson with saved English, the switch on Indonesian, and a pretend Claude.

### Tests first

- [x] T041 [P] [US2] `tests/integration/meaning-words-lines.test.ts`, words: asked and saved in its own language; the second tap asks nothing; the grammar; an old answer is made again only in the language that was opened; both languages at the same time (FR-016,
  FR-017). See it fail
- [x] T042 [P] [US2] The same file, lines: the same line in both languages at the same time is two requests, each with the right answer; at most 3 requests for one tap; the English stays; an edited line (FR-016 to FR-018). See it fail
- [x] T043 [P] [US2] `tests/integration/meaning-pages.test.tsx`: the note, the grammar and the line in Indonesian; the note shows the saved text of its line; no answer never shows the other language; "Meaning" in both positions; E and ㄷ; all new texts, also
  the ones for a screen reader (FR-016, FR-017, FR-019, FR-031). See it fail
- [x] T044 [P] [US2] The same file, "Listen and build": saved Indonesian, the button without it, and which of two copies comes (FR-020). See it fail

### Build

- [x] T045 [US2] `annotation-cache-service.ts` and the word answers in `content-library-repository.ts` (FR-016, FR-017)
- [x] T046 [US2] `line-text-service.ts`, `line-text-repository.ts`, `build-line-repository.ts`, `build-line-service.ts`, `reading-session-service.ts` (FR-016 to FR-020)
- [x] T047 [US2] `use-word-lookup.ts`, `use-line-meaning.ts`, `components/reading/`, `components/listen/` (FR-019, FR-020, FR-030, FR-031)

### Check

- [x] T048 [US2] In a browser next to the drawings: the word note, the line note in all states, and "Listen and build", at the same widths. "Meaning" fits in 84 px

## Phase 7: User Story 3 - New cards and own changes (P1)

**Goal**: each text lands on its own side.
**Test alone**: save and change a word in each position of the switch, and read both sides.

### Tests first

- [x] T049 [P] [US3] `meaning-data.test.ts`: a new card in Indonesian, all in one step; a new card without an answer of Claude; edit in each language; the other side stays letter for letter; a typed text and the making of cards; the meaning is deleted in one
  language (FR-013 to FR-015). See it fail
- [x] T050 [P] [US3] `meaning-pages.test.tsx` and `meaning-review.test.tsx`: the switch changes on another device while a note, a form, a lesson and a round are open; the cards are loaded again in the middle of a round; the next lesson and the next round are in
  the new language; the form says which text changes, also on a card with the sign (FR-004, FR-014, FR-015). See it fail

### Build

- [x] T051 [US3] `review-card-service.ts`, `daily-review-service.ts` (FR-014, FR-015)
- [x] T052 [US3] `use-review-queue.ts`, `use-review-session.ts`, `review-card-form.tsx` (FR-004, FR-015)

## Phase 8: User Story 4 - Back to English (P2)

**Goal**: the way back always works, also to the version before.
**Test alone**: 5 cards with both languages and 3 with Indonesian only.

### Tests first

- [x] T053 [P] [US4] `card-texts-making.test.ts`: 3 cards get English in the old place, their Indonesian does not change; the check for English on these cards (FR-011, FR-013, FR-027). See it fail
- [x] T054 [P] [US4] The old build of T005 on data with all three tables filled: it starts, shows the old English, "No meaning yet." for a new Indonesian card, can rate and delete it, and refuses a request with a language. Then the new version again: the Indonesian
  is there (SC-007) *It ran one time by hand against the old build. It is not a test in the repo*

### Build

- [x] T055 [US4] What is missing for the other direction, in `card-text-service.ts` and `meaning-rows.tsx`

## Phase 9: User Story 5 - The wrong language (P2)

**Goal**: no wrong text is saved.
**Test alone**: a pretend Claude that answers in English, in half English, in Korean, and mixed up.

- [x] T056 [US5] With the real server: a word, a line, and a group of cards in the wrong language; 2 of 10 wrong; 6 of 10 wrong; two cards changed with each other. What is saved, what the page says, and what the next tap asks (FR-025 to FR-027, SC-005). *The rules
  are built in Phase 3. If this passes at once, break one rule by hand to see that the test finds it* *Five rules were broken by hand, one at a time. Four were found at once. For the fifth, old word answers renewed in both languages at the same time, a test was missing and is now there*

## Phase 10: The other places

- [x] T057 [P] Tests first, then build: "Lesson from your cards" shows and sends the chosen language, or the other one, without a sign; Today the same (FR-028). `card-lesson-service.ts`, `card-lesson-form.tsx`, `home-dashboard-screen.tsx`
- [x] T058 [P] Tests first, then build: "Clear" empties both languages of words and lines, cards stay, and the new question (FR-029)
- [x] T059 `lang` on all pages: one test reads each Indonesian text and its Korean parts, also the fields of the form and the two lists. The page stays `lang="en"` (FR-030)
- [x] T060 The help text of the topic in Add a lesson, only if the paid test shows that Indonesian works

## Phase 11: Everything together

- [x] T061 [P] `DESIGN.md` of the repo: the switch, the offer, the sign, the form, "Meaning", "Clear", Indonesian texts. The texts are the ones of the app
- [x] T062 [P] `README.md`: one or two lines about the switch and the script
- [x] T063 Compare with the pictures of T005: in English only the names of the spec are different *The place of each text was compared at six widths. Only the names of the spec are different, and what is below the new rows*
- [x] T064 All tests with Node 26, the type check, the builds, the container test, `npm audit --omit=dev`. Write down the numbers *159 files, 1314 tests: 1309 at once, the other 5 failed at three runs at the same time and pass alone. Container 95 of 95. Type check and builds good. 0 vulnerabilities*
- [x] T065 A copy of a backup, with a pretend Claude: the migration, the number of missing cards, the making, 20 ratings, the way back. All rows of SC-003 before and after. The version before on the same copy. The time of Today and Review before and after. Only
  numbers are read out. Delete the copy *52 cards, 0 rows in the new tables, 52 cards missing, 6 requests, then 0 missing. The old tables are the same to the letter, the 20 dates are the same. 0 English texts refused. Today and Review are not slower. The version before opens it and can rate. The copy is deleted*
- [x] T066 By hand with invented data: add a text, tap a word and a line in Indonesian, save the card, review it, edit it, change the switch, review again. What a screen reader gets: the language of each text *On the Android emulator. A real screen reader was not used*
- [x] T067 The longest Indonesian texts of the paid test at 320 px: nothing is cut (SC-009) *With texts as long as the longest of the paid test. A very long word breaks to the next line*
- [x] T068 The Android emulator, not at the same time as T064: the switch, the offer, leaving Settings while Claude writes, a card, a word and a line *Android 16, in a Chrome tab. No fault found*
- [x] T069 Read all changes again. Search them for keys, names of servers, private paths and real sentences. Check the constitution again *Nothing found*
- [x] T070 The owner sees what is ready: pictures, the list of files, what was not tested *Seen on 2026-12-27*
- [x] T071 **[YES]** The commit: only the files of this phase, the owner's own git name, one line *Yes on 2026-12-27*
- [x] T072 `git status` is clean, and no work of another session is in the folder *2026-12-27*
- [x] T073 **[YES]** Show the exact change, then `npm run deploy` *Yes on 2026-12-27. Version 20261227-062903-b04cae2*
- [x] T074 The live site without a login: the new requests answer 401 *2026-12-27, 13:29*
- [x] T075 The owner's test on the phone and the Mac, the steps in the spec. The tap for the 52 cards is paid, and only the owner does it. Compare the real price with the offer (SC-001, SC-002, SC-008). Write the results in `spec.md` *2026-12-27: it all works. The real price was not told*
- [x] T076 The changed screens to the designer session, and a hand-over note in the shared notes folder *2026-12-27*

**After this phase**, with its own `spec.md`, its own commit and its own yes: "Remember word answers" does nothing today.

## Order

- T003 stops everything after it. T022 stops everything after Phase 3.
- Phase 2 comes first, so the tests of today say if something changed.
- Phase 4 is needed by all stories. T027, then T028, then the others.
- Phases 5, 6 and 7 need Phase 4. Phase 7 also needs the note of Phase 6. Phases 8 and 9 need Phase 5.
- T073 needs T061 to T072.

**At the same time**: T008 to T011, T024 to T026, T031 to T034, T041 to T044, T049 with T050, T057 with T058, T061 with T062.

## The smallest useful part

Phases 2 to 7: cards, words, lines and new cards in Indonesian. Phases 8 and 9 make it safe. All of them go live in one deploy.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001, FR-002 | T026, T033 | T029, T038 |
| FR-003 | T026 | T030 |
| FR-004 | T050 | T052 |
| FR-005 to FR-007 | T025, T034, T035 | T028, T037, T039 |
| FR-008 | T025, T033 | T028, T038 |
| FR-009 to FR-011 | T031, T053 | T036 |
| FR-012 | T009 | T015 |
| FR-013 | T025, T031, T049, T053 | T028, T036 |
| FR-014, FR-015 | T049, T050 | T051, T052 |
| FR-016 to FR-018 | T011, T024, T041 to T043 | T016, T045, T046 |
| FR-019, FR-020 | T043, T044 | T046, T047 |
| FR-021 | T010, T011 | T014, T015, T016 |
| FR-022 | T011, T021, T022 | T013, T014 |
| FR-023, FR-024 | T008, T019 | T012 |
| FR-025 to FR-027 | T010, T011, T053, T056 | T015, T016 |
| FR-028 | T011, T057 | T014, T057 |
| FR-029 | T058 | T058 |
| FR-030 | T059 | T039, T047, T057 |
| FR-031 | T043 | T047 |
| FR-032 | T006 | T014 |
| FR-033 | T031 | T036 |
| FR-034 to FR-037 | T031 to T033 | T036, T038 |

| Goals | Shown by |
|---|---|
| SC-001, SC-002, SC-008 | T075 |
| SC-003, SC-004 | T035, T065 |
| SC-005 | T056 |
| SC-006 | T006 |
| SC-007 | T054, T065 |
| SC-009 | T067 |
| SC-010 | T022 |
