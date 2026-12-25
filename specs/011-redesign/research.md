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
