# Feature Specification: Double Tap, Back and Edit Card on a Phone

**Created**: 2027-01-01 | **Status**: Built, not live yet. The owner said yes to the spec on 2027-01-01, with the advice for A, B and C

**Input**: points 1, 3 and 4 of the review of Today and Cards on a phone. The owner chose them on 2027-01-01. A small fix without a phase number, so there is
only this file. Undo for a rating is point 2, and comes later as Phase 24.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | How long does a second tap at the same place do nothing? | **0.7 seconds.** The wrong ratings in the review came from second taps up to 0.7 seconds later. To read a meaning and choose takes longer | 0.5 seconds, the usual time of a double click. A slow second tap then still rates the card |
| B | The round is over, and you open "Continue" (the lesson), "Make a lesson from these words", or the Library in the menu. Where does Back go? | **To Today.** The round is over, so it is not a place to come back to | To the end page again. Sona must then remember a round that is over, and that is more work |
| C | "Cancel" in Edit card also drops new text without a question, on the Mac too. Must it ask? | **Yes, the same question as the arrow.** Without new text it closes at once, as now. "Discard" in Edit lesson asks too | No. "Cancel" stays as it is, and only the arrow and Back ask |

## The problem

Tried on a copy of the app with invented cards, with touch in Chrome, at 390 x 844 px.

1. **Double tap.** The ratings stand in the place of "Show the meaning".
   - A double tap on "Show the meaning" rates the card, also when the second tap comes 0.7 seconds later.
   - A double tap on "I know this word" also marks the next card as known.
   - A double tap on a rating opens the answer of the next card.
   - **New: after the last card of a round, the end page comes under the finger.** A double tap on the last "Good" opens the Library from the menu, at all three
     phone sizes. A double tap on "I know this word" on the last card hits "Undo" at 390 x 844 px, so the word is not known after all. At 375 x 667 and
     320 x 640 px it opens the lesson.
2. **Back after a round.** After "Stop for now", Back opens the round again. This is the same in Cards, "Listen and build" and "Build from meaning". After
   "Continue" on the end page of Cards, Back starts a new round.
3. **Edit card.** The arrow at the top drops new text without a question. Back in the form leaves the whole round, also without new text.

## The fix

### Double tap

- **FR-001**: After the card, its side, or the round changes, or Edit card opens or closes, a second tap at the same place MUST do nothing for 0.7 seconds
  (choice A). "The same place" is less than 100 px from the tap that made the change. Android uses the same distance for a double tap.
- **FR-002**: This MUST hold for whatever comes under the finger: the ratings, "Show the meaning", "I know this word", "Undo", each button of the end page, and
  the menu.
- **FR-003**: A tap at another place MUST work at once, for example on "Stop for now" or on the voice.
- **FR-004**: The keys MUST NOT get slower. Space and then 3 works at once. Enter or space on a button with the focus works at once too.
- **FR-005**: Nothing turns grey, moves or says something. The time starts when the new card is there, not at the tap, so a slow network changes nothing. A tap that
  does nothing does not start the time again.

The same rule works for a mouse, because a double click has the same problem.

### Back after a round

- **FR-006**: "Stop for now", "Done for today" and "Back to Today" MUST open Today, and Back MUST NOT open that round after it. This holds for all three kinds of
  practice.
- **FR-007**: From the end page of any round, every other page MUST take the place of the round in the history (choice B).
- **FR-008**: A lesson that is opened from a line in an open round of "Listen and build" or "Build from meaning" stays as now: Back goes to the same line, because
  that round waits.

| The round was opened from | "Stop for now" opens | Then Back opens |
|---|---|---|
| Today | Today, one step back. There is no second Today in the history | The page before Today |
| "Review 5 words" in "From your cards" | Today, in the place of the round | "From your cards" |
| Its address, or a bookmark | Today, in the place of the round | What was there before Sona |

Forward from Today can still open a round. That is a choice of the learner, and the app on a phone has no such button.

**How**: each step in the history also remembers the address before it, so Sona knows if one step back is Today. A refresh keeps this. Without it, for example after
a login, Today takes the place of the round.

### Edit card

- **FR-009**: The form MUST be its own step in the history. Back closes the form, and the round stays open at the same card with its answer.
- **FR-010**: With new text, the arrow and "Cancel" (choice C) MUST ask "Leave without saving?" with "Keep editing" and "Discard changes", as "Stop for now" does
  there. Back MUST ask with "Keep editing" and "Leave", as on every page. There are no new words.
- **FR-011**: Without new text, all three MUST close the form at once.
- **FR-012**: After "Save card", the arrow, "Cancel" and Back, the next Back MUST leave the round. No empty step stays.
- **FR-013**: Forward to a form that is closed MUST change nothing. A refresh in the form MUST open the round without the form, as now.
- **FR-014**: "Stop for now" above the form, from 641 px, MUST ask as now. "Discard changes" then opens Today, without a second question.
- **FR-015**: A card that is gone MUST keep its form open, so the text can be copied. The next card opens after the arrow, "Cancel" or Back.
- **FR-016**: When the login ended, the form MUST stay open with its message, as now. After "Discard changes" the login page opens.

## Not in this fix

- The other points of the review, and Undo for a rating.
- A double tap in "Listen and build" and "Build from meaning", and on Today.

## Data

No change of the database, no change of a server answer, no paid request, no new drawing. The review load stays the same. The way back is the version before. It
can read a history of the new version: the extra marks mean nothing to it.

## Tests, written first

Only invented words and lines.

1. **Double tap**: on "Show the meaning", on a rating, on "I know this word", on both of them for the last card, and on "5 more words". Just before and just after 0.7 seconds. At
   another place at once. Space and then 3 at once, and Enter on a button at once.
2. **Back after a round**: each row of the table, for all three kinds of practice, after "Stop for now" and from the end page. Each way out of the end page. After a
   refresh in the round. Two quick taps on "Stop for now" go only one step back.
3. **Edit card**: Back, the arrow and "Cancel", with and without new text, and "Keep editing". After each: one Back leaves the round. After "Save card" too. Forward,
   a refresh, a card that is gone, a login that ended, and "Stop for now" above the form.
4. The old tests of the addresses and of Edit lesson stay as they are.

`DESIGN.md` gets these rules in the same change: in Review, in Edit card, and where it says what Back and the keys do.

## Checks by hand

- A real browser with touch at 390 x 844, 375 x 667 and 320 x 640 px: double taps from 0.09 to 0.7 seconds on all places, and rating quickly on purpose. At 1440 px
  with a mouse and keys.
- All tests, the type check and the builds.
- The owner, after the deploy, in the app on the phone (Android): double tap, the Back button after all three kinds of practice, and Edit card with new text.

## Steps with their own yes

1. **[YES]** This spec, with the choices A, B and C.
2. **[YES]** The code, with `DESIGN.md` in the same change.
3. **[YES]** The commit.
4. **[ ]** The deploy.

## Checked after the code

- The new tests failed first: 37 of 47 on the old code. Now all 2971 tests in 216 files pass, with the type check and the builds. The last full run had a time
  limit of 30 seconds for each test, because other programs kept the computer busy. With the normal 5 seconds, two other tests failed in each run, and each of them passes in
  another run.
- **Chrome with touch at 390 x 844, 375 x 667 and 320 x 640 px, on a test server with invented cards**: double taps of 0.09 to 0.7 seconds, also on the last card and on
  "5 more words". A quick rating at another place works. The double taps on cards in the middle of a round ran on a processor made four times slower.
- **The same sizes and 1440 px**: "Stop for now" and Back in all three kinds of practice, from Today and by address, also after a refresh. Edit card with the arrow,
  "Cancel", Back, "Save card", Forward and a refresh. At 1440 px also a double click, and space and numbers at once.
- Old tests pressed all buttons at the same place without a pause, so they looked like double taps. Their clicks now have a place of their own. Where they press "Cancel" with
  new text, they now answer the question.
