# Implementation Plan: Break Down a Line

**Branch**: none (`main`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One new request, one new table, and one new part in the note "Meaning". The names of files and values here are the plan. They can change a little when the code is written.

1. **The task for Claude, the list and the checks come first.** They are plain functions without a server or a page.
2. **Then the paid test.** The owner reads the result. No screen is built before the owner says that it is good.
3. **The server** makes one breakdown for one tap, checks it and saves it.
4. **The page** shows the rows, the steps and the note, with the button and the key B.

No new package and no new service. No old request changes its form.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, one migration with one empty table
**Testing**: Vitest with jsdom, a pretend server, a pretend voice and a pretend Claude; one paid test; the container test; a browser at 5 widths; the Android emulator; the owner's own phone and Mac
**Target**: Chrome on Android 16 and on the Mac. All other browsers of today work too
**Constraints**: the repo is public, so all test texts are invented; the code, the paid test, the commit and the deploy each need the owner's own yes
**Scale/Scope**: one owner, about 320 lines with Korean, one line for each tap

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. The breakdowns are on the owner's server. Claude gets one line, its meaning and up to three lines around it, only after a tap. The key stays on the server.
- **II. Learner-owned content**: pass. Each breakdown belongs to its line, and keeps the Korean and the meaning that it was made from. It goes away with its line.
- **III. Bounded review load**: pass. No card, no date and no study day changes. A test compares them.
- **IV. Reading and listening**: pass. The line stays on the screen, the voice waits, and Play goes on.
- **V. Simplicity**: pass. No package. The service works like the one for the meanings of the lines.
- **Data survives**: pass. The migration adds one table and changes no old row. The version before opens the data.
- **Tests and a manual path**: tests come before the code, for each story. Import, read and review are done by hand once more at the end.

Check again when the code is written.

## Research and decisions

### D1. Four files in the domain

The rules are the most important part of this phase. So they stand alone, and the server, the page and the script of the paid test use the same ones.

| New file in `packages/domain/src/content/` | What is in it |
|---|---|
| `breakdown.ts` | The form of a saved breakdown. The words of a line, the limit of 30 Korean words, the new part of a step, the price |
| `breakdown-facts.ts` | The list: the name of each fact, its forms and its sentence |
| `breakdown-prompts.ts` | The task, the question and the form of the answer |
| `breakdown-checks.ts` | The 10 checks, and small functions for Korean syllables |

- **A Korean word** for the limit is a word of the line with at least one Korean letter.
- **Korean syllables** are taken apart with the numbers of Unicode: first sound, vowel, final consonant. No package is needed.
- **Not chosen**: a package that knows Korean grammar. It would be a large new dependency, and it makes mistakes of its own.

### D2. What Claude gives, as data

| Field | What is in it |
|---|---|
| `good` | Yes or no |
| `words` | For each word: its text and its pieces. A piece has `text`, `kind` (`word`, `particle`, `ending`) and `fact` (a name of the list, or `none`) |
| `rows` | `meaning`, `inMeaning`, `korean`, `missing` (`no`, `left-out`, `not-there`) and `reason` |
| `korean` of a row | A list. Each part has `kind` (`word`, `basic`, `ending`, `particle`) and `text` |
| `verbs` | For each: `kind` (`verb`, `adjective`) and `steps`. A step has `form`, `ending` and `fact` |
| `note` | A sentence, or empty |
| `exercise` | Yes or no, for Phase 18 |

- **The form of the answer is fixed** with a JSON schema, as in all requests of today. So `kind`, `missing` and `fact` can only be known names.
- **A row names its Korean with the text**, not with the number of the word. A number is one thing more that Claude can get wrong, and a good answer would then be refused.
- **Sona finds the word itself**: first a word with exactly this text, else a word whose first pieces are this text. When the same word stands twice in the line, the first one that no row has yet.
- **Then Sona saves the pieces that it found in the row.** So the page needs no rules, and a later change of the rules does not change an old breakdown.

### D3. The checks

`checkBreakdown(line, meaning, language, answer)` gives the breakdown to save, or the number of the check that failed. It never gives a half one.

- The order is the one of the spec, 1 to 10. A wrong form that the schema did not stop is number 0.
- The script of the paid test gets the number too, and shows it.
- **Every check has its own test**, with one good answer that is changed in one place. Else a test could fail for another reason, and nobody would see it.
- Check 10 uses `isWrongLanguage` as it is. In English too, which is new: the lines and words in English are not checked today, and this does not change.

**The log** (small rule 7): `ClaudeError` can carry the number of the check. `errors.ts` writes this number to the log, and the page gets the text of today. No text of the line or of the answer goes into the log.

### D4. The task

- It starts from the saved meaning, and has the list, the rules for the pieces, rows and steps, and two or three invented examples.
- **For Indonesian** it has `INDONESIAN_STYLE` of 024. This text says that Claude leaves out who acts. Here Claude must name it, in brackets. So the task says that the style is only for the reasons and the note.
- `INDONESIAN_STYLE` itself does not change by one letter, because words, lines and cards use it.
- **The task texts of today** (FR-024): a test compares the English ones letter for letter. **The Indonesian ones have no such test yet.** So they are saved first, before anything else.
- **Claude keeps the task text for 5 minutes** (`keepSystem` in `claude.ts`). Writing it costs $2.50 for one million tokens and reading it again $0.10, not $2. The smallest text for this is 512 tokens, and this one has about 3,300. All other requests stay as they are.
- The line and the lines around it are only text to read. The task says so, because a lesson can come from any web page.

### D5. The longest answer

- **1,500 tokens and 250 more for each Korean word, at most 7,500.** For 6 words this is at most about $0.05 for a request, and for a long line about $0.095, as in the spec. It was 5,500 before the first run, but an answer for 30 words needs about that many.
- The paid test shows how many tokens a word really needs. Then the numbers are set again.
- **Two limits are not proven for a line of 30 words**: these tokens, and the 60 seconds of a request. The longest line of the paid test has 13 words. From it, the session calculates the time and the tokens for 30. When they do not fit, the limit of 30 words must go
  down, and the owner decides that.

### D6. One new table

`packages/data/src/sqlite/migrations/017_content_library_v6.sql`, table `line_breakdowns`:

| Column | What is in it |
|---|---|
| `block_id`, `language` | Together the key. The row goes away with the line |
| `korean`, `meaning` | What it was made from |
| `is_good`, `is_for_exercise` | Yes or no |
| `content` | The words, the rows, the steps and the note, as JSON. Empty when the line is not good |
| `form` | The number of the form of `content`. It is 1 now |
| `model_id`, `created_at` | |

- **JSON, not more tables**: a breakdown is always read and written as a whole. Phase 18 reads it as a whole too.
- A row with a form that this version does not know counts as missing. It is only replaced after a tap.
- **One table for both languages**, not two as in 024. There, the version before knew the old tables. Here it knows none.

New file `packages/data/src/sqlite/line-breakdown-repository.ts`:

| Function | What it does |
|---|---|
| `find(blockId, language)` | The line with its Korean, its meaning, the lines around it, and its breakdown when it counts |
| `save(...)` | Writes only when the line still has the same Korean and the same saved meaning, in one SQL statement. So nothing can change between the look and the writing (FR-017) |

"Clear" is `clearAnnotationCache`. It empties one table more, in the same transaction.

### D7. One new request

`reading/ensureBreakdown` with `{ blockId, language, again }`. `again` is "Make it again". The answer always has the Korean and the meaning of now, and one of these:

| Answer | When |
|---|---|
| `breakdown` | It was saved, or it is new |
| `nothing` | Claude says that the line is not good for a breakdown |
| `too-long` | More than 30 Korean words. Claude is not asked |
| `changed` | The line was edited or deleted while Claude wrote, or it was gone before |

- Everything else is an error with its text, as today: no key, no credit, the limit, no answer, a failed check.
- The page compares the Korean with its own. When it is another one, the page says "This line was changed.", as for the meaning.
- After `--back`, the old server does not know this request. It answers with an error, and nothing is asked.

**A saved breakdown comes with the lesson**, as the saved meaning does today (`breakdown` of a line in `getReadingSession`). So it opens at once, without any request (SC-002). A breakdown has some thousand letters, and only lines that were tapped have one.

- **Not chosen**: the page asks for it at the tap. This is one request more, and the button would say "Writing..." for a moment.
- "Listen and build" does not get it.

### D8. The service

New file `packages/services/src/content/line-breakdown-service.ts`. It is made like `LineTextService`.

```text
tap ─▶ gone? ──▶ changed
    ─▶ no Korean? ──▶ error, the page never asks this
    ─▶ too long? ──▶ too-long
    ─▶ saved, and not "again"? ──▶ the saved one
    ─▶ no meaning? ──▶ LineTextService makes it, or its error
    ─▶ is Claude writing this one now? ──▶ wait for the same answer
    ─▶ ask, check, look again, save ──▶ the new one
```

- **The list "Claude writes this now"** has the language, the line and the Korean as its key. The look into it and the new entry come directly after each other, without a wait between them. So two taps can never both ask.
- "Make it again" while the first one is written waits for that one. A normal tap during "Make it again" gets the saved one at once.
- **When the page is closed**, the work goes on and is saved, as with the meanings.
- **When the meaning is gone at the end**, after "Clear", the page gets the answer and nothing is saved.
- The meanings and the breakdown can need 60 seconds each. nginx waits 150 seconds, so both fit.

### D9. The note

- `MeaningNote` is also in "Listen and build". It gets no button and does not know the breakdown.
- New file `components/reading/line-breakdown.tsx`: the button, the text about the voice, the waiting, the reasons for a failure, and the end. New file `components/reading/breakdown-parts.tsx`: the rows, the squares and the steps.
- `WordNote` gets the breakdown as a second part, **under** the part that is read aloud (`aria-live`), not in it (FR-012). One hidden line says "The breakdown is there." after a wait.
- The text about the voice moves beside the button. It is still read aloud when it changes, as today.
- The sheet is at most 60% high while the breakdown is open, else 45% as today.
- The rows are a real `table` with hidden titles. Below 641 px and from 1200 px CSS puts the reason under the two words. Some browsers forget that it is a table when CSS changes its form, so each part also has its role.
- `lang` comes from `MeaningText` and `KoreanText`, which exist.
- The squares are a small new part. The ones of today are for whole lines or for one large word.

### D10. The state of the page

New file `apps/renderer/lib/use-line-breakdown.ts`. It gets the lines, the current line, the language, and the note of `useLineMeaning`.

- It keeps the breakdowns of the lesson, and which line is open. Another line, or a closed meaning, closes it (FR-006).
- **"Wanted"**: with B, or when the meaning is missing, the page remembers that the breakdown is wanted. It asks when the meaning is there. When the meaning fails, nothing is asked, and "Try again" does both (FR-014).
- An answer for a line that is not open any more is kept, and opens nothing (FR-008).
- The meaning in an answer replaces the one on the page, so both always fit together.
- **"Made again"** goes away after 4 seconds.

**The key B** stands beside the key E in `reading-view.tsx`: `b`, `ㅠ`, or the place of the key when a Korean keyboard gives only that. `isPageKey` already keeps text fields and questions out. Esc and E close everything, as today.

### D11. The new part of a step, and the price

- **New part**: Sona compares two steps syllable by syllable from the start. All after the first difference gets the tint. 먹 → 먹었 gives 었. 가 → 갔 gives 갔. 할 → 할 거예요 gives 거예요. The step 먹다 → 먹 gives nothing.
- **Price**: a fixed part and a part for each Korean word, both from the paid test, to the nearest cent. It is the price of the first line after a pause.
- The guide has three texts, up to "about $0.03". A line of 20 or 30 words costs more. **Then the text says the higher number**, because the guide also says that it never says less than the real price. The designer gets to know this.

### D12. The paid test

New file `scripts/try-breakdown.ts`, with the real task and the real checks. It needs no database and saves nothing in Sona.

| Command | What it does | Cost |
|---|---|---|
| `npm run try-breakdown` | Says what it would do, and the most that it can cost | $0 |
| with `--pretend` | Pretend answers, the same file | $0 |
| with `--check <file>` | Runs the checks again over saved raw answers | $0 |
| with `--paid --most 0.30 --out <file>` | Asks Claude | at most this amount |

- **Before each request** it adds the most that this one can cost. When this is over the amount, it stops. It refuses more than $0.50.
- The amount for the second run is $0.50 minus the real cost of the first one, and less when the owner says so.
- **Two files, both outside of the repo**: one to read, and one with the raw answers.
- The file to read marks each reason without a fact, and has an empty place beside each particle, ending and basic form. The session writes there by hand what the dictionary says.

### D13. The dictionary

- The last five forms (이에요/예요, (으)ㄹ 거예요, 고 싶다, 지 않다 and 께서) were looked up on 2026-12-27 in the Standard Korean Language Dictionary of the same institute, because the Korean-Indonesian one still did not answer.
- The comparison after the paid test uses the one that answers, and the file says which.
- Sona's own words only. No text of the dictionary comes into the repo.

## Project Structure

### Documentation

```text
specs/026-break-down-a-line/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
packages/domain/src/
  content/breakdown.ts                 NEW  the form, the limit, the new part of a step, the price
  content/breakdown-facts.ts           NEW  the list
  content/breakdown-prompts.ts         NEW  the task and the form of the answer
  content/breakdown-checks.ts          NEW  the 10 checks
  content/index.ts, reading-session.ts      the new files, `breakdown` of a line
  contracts/window-sona.ts             the request
packages/data/src/sqlite/
  migrations/017_content_library_v6.sql   NEW  one table
  line-breakdown-repository.ts         NEW  find and save
  content-library-repository.ts        the lesson, "Clear"
packages/services/src/
  content/line-breakdown-service.ts    NEW  one tap, one request
  providers/claude-text.ts             the request to Claude
  providers/claude-error.ts            the number of the check
  create-services.ts                   the new service
apps/server/src/
  routes/reading.ts, errors.ts         the request, the number in the log
apps/renderer/
  lib/use-line-breakdown.ts            NEW  the state
  lib/use-line-meaning.ts, web-api.ts  the meaning of an answer, the request
  components/reading/line-breakdown.tsx   NEW  the button, the states, the end
  components/reading/breakdown-parts.tsx  NEW  rows, squares, steps
  components/reading/reading-view.tsx, word-note.tsx, meaning-note.tsx   the key B, the place, the texts
  components/settings/theme-settings.tsx   the question at "Clear"
scripts/
  try-breakdown.ts                     NEW  the paid test
tests/setup/
  breakdowns.ts                        NEW  invented lines with good answers
  meanings.ts, lesson.tsx              the new request
tests/fixtures/
  indonesian-requests.json             NEW  the task texts in Indonesian of today
tests/integration/
  breakdown-checks.test.ts             NEW  the checks, the list, the steps
  breakdown-request.test.ts            NEW  what Claude gets
  breakdown-making.test.ts             NEW  the server and the data
  breakdown-note.test.tsx              NEW  the page
  breakdown-keys.test.tsx              NEW  B, E, Esc, the focus, the voice
  prompts-unchanged, web-api, claude-text, listen-english, settings-page   more cases
DESIGN.md, README.md, package.json     same time as the code
```

**Structure decision**: new files beside the ones for the meanings. The parts that exist change only where the breakdown touches them.

## Risks

| Risk | What we do |
|---|---|
| A wrong explanation gets saved | The list, the checks, the paid test beside the dictionary, "Make it again", and the text "It can be wrong." It is never zero |
| The checks refuse good answers, and each one is paid | The paid test counts them. The raw answers are kept, so a better check is tried for $0. At most 1 of 16 may be refused |
| The money ends before the Indonesian is good | The work stops, and the owner decides. No screen is built before that |
| A line of 20 to 30 words is cut or needs more than 60 seconds | Calculated from the paid test (D5). It is not tested with a real answer |
| The dictionary does not answer | D13. The owner sees what was not compared |
| The breakdown breaks the note of today | The tests of today for the note, the voice and "Listen and build" stay as they are and must pass. Only the new line in the empty note and the place of the text about the voice may change them |
| The version before cannot open the data | It is run on a copy with the new table filled, before the deploy (SC-008) |
| Another session works in the folder | `git status` just before the code, before the commit and before the deploy |
| The Mac is too busy | The emulator and all tests never run at the same time |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
