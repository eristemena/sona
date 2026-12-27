# Tasks: Break Down a Line

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that another session passes on does not count.

No branch, no worktree. No commit without the owner's word. After each commit: search it for secrets and study data, then push it with a plain `git push origin main` (the owner's rule since 2026-12-27). **Mark a task done only when all of it was really done.**

All texts in tests are invented. All tests use a pretend Claude and a pretend voice. Only T022 and T024 ask the real Claude.

## Phase 1: Before the code

- [x] T001 **[YES]** The spec, with the three choices. *Yes on 2026-12-27, with the advice for all three*
- [x] T002 **[YES]** The drawings. *The owner said yes on 2026-12-27*
- [x] T003 **[YES]** Start with the code, after the owner saw the plan and the tasks. Yes on 2026-12-27
- [x] T004 `git status`: no work of another session in the folder. All tests and the type check with Node 26. Write down the numbers. 159 files, 1,324 tests, all pass, with 8 new cases of T006 in it. The type check was only run after the code, and passes
- [x] T005 Keep a build of the old code outside the repo, for T062 and T064

## Phase 2: Nothing changes yet

- [x] T006 `tests/integration/prompts-unchanged.test.ts` and `tests/fixtures/indonesian-requests.json`: the Indonesian requests of today, letter for letter: a word, a word with grammar, lines, cards, a lesson from cards. The English ones are there already (FR-024, SC-010). It passes at once. Change one letter by hand one time, to see that it finds it

## Phase 3: The rules, the task, and the paid test

**Goal**: the owner can read real breakdowns before a screen is built.

### Tests first

- [x] T007 `tests/setup/breakdowns.ts`: invented lines with good answers: 갔어요, 따뜻한, 할 거예요, 학생이에요, 먹기가 힘들어요, 전, 1,000원, 만 alone in a row, two sentences, one line in English
- [x] T008 `tests/integration/breakdown-checks.test.ts`: all good answers pass. Then for each of the 10 checks, one good answer that is changed in one place, and the number of the check that finds it (FR-026, SC-003). See it fail
- [x] T009 [P] The same file, the hard places: 가을 cut into 가 and 을; 저 + 는 for 전; a particle that nobody explains, and one that is there twice; the same word two times in a line; 갔 with 었; 추워요, 몰랐어, 도와요; a name of a fact on another particle; no name at all; signs and large letters; a wrong
  form that the schema did not stop. See it fail
- [x] T010 [P] The same file, the small functions: the new part of a step; the words of a line; 30 and 31 Korean words; the price, to the nearest cent, also above $0.03 (FR-005, FR-010, FR-028). See it fail
- [x] T011 [P] `tests/integration/breakdown-request.test.ts`: what Claude gets: the line, its meaning, at most two lines before and one after, at most 200 letters of each; no title, no card, no date; the list; the language; the longest answer for 1, 6, 13 and 30 words; an old breakdown never goes along
  (FR-025). See it fail
- [x] T012 [P] `claude-text.test.ts`: a good answer; a failed check gives the text of today and carries its number; an answer that was cut; one request and never a second one (FR-027). See it fail. T011 and T012 were written together with T016, so nobody saw them fail first

### Build

- [x] T013 `packages/domain/src/content/breakdown.ts` and `breakdown-facts.ts`: the form, the limit, the new part, the price as an estimate, and the list of the spec
- [x] T014 `packages/domain/src/content/breakdown-checks.ts` (FR-026)
- [x] T015 `packages/domain/src/content/breakdown-prompts.ts` (FR-025). T006 still passes
- [x] T016 `packages/services/src/providers/claude-text.ts` and `claude-error.ts`: the request, the longest answer, the number of the check
- [x] T017 The five open forms in the dictionary, slowly, one at a time: 이에요/예요, (으)ㄹ 거예요, 고 싶다, 지 않다, 께서. Into the list and into the spec, or a note that they were not compared (D13 of the plan). Done with the Standard Korean Language Dictionary, because the first one did not answer

### The paid test

- [x] T018 `scripts/try-breakdown.ts` and its line in `package.json`, with the 16 lines of the spec, all invented. Free without `--paid`. It stops before the amount of `--most`, and refuses more than $0.50
- [x] T019 Run it with `--pretend` and with `--check`. See that it stops before the amount, that the file is easy to read, and that a changed check runs over old answers for $0
- [x] T020 Read the task text again as a whole, next to the list and the 10 checks: does it ask for all that the checks want? A gap here costs real money. Two gaps found and closed: a sound that changes has no step of its own, and two words are two parts
- [x] T021 **[YES]** The paid test, at most $0.50 for all runs together. Say the exact command and the estimate first. Yes on 2026-12-27 for one run
- [x] T022 Run it one time, at most $0.30. Write down the real cost, the time, the tokens for each line, and which checks failed. Compare each particle, ending and basic form with the dictionary, slowly. List every difference and every reason without a fact. Give the owner the file. $0.229, 1 to 15 seconds for a line. Refused: line 6 (check 6), and line 15 (check 9) by a mistake in the check, corrected with a test. The verb of line 6 was not compared. The list of differences is in the file for the owner
- [x] T022a **[YES]** After the first run, with the yes of the owner on 2026-12-27: the task text (sound changes, 이 after a name, 해요 is one piece, no own brackets, a particle in one place, 이다 counts as a verb, simpler reasons), two new facts (로 as "as", casual 아/어), check 6 allows a particle beside its word and alone once each, 7,500 tokens for the longest lines, and the price of the first line after a pause. Then all 16 lines again: $0.227, together $0.456. **No line refused.** Open: 드세요 stands under 들다 in the dictionary, and the second run wrote 드시다
- [x] T023 **[YES]** The owner reads it: is it clear, does the Indonesian sound natural, does it help (SC-006)?
- [x] T024 (Not needed: the owner accepted the second run.) If it is not good: a better task, list or check. First `--check` over the old answers, for $0. Then all 16 lines again with the money that is left, and T023 again. If one run costs more than about $0.24, ask the owner before anything more is paid
- [x] T025 The real price and the longest answer into `breakdown.ts`. Calculate the time and the tokens of a line with 30 words. If they do not fit, ask the owner for a lower limit. The results into `spec.md` (SC-005)

**Stop here when it is not good.** Nothing after this is built before T023.

## Phase 4: What all stories need

### Tests first

- [x] T026 [P] `tests/integration/breakdown-making.test.ts`, the table: the migration changes no old row; save and find; another Korean or another meaning does not count, and counts again when both are back; both languages; the line and the lesson go away; a form that is not known (FR-016, FR-021). See it fail
- [x] T027 [P] `tests/contract/web-api.test.ts`: the request with a good, a missing and a wrong field; the login is needed; the four kinds of answers; a lesson has its saved breakdowns, "Listen and build" has none. See it fail

### Build

- [x] T028 `packages/data/src/sqlite/migrations/017_content_library_v6.sql`. Look in `schema_migrations` that it really ran
- [x] T029 `packages/data/src/sqlite/line-breakdown-repository.ts`, and the breakdown of a line in `getReadingSession` (FR-016, FR-017)
- [x] T030 `packages/domain/src/contracts/window-sona.ts`, `reading-session.ts`, `apps/server/src/routes/reading.ts`, `apps/renderer/lib/web-api.ts`, with the service of T036 still empty

## Phase 5: User Stories 2 and 3 - Paid once, and no wrong answer (P1)

**Goal**: one tap makes one good breakdown, and it stays.
**Test alone**: the real server with a pretend Claude, without a page.

### Tests first

- [x] T031 [P] [US2] `breakdown-making.test.ts`: made, saved, and after a new start still there without a request; two taps at the same time; both languages at the same time are two requests; the page is closed; two equal lines; no other line is made; a newer model and an old date ask nothing (FR-013,
  FR-015, FR-029, SC-002, SC-004). See it fail
- [x] T032 [P] [US2] The same file, the meaning: it is missing, so it is made first; this fails, so no breakdown is asked; the limit between the two requests; "Clear" while Claude writes (FR-014, FR-017, FR-022). See it fail
- [x] T033 [P] [US2] The same file, changes in the meantime: the line is edited or deleted while Claude writes; the line moves; the title changes; a word of the line is saved as a card (FR-016, FR-017). See it fail
- [x] T034 [P] [US3] The same file: a wrong answer saves nothing, gives the text of today, and the log has only the number; the next tap asks again; "not good" is saved; 31 words ask nothing (FR-018, FR-026 to FR-028). See it fail
- [x] T035 [P] [US2] The same file: "Clear" empties both languages. After making, editing, deleting and "Clear", all cards, dates, ratings and study days are the same to the letter (FR-020, FR-023, SC-007). See it fail

### Build

- [x] T036 [US2] `packages/services/src/content/line-breakdown-service.ts` and `create-services.ts` (FR-013 to FR-018, FR-022, FR-028)
- [x] T037 [US3] `apps/server/src/errors.ts`: the number of the check in the log
- [x] T038 [US2] `clearAnnotationCache` in `content-library-repository.ts`, and the question in `theme-settings.tsx` with the text of the guide, with its test in `meaning-settings.test.tsx` (FR-020)

## Phase 6: User Story 1 - See how a line is built (P1)

**Goal**: the button, the rows, the steps and the note.
**Test alone**: a lesson with invented lines, and a pretend answer.

### Tests first

- [x] T039 [P] [US1] `tests/integration/breakdown-note.test.tsx`, the rows: their order; "left out" and "not there"; brackets; two words in a row; an ending alone; a particle alone; the tint; Korean in a reason (FR-003 to FR-005). See it fail
- [x] T040 [P] [US1] The same file, the steps: none, one, two verbs, an adjective, both kinds; a form of two words; 갔 as a whole syllable; the five titles of the guide (FR-003, FR-005). See it fail
- [x] T041 [P] [US1] The same file, the states: a saved one opens at once; "Writing..."; each reason; "Try again"; nothing to break down; too long; no Korean; changed, with "Reload". The meaning can always be read (FR-010, FR-011, FR-028, SC-001, SC-002). See it fail
- [x] T042 [P] [US1] The same file, closing: the next line, X, a word; closed when the owner comes back; a late answer opens nothing; nothing is asked when a lesson, a line or a meaning opens (FR-002, FR-006, FR-008). See it fail
- [x] T043 [P] [US1] The same file, a screen reader: the table and its titles, `lang` of each part, "particle" and "ending", the button says if it is open, and the part that is read aloud never has the table in it (FR-012). See it fail
- [x] T044 [P] [US1] The same file, the voice waits at the end of the line, also while Claude writes. `listen-english.test.tsx`: no button there (FR-001, FR-007). See it fail

### Build

- [x] T045 [US1] `apps/renderer/lib/use-line-breakdown.ts`, and the meaning of an answer in `use-line-meaning.ts` (FR-002, FR-006, FR-008, FR-014)
- [x] T046 [US1] `components/reading/breakdown-parts.tsx`: rows, squares, steps (FR-003 to FR-005, FR-012)
- [x] T047 [US1] `components/reading/line-breakdown.tsx`, `meaning-note.tsx`, `word-note.tsx`, `reading-view.tsx` (FR-001, FR-007, FR-010 to FR-012)

## Phase 7: User Story 4 - Make it again (P2)

**Goal**: one breakdown can be made again, and the old one is safe until then.
**Test alone**: a saved breakdown, and a pretend Claude with another one, a wrong one, or none.

- [x] T048 [P] [US4] Tests first, `breakdown-making.test.ts`: the new one takes the place of the old one; a wrong one or none, and the old one stays; two devices are one request; a normal tap at the same time gets the old one at once; "nothing to break down" is asked again (FR-015, FR-018, FR-019). See it fail
- [x] T049 [P] [US4] Tests first, `breakdown-note.test.tsx`: the old one can be read while Claude writes; "Made again" for 4 seconds; the reason with "This one stays."; a second tap does nothing; the price for a short and a long line (FR-010, FR-019). See it fail
- [x] T050 [US4] Build it in the service, the hook and `line-breakdown.tsx`

## Phase 8: User Story 5 - The key B (P2)

**Goal**: one key from the closed note to the breakdown.
**Test alone**: B in each state.

- [x] T051 [US5] Tests first, `tests/integration/breakdown-keys.test.tsx`: each row of the table "The key B"; ㅠ; a text field; an open question; a held key; E, Esc and X close all; the focus stays on the button (FR-006, FR-009, SC-001). See it fail
- [x] T052 [US5] The same file, two waits: first the meanings, then the breakdown, with the texts of the guide; the first one fails, and "Try again" does both; the owner goes on in between (FR-014). See it fail
- [x] T053 [US5] Build it in `reading-view.tsx` and `use-line-breakdown.ts`, with the key sign and the third line in the empty note

## Phase 9: Everything together

- [x] T054 In a browser next to the drawings, all states, at 1440, 1200, 768, 390 and 320 px, light and dark. Nothing above the button moves when the breakdown opens *In Edge, 25 pictures. Found and fixed: the title row covered the meaning, the button moved when the scroll bar came, an empty gap under the button at 390 px, long words were cut, and the page got its own scroll bar with a short lesson*
- [x] T055 The longest words of the drawings and the longest answer of the paid test, at the same widths: nothing is cut, nothing runs into the squares (SC-009) *700 rows measured at five widths: nothing outside, no overlap, no cut word. Two words break after their own hyphen at 320 px*
- [x] T056 [P] `DESIGN.md` of the repo: the rules of the guide, with the texts of the app
- [x] T057 [P] `README.md`: one or two lines about the button and the script
- [x] T058 All tests with Node 26, the type check, the builds, the container test, `npm audit --omit=dev`. Write down the numbers *164 files, 1507 of 1507. Type check 0 errors. Container 95 of 95. 0 vulnerabilities*
- [x] T059 Break five checks by hand, one at a time: does a test find each one? *Ten breaks, in a copy outside the repo. Each one makes at least one test fail*
- [x] T060 By hand from start to end, with invented data: add a text, read a line, open the meaning and the breakdown, make it again, save a word, review it, edit the line
- [x] T061 The Android emulator, not at the same time as T058: a short line, a long line, scrolling, "Make it again", the next line while Claude writes *Android 16, Chrome, 411 px*
- [x] T062 A copy of a backup, with a pretend Claude: the migration, all old rows before and after, how many lines have more than 30 Korean words. The version before on the same copy with breakdowns in it: it opens, rates, edits and deletes a line (SC-007, SC-008). Only numbers are read out. Delete the copy *18 lessons, 344 lines, the most has 13 Korean words, so none is too long. 24 old tables: only the list of migrations and the logins changed. The old version: opens 18 of 18, rates, edits, deletes a line and a lesson. No broken links. The copy is deleted*
- [x] T063 What a screen reader gets, from the browser: the table, the languages, the message at the end. A real screen reader is not used
- [x] T064 A page of the new version with the old server: the tap gives an error, nothing is saved. A page of the old version with the new server works as before
- [x] T065 Read all changes again. Search them for keys, names of servers, private paths, real sentences and texts of the dictionary. Check the constitution again *0 of 275 real lines are in the files*
- [x] T066 The owner sees what is ready: pictures, the list of files, what was not tested
- [x] T067 **[YES]** The commit: only the files of this phase, the owner's own git name, one line
- [x] T068 `git status` is clean, and no work of another session is in the folder
- [x] T069 **[YES]** Show the exact change, then `npm run deploy`
- [x] T070 The live site without a login: the new request answers 401
- [x] T071 The owner's test on the phone and the Mac, the steps in the spec. It is paid, about $0.05, and only the owner does it. Write the results in `spec.md`. Started on 2026-12-27: it works on the Mac and the phone. Two lines of a song were refused, and a half-English line had "nothing to break down", see T073. After the fix, the owner's answer on the same day: the lines work
- [x] T072 The changed screens to the designer session, also the price above "about $0.03", and a hand-over note in the shared notes folder
- [x] T073 The fix after T071, tests first: casual and short forms in the list, a form outside of the list only loses its name, a part of a sentence is good, English words whole in one box, the refused name in the log, 6 new lines for the paid test
- [x] T074 **[YES]** The paid test again with all 22 lines: $0.308, no line refused
- [x] T075 **[YES]** The commit, and then the deploy, each with its own yes *`fa9f1e2`, live since 2026-12-27*

## Order

- T003 stops everything after it. T023 stops everything after Phase 3.
- T006 comes before every change of a task text.
- T017 comes before T021, or the owner hears that five forms were not compared.
- Phase 4 is needed by all stories. Phase 5 comes before the page. Phases 7 and 8 need Phase 6.
- T069 needs T054 to T068.

**At the same time**: T009 to T012, T026 with T027, T031 to T035, T039 to T044, T048 with T049, T056 with T057.

## The smallest useful part

Phases 2 to 6: a tap makes a breakdown, and it stays. Phases 7 and 8 come in the same deploy.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001 | T044 | T047 |
| FR-002 | T042 | T045 |
| FR-003, FR-004 | T039, T040 | T046 |
| FR-005 | T010, T039, T040 | T013, T046 |
| FR-006, FR-008 | T042, T051 | T045 |
| FR-007 | T044 | T047 |
| FR-009 | T051 | T053 |
| FR-010 | T010, T041, T049 | T013, T047, T050 |
| FR-011 | T041 | T047 |
| FR-012 | T043, T063 | T046, T047 |
| FR-013, FR-015 | T031, T048 | T036, T050 |
| FR-014 | T032, T052 | T036, T045, T053 |
| FR-016, FR-017 | T026, T032, T033 | T029, T036 |
| FR-018 | T034, T048 | T036 |
| FR-019 | T048, T049 | T050 |
| FR-020 | T035, T038 | T038 |
| FR-021 | T026 | T028 |
| FR-022 | T032 | T036 |
| FR-023 | T035 | T036 |
| FR-024 | T006 | T015 |
| FR-025 | T011 | T015 |
| FR-026, FR-027 | T008, T009, T012, T034 | T014, T016 |
| FR-028 | T010, T034, T041 | T013, T036, T047 |
| FR-029 | T031 | T036 |

| Goals | Shown by |
|---|---|
| SC-001 | T041, T051 |
| SC-002 | T031, T041 |
| SC-003 | T008, T009 |
| SC-004 | T031 |
| SC-005 | T025 |
| SC-006 | T023 |
| SC-007 | T035, T062 |
| SC-008 | T062 |
| SC-009 | T055 |
| SC-010 | T006 |
