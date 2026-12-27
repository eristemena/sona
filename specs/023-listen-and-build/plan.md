# Implementation Plan: Listen and Build

**Branch**: none (`main`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One new page and one new part on Today. The names of files and values here are the plan. They can change a little when the code is written.

1. **The server** chooses up to 5 lines that the voice already said, and sends them with their clips. It saves nothing.
2. **The page** mixes the words, plays the voice, compares the order, and forgets everything when it closes.
3. **Today** gets the part "Listen and build", when there is at least one line to use.

No new package, no new table, no migration, no paid call without a tap. Two new requests, and one yes or no in the answer for Today.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: no change in SQLite. The round is only in the memory of the page
**Testing**: Vitest with jsdom, a pretend server, a pretend voice and a pretend Claude; the container test; a browser at 5 widths; the Android emulator; the
owner's own phone and Mac
**Target**: Chrome on Android 16 and on the Mac. All other browsers of today work too
**Constraints**: the repo is public, so all test lines are invented; no paid call in a test; the commit and the deploy each need the owner's own yes
**Scale/Scope**: one owner, 334 lines today, about 110 of them can be used

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Lines and clips come from the owner's server. In a normal round nothing goes to another service. A missing clip sends one line to
  Azure, and "English" sends one lesson to Claude, only after a tap, as in Reading. The keys stay on the server.
- **II. Learner-owned content**: pass. Only lines of the owner's lessons. Each one shows the name of its lesson, with a link. It is edited there.
- **III. Bounded review load**: pass. No card, no date, nothing that waits. A round has at most 5 lines, and another one comes only after a tap.
- **IV. Reading and listening**: pass. The lines come from lessons that were read and heard. If the voice does not play, the round still goes on.
- **V. Simplicity**: pass. No package, no table, no background work. New files only for the new page and its rules.
- **Tests and a manual path**: tests come before the code, for each story. Import, read and review are done by hand once more at the end.

Check again when the code is written.

## Research and decisions

### D1. One file has the rules for the words, and both sides use it

New file `packages/domain/src/content/build-line.ts`.

- `splitWords(korean)` gives the words of a line: `{ text, start, end }`. `text` is what the owner taps, without signs. `start` and `end` are the first and
  the last letter in the line, for the yellow word.
- `canBuild(korean)`: 3 to 10 words, at least 2 different ones, and Korean by `hasKorean`.
- The server needs these rules to choose lines, and the page needs them to show the words. With two copies they could differ.
- **Not chosen**: the tokens that Reading uses. They split "3.5" and other words with a sign inside.

### D2. The server chooses, in three steps

New file `packages/data/src/sqlite/build-line-repository.ts` reads the heard lines: the line, its lesson, its English, and when it was heard last. New file
`packages/services/src/content/build-line-service.ts` does the rest.

1. Leave out what `canBuild` refuses, and the lines of the round before. Of two copies of the same text, keep the one with English, then the one heard last.
2. Mix them, and look for the clip of each one with `SpeechClipService.find` (chosen speed, voice of now, file there). Stop after 5, plus at most 5
   more, because the end page must know the number for "5 more lines".
3. Sort the 5 from few words to many.

- `find` never makes a clip and never takes the old HD voice. So choosing is free (FR-007).
- The page sends the ids of the round before. The server leaves out these lines and all copies of their texts (FR-006).
- For Today, the service stops at the first line that can be used.
- **Not chosen**: all of it in SQL. The rules for words are in D1, and a clip also needs its file.

### D3. Two new requests

New file `apps/server/src/routes/listen.ts`, and `window.sona.listen` in the page.

| Request | In | Out |
|---|---|---|
| `listen/getRound` | `without`: the ids of the round before, at most 5 | `speed`, `lines` (0 to 5) and `more` (0 to 5) |
| `listen/ensureClip` | `blockId`, `korean`, `speed` | The clip, or the reason why there is none |

A line of a round has: `blockId`, `contentItemId`, `lessonTitle`, `korean`, `english` or nothing, and `clip` with its address, its length and the times of its words.

`listen/ensureClip` is for the other speed, and for a clip that is gone. It gives a saved clip of this text at once. Else it looks at the line:

- The line is gone: "This sentence is not in the lesson any more."
- The line has another text now: "This line was changed."
- The same text: it makes the clip, with the same limit as in Reading.

So the voice never says another text than the one on the page (FR-024), and nobody can use this address to speak any text.

- The times of the words come from `timeWords`, with the words of D1.
- **Not chosen**: `reading/ensureBlockAudio`. It takes the text of now, also after an edit.

### D4. The answer for Today

`HomeDashboardSnapshot` gets `hasLinesToBuild: boolean`. `DailyReviewService` gets a small function for it from `createServices`.

- **Not chosen**: an own request from Today. Then the part would come a moment later, and the page would jump.

### D5. The address

`/listen` in `apps/renderer/lib/address.ts` and in `apps/server/src/pages.ts`. The test that both know the same pages is there already.

In `app-shell.tsx`:

- The menus are hidden while a round is open. On the end page they are there, with "Today" marked, and the number after Review is loaded.
- `main` gets a new key, so the new page starts at its top.
- "Is a round open" gets its own state. With the one of Review, an old "no" could show the menus for a moment.

### D6. The words are plain functions, without React

New file `apps/renderer/lib/build-words.ts`. The state is: the mixed words, which word is on which place, how many stay, and the order of the taps.

| Function | Rule |
|---|---|
| `mix` | By chance, and again while the texts stand in the right order (FR-009). Two different words are always there, so it ends |
| `place`, `takeBack`, `takeBackLast` | FR-010, FR-038 |
| `check` | FR-013: right, or how many words stay |
| `nextWord` | FR-015. It takes the copy that is not placed yet |

The chance is a function that a test can replace.

### D7. One voice for the whole round

New file `apps/renderer/lib/use-build-voice.ts`, with one `<audio>` for all lines of a round.

- **The start by itself**: "Next line" calls `play()` in the same tap. The address of the next clip is there already, because `getRound` sends all of them. So the
  browser sees a tap, not a page that makes noise.
- **One line ahead**: `readSounds` loads the next clip, as Reading does. The browser keeps it for 7 days.
- **One player for all rounds**: `<audio>` belongs to the page (`listen-screen.tsx`), not to a round. So a phone still allows the sound after "5 more lines".
- **3 seconds**: the time runs from the tap on "Next line" to the event `playing`. After that, or when `play()` is refused or the clip has an error, the voice is
  stopped, and "Play the line" comes back. A clip that comes later stays silent.
- **A tap on Play** makes a reason red when it fails. It first asks `listen/ensureClip` when the clip had an error.
- **The first listen is over** at the event `ended`, not at a pause.
- **A pause from outside** (headphones, another app, a lock) is only a pause.
- **Another speed**: saved as in Reading. When the voice speaks, it starts again with the other clip. The lines after it get the clip of that speed too.
- **The yellow word**: only after the line is there. The times are made better by `waitForSound`, as in Reading.
- **Not chosen**: `use-lesson-player.ts`. It saves the place, writes down the heard words, goes on by itself, and has no first listen. All of that would
  need an "if" for this page.
- **Not chosen**: keeping the screen on. A line is a few seconds long.

### D8. The round

New file `apps/renderer/lib/use-build-round.ts`: the line of now, its step, and what the large button does. Loading, the end and "5 more lines" are in
`listen-screen.tsx`, because each round starts from zero.

```text
first ──voice ended──▶ build ──Check, right──▶ line ──▶ next line, or the end
  │                      ▲  │──Show the line──▶ line
  │                      └──┘ Check, not the order of the voice
  └──voice failed after a tap──▶ no voice ──▶ next line, or the end
```

- The large button shows "Next line" at once, but takes a tap only after half a second.
- "5 more lines" can bring no line, when lines were deleted in the meantime. Then the button goes away, and "Back to Today" stays.

### D9. The answer stays out of the page

- The line, its lesson and its English are in the memory of the page, and React gets them only in the step "line".
- The keys of React are the places of the mixed words. The empty paper gets only a number of rows.
- The tab says "Listen and build" in each step. No text goes to `mediaSession`. The address of a clip is a number made from its sound, so it tells nothing.
- One test reads the whole page in each step: texts, labels, titles and all attributes. It looks for the line, the lesson, the English and the number of words.

### D10. What is used again

| Part | From | Change |
|---|---|---|
| Header with "Stop for now" and squares | `review-header.tsx`, `CardSquares` | It takes the word "line" in place of "card" |
| The line on squares | `layOutSquares`, `splitRow`, `copySentences` | None. `line-paper.tsx` draws them on its own paper, so `text-squares.tsx` of Review stays as it is |
| The red squares and the title of the end | `review-end.tsx` | Moved to `ui/round-done.tsx`, for both pages |
| The English | `use-line-english.ts` | It takes lines without tokens, and the text for a changed line. Reading stays as it is |
| The size of the pen | | Own sizes, because the sheet has more room than the note in Reading |
| Errors, "Try again", "Loading..." | `error-message.tsx`, `use-wait.ts` | None |
| Keys | `isPageKey` | None |

New parts in `apps/renderer/components/listen/`: the page, the paper, the words, the voice at the bottom, and the end.

### D11. The keys

New file `apps/renderer/lib/use-build-keys.ts`.

- Enter on a word, a placed word or the voice button: the large button, and the button itself does not react (FR-039). These buttons have a mark in the page, so
  the rule does not look at texts.
- H also as ㅗ. A Korean keyboard can say `Process` with the code `KeyH`, as the key E in Reading.
- Space is not in this file. The browser presses the button that has the focus.
- The focus is moved in one place, after each change of the step or the words (FR-041).

### D12. Coming back, and a new version

- The round does not ask for fresh numbers, so it stays as it is. Nothing has to be written for that, but a test proves it.
- `use-return.ts` has one guard for Review: no loading again while the place in a lesson is still being saved, because a round can start in that time. `/listen` needs the
  same guard: the owner can come back to it with Back from the lesson of the link.
- "5 more lines" is no change of the page, so nothing loads again.

### D13. The design

The rules are in the design guide, "Planned, not built: Listen and build". They move into `DESIGN.md` of the repo in the same change as the code, with two changes from
the spec: "Next line" takes a tap after half a second, and "Finish" on the last line.

The designer answered four small points on 2026-12-27, with new pictures: "Finish", the page without a line, the places of "Loading...", and the shorter phone texts. They
stand in the spec, under "The texts". The key hint of "Play the line" is "enter", as on the other large buttons.

## Project Structure

### Documentation

```text
specs/023-listen-and-build/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
packages/domain/src/
  content/build-line.ts                NEW  the words of a line, the types of a round
  content/home-dashboard.ts            hasLinesToBuild
  contracts/window-sona.ts             window.sona.listen
packages/data/src/sqlite/
  build-line-repository.ts             NEW  the heard lines
packages/services/src/
  content/build-line-service.ts        NEW  the round, the clip of a text
  content/daily-review-service.ts      hasLinesToBuild
  create-services.ts                   the new service
apps/server/src/
  routes/listen.ts                     NEW  two requests
  app.ts, pages.ts                     the requests, the address
apps/renderer/
  lib/build-words.ts                   NEW  mix, place, check, next word
  lib/use-build-round.ts               NEW  the steps of a round
  lib/use-build-voice.ts               NEW  one voice for a round
  lib/use-build-keys.ts                NEW  keys and focus
  lib/address.ts, web-api.ts           the address, the requests
  lib/use-return.ts                    the guard also for /listen
  lib/use-line-english.ts              lines without tokens, another text
  components/listen/                   NEW  page, round, paper, words, voice, end
  components/review/home-dashboard-screen.tsx   the part on Today
  components/review/review-header.tsx  "line" or "card"
  components/review/review-end.tsx     its squares are in round-done.tsx now
  components/ui/round-done.tsx         NEW  red squares and "Five lines done."
  components/shell/app-shell.tsx       the page, the menus, the number
tests/setup/
  listen.ts                            NEW  invented lines, clips, a round
  listen-page.tsx                      NEW  the page in a pretend browser
tests/integration/
  build-line-words.test.ts             NEW  the words, the order
  build-line-round.test.ts             NEW  which lines, the clip, nothing is saved
  listen-line.test.tsx                 NEW  one line, the hidden answer
  listen-round.test.tsx                NEW  the round and its end
  listen-voice.test.tsx                NEW  the voice and its way out
  listen-keys.test.tsx                 NEW  keys, focus, names
  listen-english.test.tsx              NEW  the English
  today-data, today-page, server-pages, page-addresses, come-back, new-version, web-api   more cases
DESIGN.md, README.md                   same time as the code
```

**Structure decision**: the parts that exist stay. `listen` is a folder and a request area of its own, as `review` and `reading` are.

## Risks

| Risk | What we do |
|---|---|
| Android does not let the voice of line 2 start by itself | "Play the line" is the way out, and it is tested. The emulator shows it before the deploy, the real phone after it |
| The answer gets into the page by a later change | The test of D9 reads the whole page in each step |
| A change for the round breaks Reading or Review: the English, the squares, the header | Their tests stay as they are and must pass. Pages are measured before and after (SC-009) |
| 10 words do not fit on a small phone | Measured at 390 × 680 and 320 × 640 px with the longest case |
| Today gets slower | It stops at the first line. Measured on the copy of a backup: at most 20 ms more, also when no line can be used |
| The Mac is too busy | The emulator and all tests never run at the same time |
| The way back to the version before | `npm run deploy -- --back`. No data changed, so nothing else is needed |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
