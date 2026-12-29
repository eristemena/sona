# Implementation Plan: Build from Meaning

**Branch**: none (`main`) | **Date**: 2026-12-29 | **Spec**: [spec.md](./spec.md)

## Summary

One new page, one new table, one new task for Claude, and one more row on Today. The names of files and values here are the plan. They can change a little when the code is written.

1. **The rules, the task and the checks come first.** They are plain functions without a server or a page.
2. **Then the paid test.** The owner reads the result. No screen is built before the owner says that it is good.
3. **The server** chooses lines, lets Claude prepare the new ones, saves them, and compares the owner's line.
4. **The page** shows the pieces, the paper, both lines and the breakdown.

No new package and no new service. No old request changes its form.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, migration `020` with one empty table
**Testing**: Vitest with jsdom, a pretend server, a pretend voice and a pretend Claude; one paid test; the container test; Edge at 5 widths; the Android emulator; the owner's own phone and Mac
**Target**: Chrome on Android 16 and on the Mac. All other browsers of today work too
**Constraints**: the repo is public, so all test lines are invented; the spec, the paid test, each commit and each deploy need the owner's own yes
**Scale/Scope**: one owner, 68 lines today, at most 5 lines for each request

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. The prepared lines are on the owner's server. Claude gets up to 5 lines and their meanings, only after a tap. The key stays on the server.
- **II. Learner-owned content**: pass. Only lines of the owner's lessons, each with a link to its lesson. A line is corrected there, and then it is prepared again. A prepared line alone cannot be edited: this is a known limit in the spec.
- **III. Bounded review load**: pass. No card, no date, nothing that waits. A round has at most 5 lines, and another one comes only after a tap.
- **IV. Reading and listening**: pass. Only lines that were heard. The voice says each line after "Check".
- **V. Simplicity**: pass. No package. The page uses the round, the paper, the voice and the breakdown that exist.
- **Data survives**: pass. The migration adds one table. The version before opens the data.
- **Tests and a manual path**: tests come before the code. Import, read and review are done by hand once more at the end.

Check again when the code is written.

## Research and decisions

### D1. Five new files in the domain

The script of the paid test, the server and the tests use the same rules.

| New file in `packages/domain/src/content/` | What is in it |
|---|---|
| `exercise.ts` | The types, which line can be used (FR-004), and the number of the form of the data |
| `exercise-forms.ts` | The 7 kinds of forms, how each one is built, and the words of a meaning that say each kind |
| `exercise-prompts.ts` | The task, the question and the form of the answer |
| `exercise-checks.ts` | The 8 checks |
| `exercise-compare.ts` | The owner's line against the line of the lesson: the case, the marks, the next piece |

`fitsSound` and its two lists move from `breakdown-checks.ts` to a small file `particles.ts`, and both checks use it. The breakdown does not change: its tests stay as they are.

`canBuild` of "Listen and build" stays too. Its rules are others: 3 to 10 words, also songs and Latin letters.

### D2. How a form is checked (check 4)

The basic form without 다 is the stem: 사, 먹, 춥. Claude says the kind, and Sona looks if the form is built like that.

| Kind | Rule | Exact |
|---|---|---|
| want | stem + 고 싶 + 어요, 습니다 or 어 | yes |
| not | stem + 지 않 + 아요, 습니다 or 아 | yes |
| future | stem with ㄹ, then 거예요, 겁니다, 것입니다 or 거야 | stem with ㄹ, see below |
| can | stem with ㄹ, then 수 있 + 어요, 습니다 or 어 | the same |
| must | a form that ends with 야, then 해요, 돼요, 합니다 or 해 | the start only |
| past | the last syllable before 어요, 습니다 or 어 has ㅆ, and it is not the stem itself (있어요 is now, 있었어요 is past) | the start only |
| now | it ends with 요, ㅂ니다, 습니다 or a casual ending, and it is none of the others | the start only |

- **Stem with ㄹ**: 사 → 살, 먹 → 먹을, 살 → 살. For stems on ㅂ, ㄷ, ㅅ and ㅎ both ways are fine: 잡을 and 추울, 믿을 and 들을.
- **"The start only"**: all syllables of the stem before its last one are the same, and the last one starts with the same consonant. In verbs on 르 the syllable before may get ㄹ: 모르다 → 몰랐어요. This is the rule of [032](../032-word-type/spec.md), made a little stricter.
- **Politeness**: all three end with 요, or all three with 다 or 까, or none of them does.
- The form in the line may be "another kind". Then only its start is checked.
- A test has a list of about 40 common verbs and adjectives with all their forms, also the ones that change: 하다, 듣다, 돕다, 짓다, 부르다, 쓰다, 살다, 그렇다, 있다, 없다.
- **Not chosen**: code that builds all forms by itself. It would need all rules of Korean verbs, and Claude writes them well. A check needs much less.

### D3. How the meaning tells the forms apart (check 5)

One table in `exercise-forms.ts`: for each kind and language, the words that say it.

| Kind | Indonesian | English |
|---|---|---|
| past | kemarin, tadi, sudah, telah, pernah, semalam, barusan, baru saja, yang lalu, minggu / bulan / tahun / hari / malam lalu | no list |
| now | sekarang, sedang, saat ini | no list |
| future | akan, besok, nanti, lusa, mau, hendak, minggu / bulan / tahun depan | will, going to |
| want | ingin, mau, pengin, pengen, hendak | want, wants, wanted, would like |
| not | tidak, nggak, bukan, belum, jangan, tak, tanpa | not, n't, never, no |
| can | bisa, dapat, mampu, boleh | can, could, able |
| must | harus, perlu, wajib, mesti | must, have to, has to, need, should |

Another form is refused when one of these is true:

1. The meaning has a word of its kind.
2. It is a form for the time, the right one is too, and the meaning has no word for the time of the right one. Only for Indonesian. For "now" a word for the future counts too: 내일 만나요.
3. It is a form for the time, and the right one is "another kind". Nobody can tell there.
4. One of the two is now, and the other one future.
5. "Not" or "can", and the line has 안 or 못.
6. "Want" or "can", and it is an adjective.
7. It is "want", "not", "can" or "must", and the right form has the same part in it, such as 고 싶 in 사고 싶었어요.

- "Setiap hari" and "biasanya" are not in the list: they fit the past too.
- "Lalu" alone also means "then", and "dulu" also means "first". So both are not in the list alone.
- The lists are short on purpose. A word that is missing for the past costs one line. A wrong word would let a bad line in.
- `prompts` gets the same table, so Claude knows what Sona will refuse.

### D4. The question and the answer

| Field of a line | What is in it |
|---|---|
| `number`, `firstWord` | Which line it is. `checkWrittenLines` of the meanings does the same |
| `fits` | Yes or no |
| `words` | For each word before the verb: the whole `word` as in the line, and `particles` with `text` and `does` |
| `verb` | `basicForm`, `isAdjective`, `form`, `kind`, `means` |
| `others` | Two, each with `form`, `kind`, `means` |
| `extra` | `text`, `does` |
| `alsoRight` | Up to 6 Korean lines |

- The form of the answer is a JSON schema, as in all requests of today.
- The task names the cases that no check can find: 에 and 에서 with 살다, 을/를 with 가다, a particle that the lesson leaves out, and 는 beside 를. It also says: 고 싶어요 never when the line is about somebody else, as in 친구가 오고 싶어요.
- The task has two invented examples in each language. A test looks that they pass the checks.
- **Longest answer**: 600 tokens, and for each line 350 and 100 for each word. So 4,350 for 5 lines of 4 words. An answer that is cut off is an error, as today.
- **`keepSystem` is not used.** Two rounds are mostly more than 5 minutes apart, and then it would cost more. The paid test shows if that is right.
- `INDONESIAN_STYLE` goes along for the short texts, and does not change by one letter.

### D5. The table

`packages/data/src/sqlite/migrations/020_content_library_v9.sql`, table `line_exercises`:

| Column | What is in it |
|---|---|
| `id` | A random text, new for each answer. The page knows the line only by this |
| `block_id`, `language` | One row for both. The row goes away with the line |
| `korean`, `meaning` | What it was made from |
| `answer` | The answer of Claude for this line, as JSON, not checked |
| `form` | The number of the form of `answer`. It is 1 now |
| `tries` | How many times Claude was asked for this Korean and meaning: 1 or 2 (choice L) |
| `model_id`, `created_at` | |

- **The raw answer is saved, and the checks run at each reading.** So "ready" and "left out" are not saved: they come from the checks of now. It is the way of the word answers in 032. 70 lines need some milliseconds, and this is measured.
- The name needs `content_library` in it, or Sona skips the migration without an error.
- A row counts for each line with the same Korean and the same meaning, also in another lesson.
- An edited line keeps its old row until a new one replaces it. So an open round can go on. A deleted line loses it.
- "Clear" is `clearAnnotationCache`. It empties one table more, in the same transaction.

New file `packages/data/src/sqlite/line-exercise-repository.ts`: `listLines(language)` gives the heard lines that are not from a song, with their meaning, their prepared answer, and if a breakdown says "not for an exercise". `find(id)` gives one row. `save(...)` writes only when the line still has the same
Korean and meaning, in one SQL statement.

### D6. The service

New file `packages/services/src/content/exercise-service.ts`.

```text
Start ─▶ is a request running for this language? ─▶ wait for it
      ─▶ lines that can be used, without the round before
      ─▶ new ones, then second tries? ─▶ up to 5 by chance ─▶ Claude ─▶ save each answer ─▶ check
      │                                    └─ no answer: is one ready? ─▶ go on without the new ones
      │                                                    └─ none ─▶ the reason
      ─▶ the good new ones, filled up with ready ones by chance
      ─▶ few pieces first ─▶ the round, without the answers
```

- **For Today**, `hasLines()` is true when one line is new or ready. It asks nobody.
- `more` for the end: the number when all other lines are ready, and "not known" when some are new (choice J).
- When Claude found no good line and none is ready: `nothing-fits` when there are still new lines (choice H), else no line at all.
- **A second try** (choice L) is a line whose answer did not pass a check of Sona, with `tries` 1. When Claude said "does not fit", there is no second try. A new answer replaces the old one, with `tries` 2.
- The work goes on when the page is closed, and is saved.
- A line that is missing in the answer, or is there two times, is not saved.

### D7. Three new requests

New file `apps/server/src/routes/build.ts`, and `window.sona.build` in the page.

| Request | In | Out |
|---|---|---|
| `build/getRound` | `without`: the ids of the round before, `language` | `language`, `speed`, `more`, `state`, and the lines: `id`, `meaning`, the mixed `words`, the mixed `particles`, `basicForm`, the mixed `forms` |
| `build/nextPiece` | `id`, the placed pieces with their kind, the form | The place and the piece, or the form, or "all is right" |
| `build/check` | `id`, the placed pieces, the form. Empty for "Show the line" | The case, both lines in parts with their marks, the texts of the forms or particles, the lesson, the clip or none, the saved breakdown or none |

- **The mix is made on the server**, so the order of the pieces in the answer tells nothing.
- The pieces go to the server as texts, not as numbers. So two equal pieces are equal without a rule (rule 3).
- When the row is gone: "This line was changed." The page then offers "Next line".
- For another speed or a missing clip the page uses `listen/ensureClip`, as it is.
- The breakdown uses `reading/ensureBreakdown`, as it is.
- **Not chosen**: the answer goes along and React hides it, as in "Listen and build". It is simpler and works without a connection. But the answer would be in the memory and in the network view of the browser, and the plan says to avoid this.
- **Not chosen**: two requests for a round, one to look and one to prepare. Then a slow connection could never show "Claude prepares your lines." for ready lines. It is only a text for a moment, so one request is enough.

### D8. How two lines are compared

`compareLines` in `exercise-compare.ts`, on the server.

1. The placed pieces become words: a word piece with the particles after it. A particle at the start stands alone.
2. The same pieces and the right form: "same". The pieces of one of the lines that are right too, and the right form: "too". Else "other".
3. **Marks.** For the words that both lines have: another place among them marks the whole word. The same place with another particle marks only the particles. When one of the two has none, the word is marked in both. A word that only one line has is marked there.
4. The form is marked in both lines when it differs.
5. "May be right too" only when the form is right, the extra particle is not there, no word of the lesson is missing, and each particle has a word before it and fits its sound.

`nextPiece` in the same file: the first place that differs gets the right piece, and the others move on. A right piece from a later place is taken from there. The extra particle goes back when it stands at this place. When all pieces of the line are right and something is left behind them, that goes
back. Then the form. Then the line.

### D9. The state of the page

| New file in `apps/renderer/lib/` | What is in it |
|---|---|
| `exercise-pieces.ts` | Plain functions: place at the red line, take back, move the red line, take back the piece before it. A piece is known by its number in the mixed rows |
| `use-exercise-round.ts` | The line of now, its step (`build`, `asking`, `line`), what the large button does, and a failure |
| `use-exercise-keys.ts` | The keys and the focus |

- **The voice** is `use-build-voice.ts`. It learns two things: a line can come without a clip, and the first line needs no first listen. `start(line)` is called when the answer of "Check" is there. The page has a tap already, so Chrome lets it speak. When it does not, Play stands there, and nothing is red.
- The `<audio>` belongs to the page, as in "Listen and build".
- **The breakdown** is `use-line-breakdown.ts` with a meaning that is always open. Its parts come from `components/reading/`. When the server made another meaning in the meantime, the page shows this one, because the two belong together.
- The guard of `use-return.ts` and the hidden menus in `app-shell.tsx` count for `/build` too.
- **Enter** is the large button from a piece, a form, the paper and the voice button. On all other buttons and links it presses that one.

### D10. The parts of the page

New folder `apps/renderer/components/exercise/`: the page, the round, the paper with pieces, the pieces and forms, both lines with their marks, and the end.

| Used again | Change |
|---|---|
| `ReviewHeader`, `RoundDone`, `Loading`, `LoadError` | None |
| `ListenEnd`, `NoLines` | They take their texts from outside |
| `LineVoice` | None |
| `LetterSquare`, `EmptySquares`, `Frame`, `Caret`, `fitPaper` in `line-paper.tsx` | They move to `ui/paper-parts.tsx`, because both papers need them. `LinePaper` itself stays |
| `MeaningText`, `KoreanText`, `LineBreakdown`, `BreakdownRows`, `VerbSteps` | None |
| Today, `home-dashboard-screen.tsx` | One sheet with one or two rows |

- `HomeDashboardSnapshot` gets `hasMeaningsToBuild` beside `hasLinesToBuild`.
- **A form is never cut in two**, on its button and on the paper.
- The design is in the drawings. The designer drew the new texts of choices H, J and K on 2026-12-29. No text size changes.
- **Four rules for small phones.** The designer session reports the owner's yes to these drawings, typed in its chat on 2026-12-29:
  1. Without the server, a phone shows only "Sona cannot reach the server." The long text stays from 641 px.
  2. When the three forms do not fit in one row, all three get 17 px, and after that the last one goes to a second row.
  3. A form that is longer than one row of the paper is cut at its last space. This changes "never cut in two" above, only for the paper.
  4. In a window lower than 760 px, when the forms need two rows, the particles stand in the row of the words. This changes FR-016 for this case only. The case with 10 pieces and long forms is not drawn, so it is measured in T049.

### D11. The answer stays out of the page

- The page gets the line of the lesson only from `build/check`.
- One test reads the whole page and every answer of the server before "Check". It looks for the line, the name of the lesson, the address of the clip, the meanings of the forms, and which particle is extra.
- The tab says "Build from meaning" in each step. No text goes to `mediaSession`.

### D12. The paid test

New file `scripts/try-exercise.ts`, `npm run try-exercise`, with the real task and the real checks. It needs no database and saves nothing in Sona.

| Command | What it does | Cost |
|---|---|---|
| `npm run try-exercise` | Says what it would do, and the most that it can cost | $0 |
| with `--count` | Asks Claude only for the number of tokens | $0 |
| with `--pretend` | Pretend answers, the same page | $0 |
| with `--check <file>` | Runs the checks again over saved raw answers | $0 |
| with `--paid --most 0.15 --out <file>` | Asks Claude, and stops before this amount | at most this amount |

- It refuses more than $0.30, and it subtracts what the runs before did cost.
- The page to read and the raw answers are outside of the repo, in the shared notes folder of this phase.
- Each line of the test has its expected result in the script: must be left out, may pass, and which forms and particles must not stand there: for lines 7 and 11 "want", for line 10 the particle 를.

## Project Structure

### Documentation

```text
specs/033-build-from-meaning/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
packages/domain/src/
  content/exercise.ts                  NEW  the types, which line can be used
  content/exercise-forms.ts            NEW  the kinds of forms, the words of a meaning
  content/exercise-prompts.ts          NEW  the task and the form of the answer
  content/exercise-checks.ts           NEW  the 8 checks
  content/exercise-compare.ts          NEW  the case, the marks, the next piece
  content/particles.ts                 NEW  `fitsSound`, from breakdown-checks.ts
  content/home-dashboard.ts            hasMeaningsToBuild
  contracts/window-sona.ts             window.sona.build
packages/data/src/sqlite/
  migrations/020_content_library_v9.sql   NEW  one table
  line-exercise-repository.ts          NEW  the lines, one row, save
  content-library-repository.ts        "Clear"
packages/services/src/
  content/exercise-service.ts          NEW  the round, check, next piece
  content/daily-review-service.ts      hasMeaningsToBuild
  providers/claude-text.ts             the request to Claude
  create-services.ts                   the new service
apps/server/src/
  routes/build.ts                      NEW  three requests
  app.ts, pages.ts, errors.ts          the requests, the address, the number in the log
apps/renderer/
  lib/exercise-pieces.ts               NEW  the pieces and the red line
  lib/use-exercise-round.ts            NEW  the steps of a round
  lib/use-exercise-keys.ts             NEW  keys and focus
  lib/use-build-voice.ts               a line without a clip, no first listen
  lib/address.ts, web-api.ts, use-return.ts   the address, the requests, the guard
  components/exercise/                 NEW  page, round, paper, pieces, both lines
  components/ui/paper-parts.tsx        NEW  the squares of both papers
  components/listen/                   its paper and its end use the shared parts
  components/review/home-dashboard-screen.tsx   one sheet with two rows
  components/settings/theme-settings.tsx        the question at "Clear"
  components/shell/app-shell.tsx       the page, the menus, the number
scripts/
  try-exercise.ts                      NEW  the paid test
tests/setup/
  exercises.ts, exercise-page.tsx      NEW  invented lines with good answers, the page
tests/integration/
  exercise-forms.test.ts               NEW  the kinds, 40 verbs, the words of a meaning
  exercise-checks.test.ts              NEW  each check alone
  exercise-request.test.ts             NEW  what Claude gets
  exercise-compare.test.ts             NEW  the cases, the marks, the next piece
  exercise-making.test.ts              NEW  choosing, preparing, saving, the way back
  exercise-pieces.test.ts              NEW  the red line
  exercise-line.test.tsx               NEW  one line, the hidden answer
  exercise-round.test.tsx              NEW  the round, waiting, failures, the end
  exercise-keys.test.tsx               NEW  keys, focus, names
  exercise-after.test.tsx              NEW  the voice and the breakdown
  today-data, today-page, server-pages, page-addresses, server-login, come-back, new-version, web-api, settings-page, claude-text   more cases
DESIGN.md, README.md, package.json     same time as the code
```

**Structure decision**: `build` is a folder and a request area of its own, as `listen` is. The code calls a prepared line an "exercise", because "build line" is already the name in "Listen and build".

## Risks

| Risk | What we do |
|---|---|
| Another form is right too | D3, the task, the paid test beside a dictionary, and a page that never says "wrong". A small part stays |
| The extra particle is right too | Check 6, the cases in the task, the paid test |
| Claude and the checks leave out too many lines | The paid test counts them: at least 12 of 19 must pass. The raw answers are saved, so a better check is tried for $0 |
| The first rounds are very short | Rule 2 is shown to the owner by name. Asking for more than 5 lines at once is a small change later |
| The check of a form refuses a good one | The list of 40 verbs. A refused form costs one line, and a better check lets it in again without a new request |
| The answer gets into the page by a later change | The test of D11 reads the page and the answers of the server |
| "Check" feels slow | One small request. Measured on the live site: SC-001 and the time of "Check" |
| A change breaks "Listen and build", Reading or the breakdown | Their tests stay as they are and must pass. Pages are measured before and after |
| Migration `020` stops the way back | The version before is run on a copy with the new table filled, before the deploy |
| Another session works in the folder | `git status` just before the code, each commit and each deploy |
| The Mac is too busy | Slow tests are split, and the emulator never runs at the same time as all tests |

## Complexity Tracking

| More than the simplest way | Why |
|---|---|
| "Check" and "Next piece" ask the server | The answer must not be in the browser before "Check", and this is the only way to do that |
| The checks run at each reading | A mistake in a check can be repaired later without paying again. The other way needs a second saved state for each line |
