# Feature Specification: Remember Word Answers

**Created**: 2026-12-27 | **Status**: The owner said yes to the spec on 2026-12-27, with the advice for A: the row goes away. The yes to the code came on the same day. Live since 2026-12-27.

**Input**: a problem that [Meanings in Indonesian](../024-meanings-in-indonesian/spec.md) found and left out. A small fix without a phase number, so there is
only this file.

## Choice for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | "Remember word answers" does nothing. What now? | **Take the row away. Sona keeps each answer until you tap "Clear".** Only an answer of an older AI model is made again, as today | The number works. After so many days, the next tap on the word asks Claude again, and this is paid |

**Why this advice**

- The answer is for one word in one sentence. The sentence does not change, so the answer does not get old.
- To ask again costs about $0.003 for a word, or $0.004 to $0.006 with grammar. The page does not say it, and the new answer mostly says the same.
- Cards, translations of lines and audio have no such number. Sona keeps them already.
- One setting less to understand.

## The problem

Settings has "Remember word answers", from 1 to 90 days, 14 at first. Sona saves the number, but nothing reads it. Each answer gets a fixed 30 days when it is saved. After that, a tap shows the
old answer, asks Claude again in the background, and shows the new answer at the next tap.

**The numbers**, in a copy of the backup of 2026-12-27, 13:29. The copy is deleted, and no text was read out:

| | Number |
|---|---|
| Saved word answers | 390 |
| Older than 30 days | 273. The same number is older than 14 days, and older than 7 days |
| Of an older AI model | 275. They are made again at the next tap, with both ways |
| Of the model of today | 115 |
| The number in Settings | 14, never changed since April |

So no answer gets lost. The number on the page is only not true.

## The fix

- **FR-001**: The row "Remember word answers" MUST go away. "AI use" keeps "Limit for new AI and audio" and "Saved word answers" with "Clear".
- **FR-002**: The age of an answer MUST NOT start a request. This is for both languages, and for words with grammar too.
- **FR-003**: An answer of another model than the one of today MUST be made again at the next tap, as today. Without this, 275 old answers stay for ever.
- **FR-004**: Saved answers MUST stay as they are. No answer is deleted or made again by this change.
- **FR-005**: A Settings page from before, that is still open, sends the number too. The server MUST accept it and save the other choices.
- **FR-006**: "Clear" and its question MUST stay the same.

## The other way, not chosen

- The row stays. The age is counted from the day of the answer, with the number of now. The day that is saved with each answer does not count any more.
- So a new number works at once, also for old answers and in both languages. Nothing is asked until a tap on the word.
- At 14 days, nothing is different today: no answer is between 14 and 30 days old.

## Not in this fix

- To make one wrong answer again. Today only "Clear" does it, for all words.
- The translations of lines, the cards and the audio. They have no age already.

## Data

No change of the database. The column with the day (`stale_after`) stays and gets the same 30 days as before, and the saved number stays in the settings. So the way back is the version before, and
it works as it does today. No paid request in this work: all tests use a pretend Claude.

## Tests, written first, and they must fail

1. **An answer of 400 days**, of the model of today: a tap shows it and asks nothing, in both languages, with and without grammar.
2. **An answer of another model**: a tap shows it and asks one time. The next tap shows the new one.
3. **The settings**: they are saved without the number, and also with it, from an open page of before.
4. **The page**: "AI use" has two rows, and saving the other choices works as before.

`DESIGN.md`, "Settings", loses the row in the same change.

## Checks by hand

- Edge at 390, 768 and 1440 px, light and dark: the part "AI use" without the row.
- All tests, the type check, the builds, and the container test, because the server changes.
- The emulator is not needed: nothing here is special for a phone.

## Steps with their own yes

1. **[YES]** This spec, with the choice A. *Yes on 2026-12-27: the row goes away*
2. **[YES]** The code, with `DESIGN.md` in the same change. *Yes on 2026-12-27*
3. **[YES]** The commit. *Yes on 2026-12-27*
4. **[YES]** The deploy. *Yes on 2026-12-27. Version 20261227-071628-ad1050d*

## Checked after the code

- The new tests failed first. Now all 1316 tests in 159 files pass. Six of them were too slow with three runs at the same time, and pass alone. The type check and the builds are good.
- **Edge at 390, 768 and 1440 px, light and dark, with invented cards**: "AI use" has two rows, nothing goes out of the page, and another choice is saved.
- A Settings page from before that is still open can save. From its code: it can show "undefined" in the place of the days, until it is loaded again.
- The container test: 95 of 95.
- The owner looked at it on the live site on 2026-12-27: it works.
