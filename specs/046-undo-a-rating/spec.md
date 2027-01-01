# Feature Specification: Undo a Rating

**Created**: 2027-01-01 | **Status**: Live since 2027-01-01, tested by the owner. Accepted on 2027-01-01, with the advice for all three questions

**Input**: Phase 24. A wrong tap on a rating cannot be taken back today. The owner chose this point from a review of the cards on a phone.

## Why

The four ratings stand side by side, and on a phone the thumb often hits the wrong one. "Easy" in the place of "Again" sends a word away for many days, and nothing can bring it back.

**The result**: the owner taps "Hard" but wanted "Good". A tap on "Undo", and the same card is there again. "Good" gives it the same next date as if the wrong tap never happened.

## Decided by the owner (2027-01-01)

| | Question | Decided |
|---|---|---|
| A | How long does Undo work? | Until the next card is rated or the round is left |
| B | Where does the line stand on a phone at the end of a round? | Directly under the study day |

**Not in this phase**: older ratings, and an undo in "Listen and build" or "Build from meaning".

## The three questions

**The owner took the advice for all three on 2027-01-01** ("Accept all, start").

| | Question | Advice, taken | Other way |
|---|---|---|---|
| 1 | The answer of the next card is already open, and then the owner taps "Undo". The drawing does not show this case. What is on the screen? | **The card of the wrong rating comes at once, with its answer closed.** The other card comes after it, closed too. The same after "I know this word", because it is the same button. Today the open card stays there, and the word comes after it: the tap then seems to do nothing | The open card stays, as today after "I know this word" |
| 2 | The first rating of a new card gives its place to a waiting card. After Undo there are 51 new cards, and the limit is 50. What happens? | **The card that started last waits again.** So there are never more than 50 because of this Undo, and its turn comes back at the next free place | It stays, and there are 51 until two new cards are rated |
| 3 | The card was rated again on another device, so Undo is refused. The drawing says "the reason", but not its words | **"This card was reviewed again."** The two other reasons have words already: "This card is not there any more." and "You know this word." | Other words |

## The drawings

The owner said yes to them on 2027-01-01 ("Yes, both are OK"). They are in the design guide, in `planned/undo-a-rating.md`, light and dark. **The guide decides where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

## What the plan did not say

The plan was compared with the code, and the numbers of 53 invented cards were tried outside the repo. The plan fits. These points were missing:

| | Found | So |
|---|---|---|
| 1 | The answer of an Undo can get lost on its way. The server has done it, the page says it did not work, and the second tap finds no rating any more | The server remembers that it was taken back, and says yes again (FR-009) |
| 2 | The last rating and the end of the round are saved in two steps today. Between them, one can be there without the other | They are one step (FR-002) |
| 3 | To know if "this rating made the study day", looking at other ratings is not enough: a card, with its ratings, can be deleted on the same day | The day counts its ratings. A deleted card does not count down (FR-006) |
| 4 | The server from before answers an unknown request with "This address does not exist in Sona." The page would show that text | Only a real reason of Undo shows. Else "Undo did not work." (FR-018) |
| 5 | "Save card" in Edit card of the next card clears the line today | It stays, because no card was rated (FR-012) |
| 6 | "5 more words" can be tapped while Undo is on its way. A new round would start with the old one half taken back | It does nothing in this moment (FR-014) |
| 7 | While Undo after "I know this word" works, the button "I know this word" of the next card says "Saving..." | Undo has its own state, and this button does not change (FR-014) |
| 8 | When the only card is marked as known, the page says "No words to review now.". It has no study day, and no drawing | On a phone the line stands under the soft text there (FR-016) |

## User Scenarios & Testing

### User Story 1 - Take back a rating in a round (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: rate a card, undo, and compare all numbers with before. Rate it again, and compare with a card that never had the wrong rating.

**Acceptance Scenarios**:

1. **Given** card 2 of 5 is 빵, **When** the owner rates it, **Then** card 3 shows, with "빵 comes back in 3 days." and "Undo".
2. **When** the owner taps "Undo", **Then** 빵 is there with its answer closed, the page says "2 of 5", the line is gone, and the focus is on "Show the meaning".
3. **When** the owner rates it again, **Then** its next date is the same as without the wrong tap.
4. **Given** the rating was "Again", and the card is due again after a minute, **When** the owner taps "Undo", **Then** the card is in the round once, not twice.
5. **Given** the next card is rated, **Then** "Undo" belongs to that card. The one before cannot be taken back.
6. **Given** the sentence or the meaning of the card was changed after the rating, **When** the owner taps "Undo", **Then** the new text stays.

---

### User Story 2 - Take back the last rating of a round (Priority: P1)

**Independent Test**: a round of five, Undo on the end page, and a new rating. Compare the saved rounds.

**Acceptance Scenarios**:

1. **Given** the end page "Five words done.", **When** the owner taps "Undo", **Then** the round is open again at "5 of 5", with four red squares and one yellow square.
2. **Given** this, **Then** the saved end of the round is gone. After the new rating it is there once.
3. **Given** the owner leaves the round now with "Stop for now", **Then** four ratings are saved and no end, as for each round that is stopped.
4. **Given** a phone, **Then** the line stands under the study day, and "Undo" is visible without scrolling, also at 320 x 640 px.
5. **Given** "5 more words", **Then** the new round starts, and the line is gone.

---

### User Story 3 - "I know this word" has the same line (Priority: P2)

**Acceptance Scenarios**:

1. **Given** 1440 px, **When** the owner taps "I know this word", **Then** "Undo" stands 14 px beside "You know 빵. It does not come back."
2. **Given** a rating and then "I know this word", **Then** the line and "Undo" are only for the known word.
3. **Given** "I know this word" on the last card, on a phone, **Then** the line stands under the study day.

---

### User Story 4 - Nothing breaks when it does not work (Priority: P1)

**Acceptance Scenarios**:

1. **Given** the server has a problem, **When** the owner taps "Undo", **Then** "Undo did not work." and "Try again." stand there, and "Undo" stays. The line before stays until this answer comes, and nothing jumps.
2. **Given** the card was rated again, deleted or marked as known on another device, **Then** the reason stands there without "Undo", and nothing was changed.
3. **Given** the same request comes twice, **Then** the second one changes nothing and says yes too.
4. **Given** a page from before the update, **Then** it rates as before, without "Undo".
5. **Given** a new page and the server from before, **Then** a rating works, and an "Undo" that is still there says "Undo did not work."
6. **Given** the version before, **Then** it opens the new data and can rate, also a card that was taken back.

## Requirements

### What the server saves

- **FR-001**: With each rating, the server saves the numbers of the card from before it: state, due date, stability, difficulty, elapsed and scheduled days, reps, lapses and last review. Only for the last rating of each card. The page never sends these numbers.
- **FR-002**: The new numbers, the rating, the numbers from before and the end of the round are saved in one step, or nothing is.

### What Undo does

- **FR-003**: The page sends the card and the id of its rating. All of FR-004 to FR-008 is one step, or nothing.
- **FR-004**: The nine numbers of the card go back. Its texts, its sentence, its line and its kind stay as they are now.
- **FR-005**: The rating is deleted. So the learning step and "Make a lesson from these words" do not know it.
- **FR-006**: Each study day counts its ratings. Undo takes one away, and at 0 the day is deleted. It is the day of the rating, also when Undo comes after midnight. A deleted card takes nothing away. A day from before this phase has no count and always stays.
- **FR-007**: The end of a round that was saved with this rating is deleted, and no other one.
- **FR-008**: When the card is a new one again and there are more than 50 new cards, the new card that started last waits again: one card at most, and never the card of this Undo. It is a card without any rating. (question 2)
- **FR-009**: The same request again changes nothing and gives the same answer.
- **FR-010**: Undo is refused, and nothing changes, when:

| The card | Reason |
|---|---|
| was rated again | "This card was reviewed again." (question 3) |
| is deleted | "This card is not there any more." |
| is marked as known | "You know this word." |

### The round

- **FR-011**: After Undo the card is the next card again with its answer closed, and the number goes back by one. An open answer of another card closes, and that card comes later (question 1). The round has the same size and the same start as before.
- **FR-012**: The line with "Undo" stays until another card is rated or marked as known, or the round is left. Edit card and a rating that was not saved do not take it away. An error stands in its place as long as it shows.
- **FR-013**: Only the last action has an Undo: a rating or a known word, never both.
- **FR-014**: While Undo works, the line, an error about Undo and the button keep their place and colour. A second tap, a rating and "5 more words" do nothing. No other button changes its text.
- **FR-015**: After a refusal (FR-010) the card stays out of this round, and the cards are loaded again.

### The page

- **FR-016**: The place, the sizes, the texts and the colours are those of the drawing. On a phone, on the page "No words to review now.", the line stands directly under the soft text. While "Edit card" is open, "Undo" is disabled, as now.
- **FR-017**: The line is on the page once. Up to 640 px "Undo" is the first button after the title, from 641 px the last one. A screen reader says the line when it comes, and each new error.
- **FR-018**: The reasons of FR-010 and "Sona cannot reach the server." show as they are. All else says "Undo did not work."
- **FR-019**: A double tap does only the first action, as in [045](../045-cards-on-a-phone/spec.md), also after Undo.

### Old pages and the way back

- **FR-020**: A rating of a page from before works as today. A page shows "Undo" only when the server gave an id for the rating.
- **FR-021**: The version before opens the new data. A rating that it saves counts for its day too, and cannot be taken back later.

### Key Entities

- **Last rating of a card** (new): the card, its rating, the saved end of the round if there was one, the nine numbers from before, and if it was taken back.
- **Study day**: gets a count of its ratings.

## Not in the drawings

These small things are chosen here. The designer gets them after the code:

| What | Chosen |
|---|---|
| The place on the page "No words to review now." on a phone | Directly under "Your next words come from what you read." |
| The line above the strip in a round | It stays, as in the app now |
| An error and the line before it | The error stands alone. When it goes away and Undo still works, the line is there again |

## Limits that stay

- **A rating whose answer got lost has no Undo.** The page does not know its id. The second tap says "This card was already reviewed.", as today.
- **A refresh of the page ends the round**, and so the Undo.
- **A lesson that was made from these words stays**, also when a rating is taken back later.

## Seen, not changed

- "Undo" after "I know this word" can leave 51 new cards today. It is the same rule as in question 2, but at another place in the code.
- When the last card of a round is marked as known, the end of the round is not saved. "Make a lesson from these words" can then also have words of the round before.

## Data, source and review load

- **Data**: one new table and one new column, in migration 024. It stays on the owner's server. No old value changes.
- **Source**: no change. A card keeps its line and its sentence.
- **Review load**: no new card. After Undo one card is due again, the one that was due before. There are never more new cards than before the rating, or than the limit.
- **Without Claude or the voice**: all of this works. Nothing in this phase is paid.

## Success Criteria

- **SC-001**: For all four ratings and all four states, with both learning steps: after Undo, the numbers of the card, the ratings, the study days, the saved rounds and the waiting cards are the same as before the rating.
- **SC-002**: A new rating after that gives the same numbers as for a card without the wrong rating.
- **SC-003**: An error in the middle of saving or of Undo leaves the data as it was.
- **SC-004**: The sizes in a real browser are those of the drawing, plus or minus 1 px, at 1440, 768, 390, 375 and 320 px, light and dark. "Undo" ends at 254 px from the top at 390 x 844, 252 px at 375 x 667 and 283 px at 320 x 640.
- **SC-005**: Nothing on the end page moves while Undo works.
- **SC-006**: The version before opens, rates and edits cards on the new data, in a test with its real code. Then the new version again.

## Measured

On 2027-01-01, in Edge, the built page with invented cards. Light and dark have the same places.

| Window | The line at the end starts | "Undo" ends, one row | "Make a lesson ..." before | Now |
|---|---|---|---|---|
| 390 x 844 px | 210.9 | 254.9 | 230.9 | 262.9 |
| 375 x 667 px | 208.6 | 252.6 | 228.6 | 260.6 |
| 320 x 640 px | 238.8 | 282.8 | 258.8 | 290.8 |
| 768 x 1024 px | 935.7, at the bottom | 979.7 | 357.7 | 357.7 |
| 1440 x 900 px | 804, at the bottom | 848 | 531.3 | 531.3 |

- All within 1 px of the drawing. On a phone everything below moves 32 px with one row.
- Two rows are 60 px high, the drawing says about 62. "16 days" after a word of two syllables already needs two rows at 320 px.
- From 641 px: 14 px between the text and "Undo", on the same baseline. At 640 px the line stands under the study day, at 641 px at the bottom. It is there once.
- "Done for today" ends at 758 px at 390 x 844, above the menu.
- While Undo worked, nothing moved and no colour changed, at all five sizes.
- An error is 60 px high on a phone. From 641 px it is 48 px, and a text is 44. So at 1440 px the page above it moves 2 px.
- Nothing scrolls to the side, also with a long word.
- The page from before with the new server, and the new page with the server from before: a whole round works. Without an id of the rating there is no "Undo".

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All of the above, only with invented cards |
| Sona session, in a real browser | In a round and at its end, at 5 sizes, light and dark, with pictures for the owner |
| The owner, after the deploy, on the Mac and the phone | A wrong rating in the middle of a round, and on the last card |
