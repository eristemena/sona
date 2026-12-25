# Contracts: Part 4, Reading and Edit

All rules and values of the look: `DESIGN.md`. One migration, see [data-model.md](../data-model.md).

## What the server gives and takes

| Call | Before | New |
|---|---|---|
| `reading/getReadingSession` | lesson, blocks, `progress` | also `squares` and `keepPlaying`. A finished lesson has sentence 1 and time 0 in `progress` |
| `reading/saveReadingProgress` | the place | the same fields. The database works out "finished" from the place |
| `settings/getStudyPreferences` | | also `squares` and `keepPlaying` |
| `settings/saveReadingPreferences` | | new: `{ squares?, keepPlaying? }`. Only the given one is saved. Both are true at first |
| `shell/getHomeDashboard`, `lesson` | `contentItemId, title, sentence, sentenceNumber, sentenceCount` | also `isFinished`. Then the sentence is sentence 1 |

`settings/saveStudyPreferences` does not change, so a page that is open during the deploy can still save.

The lesson on Today: the one that was open last and is not finished. Without one: the newest that was never opened.
Without one: the finished one that was open last, with "Read again".

## When the place is saved

| What happens | Saved |
|---|---|
| A lesson is opened | nothing |
| A click on a word | nothing |
| A sentence is chosen: its number, its row, a square, previous, next, an arrow key | that sentence, at its start |
| The next sentence starts by itself | that sentence, at its start |
| Pause | the sentence and the time in it |
| The page closes, "Library", "Edit", or another app on a phone | the sentence and the time, only when something played or was chosen |
| A new speed | with the place |

## Audio

- Opening a lesson asks for no audio.
- One wanted request at a time. When the wish changes while it runs, only the newest wish is asked next.
- Ahead: only the next sentence, only while a sentence plays, and only with "Keep playing". Never two at once.
- An answer is kept for as long as the page is open. A failure is not kept.
- Pause while Sona waits takes the wish back. The audio never starts later by itself.
- A failed request ahead shows nothing. The reason shows when that sentence should play.
- "Try again" asks for the current sentence and plays it.
- Nothing is yellow before the voice of the current sentence has really started.

## Keys in the text of a lesson

| Key | What it does |
|---|---|
| Tab | the text is one stop |
| Left, right | the word before, the next word |
| Up, down | the sentence before, the next sentence |
| Enter, space | the note of the word. The focus stays on the word |
| Esc | closes the note |
| On the squares of the bar: left, right, Home, End | goes to a sentence |

## Pages

| Page | 1200 px and more | 641 to 1199 px | to 640 px |
|---|---|---|---|
| Reading, top | Library, name, Squares, level, Edit | the same | arrow, name, 7/30, three dots |
| Reading, text | as many squares of 41 px as fit, at most 20 | the same | 10 in a row, no numbers |
| Word note | on the right | sheet at the bottom | sheet at the bottom, at most 45% of the height |
| Bar | squares, three speeds | squares, one speed button | no squares, one speed button |
| Edit lesson | sentences left, the rest on the right, always in view | title and level first, then the sentences, the buttons in a bar at the bottom | the same |

## Texts

| Place | Text |
|---|---|
| Reading, top | Library / Squares / Edit. Phone: Edit lesson |
| No word chosen, from 1200 px | Click a word to see what it means. |
| Word note | Add to deck / Explain grammar / Hide grammar / Explaining... / Looking it up |
| Word note, saved | In your deck / Saved. Its card comes later. / You know this word. / Undo |
| Word note, no answer | the reason of the server / Words you looked up before still open. / Try again / Add to deck / A card you add now has no meaning yet. |
| Bar | 7 of 30 / Loading... / finished |
| Bar, after 5 seconds | New audio can take up to 20 seconds. |
| Bar, no audio | the reason of the server / Saved audio still plays. / Try again |
| Today, all lessons finished | Read again |
| Edit lesson | Stop editing / Edit lesson / 31 sentences / Edited / New / Add a sentence here / 1 sentence changed, 1 new. / Save changes / Discard |
| Edit lesson, question | 2 review cards will be lost. They come from sentences that you changed or deleted. / 1 review card will be lost. It comes from … |
| Edit lesson, source | Made by Sona. Topic: Ordering coffee / Pasted text / Subtitle file / From a web page |
| Settings, Reading | Squares in lessons / Off shows normal lines of text / Keep playing / Go on to the next sentence by itself |

## Not in this part

- The web address of a lesson can be read and opened on Edit lesson. It cannot be changed: a source is saved once.
- The Library keeps its rows and its side panel until part 5.
