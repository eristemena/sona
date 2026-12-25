# Research and Decisions

## Part 1

### Where a study day is saved
**Decision**: a table `study_days`, filled by a trigger on `review_events` and one on `study_sessions`.
**Why**: a rating is deleted with its card, so the day needs its own row. A trigger also works when the version
before runs again after a way back, so no day is missed.
**Rejected**: count the days from the ratings each time (days disappear with a card); write the day in the
program (the version before would not do it).

### Which day a rating belongs to
**Decision**: the time zone of the computer that runs Sona, as today.
**Seen**: the server is set to the time of the learner.

### The week on Home
**Decision**: for each day the larger one of "cards in finished reviews" and "saved ratings", and at least 1 on a
study day.
**Why**: a finished review has its ratings too, so adding both would count them twice. Older reviews have fewer
saved ratings than cards.

### How a page keeps its new text
**Decision**: each form tells one small module that it has new text. `web-api.ts` asks it at a 401. When the
last new text is gone and the login has ended, the login page opens.
**Why**: all requests go through one place, so no request can forget it.
**Good to know**: when the learner logs in again in another tab, the next request works, and the message goes
away. So Save can work without a reload.
**Rejected**: save a draft in the browser. The constitution keeps learner data on the server, and it is more to
look after.

### What a failed rating does
**Decision**: nothing is loaded again after a failure. Only for "This card was already reviewed." the cards load
again, and the next card opens.
**Why**: loading again closed the answer. That was the second half of the problem.
**Also**: a card that was rated leaves the list at once, before the new list comes. So it does not come back when
the new list cannot be loaded.

### Keys
**Decision**: one listener in Review. It does nothing in a text field, in a question, in the card form, for a held
key, and with Cmd, Ctrl or Alt. Space on a button presses the button. Numbers work also when a button has the
focus.
**Focus**: a closed card puts the focus on "Reveal answer", an open one on the answer. Without this, space would
press the menu button that opened Review.

## Part 2

### What belongs to the look, and what waits
**Decision**: part 2 changes how things look and what they are called. It does not add, move or remove what a page
can do. The one exception is "Log out", because its sidebar goes away.

| In part 2 | Waits for |
|---|---|
| The marks of the four ratings, the yellow spoken word, the red pen for a meaning | |
| Practice squares, the sentence on the front of a card, the calendar, rounds, "Stop for now" | part 3 |
| Text squares, the red circle, the note beside the text, one square for each sentence on the audio bar | part 4 |
| Rows and progress squares in the Library, the full page for Add, the new order in Settings | part 5 |

- Home keeps its title with the number of cards, its streak and its week until part 3 (spec, Assumptions).
- The note about a word stays a small sheet above the text until part 4, and Library keeps its side panel until part 5.
- The menu stays in Review until part 3, because "Stop for now" comes with the rounds. In Reading and Edit lesson it
  goes away now: both pages have their own way back.

### Colours
**Decision**: the token names of the guide, each written once with `light-dark()`. The choice of the learner only
sets `color-scheme`. "Same as computer" follows by itself.
**Why**: one place for all colours (FR-007), and the first moment of a page already has the right theme. Today a page
starts dark and then turns light.
**Rejected**: keep the old names with new values. `--accent` is used for buttons, for the chosen thing and for the
spoken word. In the guide these are three colours.

### Fonts
**Measured** (packages 5.3.1): six weights are 565 parts, 8.3 MB as woff2. The guide says about 6.5 MB, measured with
the files of Google. The stylesheet is 285 KB, or 78 KB when the way to the browser is compressed.
**Decision**: a script of the build copies the woff2 parts, the licences and one stylesheet to `public/fonts`. The
page links to it.
**Why**: the build of Next writes addresses in a stylesheet that work on the web or in the desktop app, not in both.
A stylesheet next to its fonts works in both. The files are not in git, because the packages have them.
**The login page** gets one file: Latin letters of IBM Plex Sans KR in weight 500, 16 KB, used for all its texts.
It is in git with its licence, unchanged and with its published name.

### Menu
**Decision**: one list of buttons in one `nav`. The width decides if it stands at the top or at the bottom.
**Why**: two menus in the page would be read twice by a screen reader and need two tests. The keys stay: left and
right in place of up and down.

### The server cannot be reached
**Decision**: no bar. Each page shows the reason in the place of what failed, with "Try again". The number after
Review is hidden when it could not be loaded.
**Check**: Home and Settings hide the reason of the server today. They must show it, like Library and Review.

### Texts
**Decision**: all texts of the guide's list change now, except where the thing itself goes away later. See
[contracts/part-2.md](./contracts/part-2.md). The rule for "comes back tomorrow" and "soon" comes now too, because the
message changes anyway. The guide wrote it for part 3.

### Pictures and the guide in a public repo
**Decision**: `DESIGN.md` gets all rules and values. Names become "the owner", lesson names and sentences from the
real library become made-up ones, and links to images go away. The images stay outside, because they show real
sentences.

### Widths in a real browser
**Problem**: a window of Edge on a Mac does not get as narrow as 375 px, and Sona refuses to be shown in a frame.
**Decision**: a small helper outside the repo passes a local Sona on, without that one rule, and shows it in a frame
of the wanted size. It runs only on this computer, on the restored backup. A width inside a frame works like a
window of that width.

## Part 3

### What a round counts
**Decision**: the page remembers which cards were rated in the round. The number of squares is what was rated plus what
is still there, and never more than at the start.
**Why**: today the page counts how many due cards went away. A card with "Again" is due again after some minutes, so
that number goes up during a round.
**Rejected**: a fixed list of cards from the start. A card can be rated in another tab, and a known word would leave a
hole.

### Undo of a known word
**Seen**: Undo puts a card to "waits" when 20 or more cards are active. The real data has more than 20. So Undo in
Review took the card away for good.
**Decision**: a card that comes with the request was in Review, so it is active again. Undo in a lesson gives no card
and works as before.

### Where the study days come from
**Decision**: `study_days` of part 1, as it is. The first rating of a day adds its day, so "Stop for now" and
"5 more words" need nothing extra.

### Setting
**Decision**: a new row `study.roundSize` with `{ value, updatedAt }`. It is written only when it changes. Reading gives
5 without it.
**The daily goal**: no code reads or writes it any more. Its row stays, so the version before finds its own value.

### Squares of a sentence
**Decision**: a plain function makes rows of squares from a sentence and a number of columns. The page measures the free
width. The squares are inline, so copying gives normal text.
**Size on a card**: 61, 49 or 41 px. The largest one with which the sentence needs at most two rows. The pictures of
the guide have 61 and 49, its table has 41.
**One row** has no empty squares at its end.
**Rejected**: only CSS. It cannot keep the empty squares at the end of a row.

### Buttons that are never covered
**Decision**: the sheet of a card scrolls inside itself, and the buttons stand below it. Under 600 px of height the page
scrolls as one. The version of part 2 put the ratings over the sheet, which can hide what is under them.

## Part 4

### Who knows that a lesson is finished
**Decision**: a column, written by the database when a place is saved.
**Why**: the place alone is not enough. A finished lesson opens at sentence 1 and must stay finished. A trigger works for
this version and the one before, so a way back and the next deploy keep the right value.
**Rejected**: a new field in `saveReadingProgress`. The version before would save a place without it.

### A deleted place
**Decision**: a trigger moves the place just before the sentence is deleted.
**Why**: at that moment the order of the sentences is still known. It works for many deleted sentences at once, and for
the version before.
**Rejected**: saving the number of the sentence too. The numbers change when sentences are added or deleted before it.

### Opening saves nothing
**Seen**: today a lesson saves its place when it opens and when it closes. With a finished lesson, that is sentence 1.
**Decision**: only an action saves (see [contracts/part-4.md](./contracts/part-4.md)). A look inside changes nothing, also
not which lesson was open last.

### A click on a word
**Decision**: it opens the note and nothing else. Today it also makes its sentence the current one.
**Why**: three words are looked up while the audio plays. A jump would stop the voice, and it could end "finished".

### Paid requests
**Today**: opening a lesson and each choice of a sentence ask for audio at once.
**Decision**: only Play asks, and one sentence ahead while playing. Ten fast clicks on Next give at most two requests:
the one that runs and the last one.

### Play on a phone
**Problem**: Safari lets a page play sound only after a tap. A clip that must be made first comes seconds later.
**Decision**: one audio element for the whole lesson. The tap itself calls `load()` on it, so a later `play()` is
allowed. When the browser still refuses, the button goes back to Play.

### Squares of a lesson
**Decision**: the same function as in Review, with all rows filled. Each word is one button with its whole name, and its
squares are hidden for a screen reader. Signs stand outside the button. A click on one opens the word it touches.
**Copy**: the same handler as in Review gives normal text.

### The settings of Reading
**Decision**: one new call that saves only the given setting. The switch in a lesson and the rows in Settings use it.
**Rejected**: two more fields in `saveStudyPreferences`. A page that was open before the deploy would be refused, and the
switch in a lesson would have to send the level and the cache days too.

## Part 5

### Where the place in the Library comes from
**Decision**: `listLibraryItems` reads it with the lessons, in one query.
**Rejected**: one request for each lesson. Slow, and the list would fill in small steps.

### After a new lesson
**Seen**: until now the list came back with the new lesson chosen on the side. The side panel goes away, and with "Last
read" a new lesson stands below all read ones.
**Decision**: the new lesson opens at once. Opening saves nothing, so the Library still shows it as new.

### Two lessons with the same name
**Decision**: the names are compared without spaces around them and without capital letters, over all lessons and not
only the ones that the search shows. So a date does not come and go while the learner types.

### The number of sentences under a pasted text
**Decision**: the page uses the same function as the server, so the number is the one of the lesson.

### The limit in Settings
**Decision**: the two numbers move from the service to the domain package. The server counts with them, and Settings shows
them. **Rejected**: the numbers written a second time in the page.

### Reading without the sentences of the Library
**Seen**: when a lesson could not load, Reading showed the sentences that the side panel had loaded before. With one
click there is no such moment any more.
**Decision**: this goes away. The reason and "Try again" stay.
