# Feature Specification: The End of a Round After a Known Word

**Created**: 2027-01-02 | **Status**: Live since 2027-01-02, tested by the owner. Accepted on 2027-01-02

**Input**: a fault that was found while the spec of [Undo a rating](../046-undo-a-rating/spec.md) was written. A small fix without a phase number, so there is only
this file.

## Choices of the owner

Decided on 2027-01-02.

| | Question | Decided |
|---|---|---|
| A | After a known word, a round can open again behind its end page, when another card becomes due. Must that stop? | **Yes, as advised.** The end page stays, and the new card comes with "1 more word". Then each round has one end, at the right time |
| B | A round can also end because its last card was rated or deleted in another tab. Then the end is not saved either. Fix it here too? | **Yes, here too.** The advice was no. It needs a request of its own, because no action can carry the end |

## The problem

When the last card of a round gets "I know this word", the page says "Two words done.", but the end of the round is not saved. The same happens when the last card was rated or
deleted in another tab, or is gone when the cards are loaded again. Tests on the real server show it.

**What the learner notices is small: only the words in "Make a lesson from these words".** Sona takes at most 6 words: first the ones of the last round, then older
ones. Without the end, it takes the round before for a part of this one, and its hard words come first.

An example with invented words: a round of five words, all "Again". Then a round with four "Good", and its last card is known.

| | Words of this round in the lesson | Older words |
|---|---|---|
| Now | 1 of 4 | 5 |
| After the fix | 4 of 4 | 2 |

So older words are still there after the fix, when the round has fewer than six. That is how the list works, and it stays.

**The study day is not lost.** Each saved rating makes its day by itself. Nothing else reads the saved rounds.

## What was found in the code

| | Found | So |
|---|---|---|
| 1 | The end makes a study day for its date. With a last rating before midnight and the known word after it, a day without a rating would come, and it would never go away | The end gets the time of the last rating (FR-003) |
| 2 | A round that lost a card by "I know this word" can open again after its end page. It happens when a card becomes due in this moment, or when Sona comes back after 5 minutes. **This happens now too, after a rating: the same round then has two ends** | Choice A (FR-007) |
| 3 | A waiting card cannot open the round again. Cards wait only when 50 new ones are due, and then the known word is not the last card | Nothing to do |
| 4 | "I know this word" and its Undo are saved in several steps | One step (FR-002) |

## The fix

### Saving

- **FR-001**: When a round has at least one rating, and "I know this word" takes its last card, the end of the round MUST be saved. Its number of cards is the rated ones,
  without the known ones, like "Two words done."
- **FR-002**: The known word, its card and the end MUST be saved in one step, or nothing is. The same for Undo.
- **FR-003**: The end MUST have the time of the last rating since the start of the round. So a known word never makes a study day. When there is no such rating, for example
  because its card was deleted, no end is saved.
- **FR-004**: A round without a rating MUST save no end and no study day, as now. This is the page "No words to review now.", also with only one card.
- **FR-005**: A round MUST have at most one end. A new end with the same start takes the place of the old one. So the same request twice, or a lost answer and a second tap,
  leaves one end.

### A last card that is gone (choice B)

- **FR-011**: When a round with at least one rating is over and no action saved its end, the page MUST send the end by itself, once. FR-003 to FR-005 hold here too.
- **FR-012**: The learner sees nothing of it: no text, no waiting, and no error when it fails. Then the end is missing, as now.
- **FR-013**: It MUST NOT be sent while a rating, a known word or Undo is on its way: that action decides.

### Undo

- **FR-006**: Undo on the end page MUST take back the saved end, and no other one, in one step with the rest. This holds for a known word, and for a rating when the end was sent by the
  page (FR-011). When that request is still on its way, Undo waits for it. Then the card is rated or marked again, and the end is there once.
  After Undo and "Stop for now" there is no end, as for each round that is stopped.

### The page

- **FR-007** (choice A): After its end, a round MUST NOT open again by itself, after a known word and after a rating. Only Undo opens it. A card that becomes due later is counted in
  "1 more word". The page "No words to review now." is different: a new card still shows there at once, as now.
- **FR-008**: Nothing else on the page changes: no text, no place, no colour.

### Old pages and the way back

- **FR-009**: The new fields are optional. A page from before the fix works with the new server as before, without the end. "I know this word" in Reading sends no round.
- **FR-010**: The version before MUST open and use the new data. A saved end looks the same as now.

**How**: the page sends the start and the number of cards with "I know this word", as it does with the last rating. For FR-011 there is a new request, `review/endRound`. Both
answer with the id of the saved end, and Undo sends this id back.

## Limits that stay

- **After the way back, a page that is still open** sends a field that the version before does not know. "I know this word" on the last card then says that it did not work, and so does its Undo.
  Ratings and "Stop for now" work. After a reload all is good.
- **A page from before the fix, and the version before** do not send the end of FR-011, as now.
- **Rounds that already lost their end** do not get one. The next round with an end makes it right.

## Not in this fix

- "Undo" after "I know this word" can leave 51 new cards.
- "Stop for now" saves no end. That is on purpose.

## Data

No migration. No new table, no new column, no change of old rows. No paid request. The review load stays the same: no card is added, and no date changes.

## Tests, written first

Only invented words.

1. **The fault**: two ratings and a known word, on the real server with the real page. It fails now: no end is saved.
2. **Undo**: the end is gone, and an older one stays. Then a rating, or a known word again: the end is there once. Undo and "Stop for now": no end.
3. **One step**: an error at each place of saving and of Undo leaves all as it was.
4. **No rating**: all cards known, or one card only. No end, no study day.
5. **Twice**: the same request two times, a lost answer and a second tap, a lost answer and then a rating. One end.
6. **Opens again**: a card becomes due at the end, after a known word and after a rating, and after a return of 5 minutes. The end page stays, one end.
7. **Midnight**: no new day, the end has the date of the rating, and "Make a lesson from these words" finds the right round.
8. **The last card is gone**: rated, deleted, or not in the new list, and a card that is gone while Edit card is open. One end. Undo of the rating before it takes the end back. An error of this
   request shows nothing.
9. **Old page and wrong fields**: without the new fields all is as now. Wrong fields are refused.

`DESIGN.md` gets one sentence for FR-007, in the same change.

## Checks by hand

- All tests, the type check and the builds.
- A real browser on a local copy with invented cards, at 1440 px and at 390 x 844 px: the last card known, Undo, a rating, and the saved rounds in the local database. Then the words in
  "From your cards". Nothing paid is started.
- The real code of the version before on the new data.
- The owner, after the deploy: mark the last card of a round as known, and look at "Make a lesson from these words".

## Steps with their own yes

1. **[YES]** This spec, with the choices A and B.
2. **[YES]** The commit of the code, with `DESIGN.md`.
3. **[YES]** The deploy.

## Checked after the code

- The new tests failed first: 28 of 34 on the old code. Now all 3184 tests in 223 files pass, with the type check and the builds.
- **Edge without a window, the built app, invented cards, at 1440 x 900 and 390 x 844 px**: the last card known, Undo, a rating, and a card that becomes due at the end. The local database has
  one end for each round. In "From your cards" all four words of the round are there. The last card rated in another tab: one end.
- **The real code of the version before on the new data**: it opens, rates, takes back, and shows the right words. Then the new version again. The first limit above was seen too: nothing is
  saved then, and the page can go on.
- **The owner, on the live site on 2027-01-02**: "Good".
