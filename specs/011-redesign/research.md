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
