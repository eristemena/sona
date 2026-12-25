# Contracts: Part 3, Today and Review

All rules and values of the look: `DESIGN.md`. No migration.

## What the server gives and takes

| Call | Before | New |
|---|---|---|
| `review/getQueue` | `generatedAt, dueCount, sessionLimit, cards` | `roundSize` in the place of `sessionLimit`. Each card has `back.lessonTitle` |
| `shell/getHomeDashboard` | `todayDueCount, streakDays, dailyGoal, recentVocabulary, weeklyActivity, resumeContext` | see below |
| `settings/getStudyPreferences`, `settings/saveStudyPreferences` | `dailyGoal`, 1 to 500 | `roundSize`, 1 to 50, 5 at first. `dailyGoal` is refused |
| `review/clearKnownWord` with a card | the card waits when 20 other cards are active | the card is active again, because it came from Review |

`shell/getHomeDashboard`:

| Field | What it is |
|---|---|
| `generatedAt` | the time of the server |
| `dueCount`, `roundSize`, `firstCard` | from the same place as `review/getQueue`, so Today and Review never show different cards (FR-013) |
| `recentVocabulary` | the last five saved words, as before |
| `lesson` | the lesson to go on with: `contentItemId, title, sentence, sentenceNumber, sentenceCount`. `null` without a lesson |
| `studyDays` | `today` (`YYYY-MM-DD` of the server), `thisMonth` (a list of days), `last` (the last day before today, or `null`), `total` |

## A round

- It starts with the due cards that have waited longest, as many as the setting says, or fewer.
- It counts the ratings that were given in it. A rated card never comes back in the same round, also when it is due
  again after "Again".
- "I know this word" gives no square. The next due card takes its place. Without one, the round gets shorter.
- After Undo, the word is the next card. An open answer stays open first.
- A card that was rated in another tab does not count.
- "5 more words" starts a new round. The number is what is really there: "3 more words", "1 more word".
- A round of more than 20 cards has a bar in the header, not squares.
- When the next round cannot start, the reason stands above the "more words" button.
- "Stop for now" goes to Today. All ratings stay. The next visit is a new round.
- The menu number follows each rating, "I know this word" and Undo.

## Pages

| Page | Main button | Menu |
|---|---|---|
| Today, cards are due | Show the meaning | yes |
| Today, no cards are due | Read from sentence 7 | yes |
| Today, no lessons | Add your first lesson | yes |
| Review, front | Show the meaning | no, "Stop for now" goes back |
| Review, answer | the four ratings | no |
| Review, end of a round | Read from sentence 7. Without a lesson: 5 more words | yes |
| Review, nothing due | Read from sentence 7. Without a lesson: Add a lesson | yes |

## Keys

| Where | Keys |
|---|---|
| Today | Space opens Review with the answer of the first card open |
| Review | Space shows the meaning, 1 to 4 rate |

So: space, then a number (SC-001).

## Texts

| Place | Text |
|---|---|
| Today, last study today or yesterday | Here is your next card. |
| Today, longer ago | Welcome back. Here is your first card. |
| Today, never studied | Here is your first card. |
| Today, beside the button | 5 cards, about 2 minutes. / The other 22 can wait. One: The other one can wait. None: no text |
| Today, the sentence | from At the bakery |
| Today, no cards are due | No words to review now. Here is your lesson. |
| Today, no lessons | Welcome to Sona. / Add your first lesson / Sona can write one for you, or you bring your own Korean text. |
| Today, no known words yet | Do you know some words already? / Add the basic words of your level. Sona then does not make cards for them. You can do this later in Settings. / Add basic words |
| Today, right side | Or keep reading / Continue / sentence 7 of 30 / Words you saved last |
| Calendar | 13 study days so far. / Last study 29 August. (only from 1440 px, and not on a study day) / A day counts after your first card. |
| Review, header | Stop for now / card 2 of 5, on a phone 2 of 5 / Edit card / I know this word |
| Review, front | You met it in At the bakery |
| Review, answer | Pattern / Saved while reading |
| Review, sound that takes longer than half a second | Loading... |
| Review, end | Five words done. / 12월 25일, your 14th study day. / Stop here, or go on with your lesson. / 5 more words / Done for today |
| Review, nothing due | No words to review now. / Your next words come from what you read. |
| Stop for now with new text in Edit card | Leave without saving? / Your new text will be lost. / Discard changes, Keep editing |
| Settings | First cards on Today / A small number is easier |

## Gone

- The streak, the week with its chart, "Start review", "Open library" and the number of due cards as a title.
- The daily goal: field, API, desktop bridge, code. Its row stays in `settings` for the version before.
- The question about known words in Review. Today asks it, when there are no lessons.
- The package `recharts`.
