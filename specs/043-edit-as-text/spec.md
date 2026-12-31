# Feature Specification: Edit as Text

**Created**: 2027-01-01 | **Status**: The owner accepted this spec on 2027-01-01 ("Yes, start the code"), with the advice for the open question

**Input**: Phase 23. The owner wrote on 2027-01-01: "During editing a lesson, we should be able to edit it in a plain text, just like when we create a new lesson. This way, it gives me more flexibility on breaking words, adding text, even replacing the whole content with a more structured sentences. Because today, it's quite a hard work to edit one by one."

## Why

In Edit lesson each line has its own field. To cut one long line in three, the owner corrects the line, adds two lines and types their text again. And each corrected line loses its cards, with all their dates.

**The result**: the owner opens an old song, presses Enter in the middle of three long lines, and saves once. The song has three more lines. The cards from these lines are still there, with their dates. All other lines keep their voice and their meaning, and nothing is paid.

## Decided by the owner (2027-01-01)

| | Question | Decided |
|---|---|---|
| A | Does the text take the place of the list? | No. Both stay, with a switch "Text / List". It opens with Text the first time, later with the one used last on this device |
| B | A line with a card is cut or corrected | The card stays, with its dates, when its word is still there. The list has the same rule |
| C | How is a text that is no song cut? | One row is one sentence, always. For a new row with more sentences there is a button "Cut into sentences" |

**Not in this phase**: old versions of a lesson, a change of the title or the kind by itself, text from Claude, a change of "Add a lesson".

## The open question

**The owner took the advice on 2027-01-01.**

| | Question | Advice | Other way |
|---|---|---|---|
| 1 | You delete a line with the card 우산. The word 우산 also stands in another line that you did not touch. What happens to the card? | **It goes to that line and keeps its dates.** The goal is that nothing is lost that is still there. Then the question comes only when a word is really gone from the lesson | The card is lost, after the question, as the plan says |

## The drawings

The owner said yes to them on 2027-01-01 ("Yes, it is OK"). They are in the design guide, in `planned/edit-as-text.md`, light and dark. **The guide decides where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

## What the plan did not say

The plan was compared with the code, and the comparing of lines was tried outside the repo with invented lines. The plan fits. These points were missing:

| | Found | So |
|---|---|---|
| 1 | A line that is moved **and** corrected in the same save has its new row at another place. By the plan its card is lost, and the question would say "Its word is not in the new lines", which is not true | A card looks in the whole new text, not only at its old place (FR-018) |
| 2 | A line that is written new from the first to the last letter has nothing in common with the old one. In the list it says "Edited" today. By the plan it would say "New", and one deleted | When one old line and one new row stand alone between two lines that stay, they belong together (FR-006) |
| 3 | Claude can write the texts of the cards while the owner saves a cut line. Its answer still has the translation of the old sentence. Until now that card was deleted, so nothing went wrong | Such a translation is not saved (FR-021) |
| 4 | The saved place has a time inside the clip. A cut line has another clip, so it would start in the middle | A changed line starts at its beginning (FR-011) |
| 5 | A line that is emptied in the list is saved as an empty line today | An empty line is not saved. It counts as deleted (FR-004) |
| 6 | Enter in a line of the list puts a line break inside the line today | Enter cuts the line in the list too (FR-005) |
| 7 | A new first line of a paragraph looks like "1 space added, 1 removed", but the reader sees the same space | Spaces are counted between the lines that stay (FR-008) |
| 8 | Some programs copy a line break as another sign (U+2028) | It is a line break here too, as in "Paste a song" (FR-003) |

## Words

- **Row**: one row of the text field, up to the next Enter. A long row can go over more rows of the screen. It is still one row.
- **Old line**: a line of the saved lesson.
- **Stays**: the text of the line is the same, and so is its order among the other lines that stay.
- **Moved**: the text is the same, but the line stands at another place.
- **Changed**: the row has another text, but belongs to an old line.
- **Equal**: the same text. Blanks at the ends, double blanks and hidden signs do not count.

## User Scenarios & Testing

### User Story 1 - Edit the whole lesson as one text (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: a lesson with a voice, meanings, breakdowns and a place is cut, joined, moved and saved. Compare all data before and after, and count the requests.

**Acceptance Scenarios**:

1. **Given** a song with 17 lines and 3 spaces, **When** Edit lesson opens for the first time on this device, **Then** the text field has 17 rows with numbers and 3 empty rows, and "The text is the same as before." stands above "Save changes", which is at 45%.
2. **Given** the cursor in the middle of line 4, **When** the owner presses Enter, **Then** "1 line changed, 1 new. 16 stay as they are." shows, and the numbers 4 and 5 are red.
3. **Given** this change, **When** it is saved, **Then** the lesson has 18 lines, 16 of them have their old id, voice, meaning and breakdown, and no request went to Claude or to the voice.
4. **Given** a line is cut out with the keys and put in at another place, **Then** "1 line moved. 16 stay as they are." shows. After saving, it still has its id, its voice and its meaning.
5. **Given** a wholly new text over the old one, **Then** "12 new lines, 17 deleted. No old line stays." shows. After saving, the title, the level, the source and the kind are as before.
6. **Given** only blanks changed, **Then** "Save changes" stays at 45%.
7. **Given** an empty field, **Then** saving is not possible.
8. **Given** a lesson with 1,000 lines, **When** the owner types, **Then** each letter shows at once.

---

### User Story 2 - The cards go along (Priority: P1)

**Why this priority**: without it, each cut deletes the cards that the owner learns with.

**Independent Test**: lines with cards that have dates and ratings, in both languages, go through each row of the table [What happens to a card](#what-happens-to-a-card).

**Acceptance Scenarios**:

1. **Given** a card from a long line, **When** the line is cut and saved, **Then** no question comes. The card shows the new, shorter line with its word marked. Its dates, ratings, meaning and kind are the same.
2. **Given** this card, **When** the owner has opened "Meaning" in the lesson later, **Then** the card shows the new meaning of its line, without a request.
3. **Given** the word 우산 is gone from the whole text, **When** the owner taps "Save changes", **Then** "1 card will be lost: 우산. Its word is not in the new lines." comes, with "Save anyway" and "Go back".
4. **Given** 24 such cards, **Then** the question names the first 12, then "and 12 more".
5. **Given** the same change in the list, **Then** the cards and the question are the same.
6. **Given** a lesson from the cards, **When** a line with a red word is cut, **Then** the word is still red in the piece that has it.

---

### User Story 3 - Text and list (Priority: P1)

**Independent Test**: the same change in both views, and a switch in the middle.

**Acceptance Scenarios**:

1. **Given** changes that are not saved, **When** the owner switches to the list and back, **Then** all lines, spaces and changes are there.
2. **Given** the cursor in line 9, **When** the owner switches, **Then** line 9 is in view, and the cursor is in it.
3. **Given** the list was used last on this device, **When** Edit lesson opens again, **Then** it opens with the list. On another device nothing changes.
4. **Given** the same change once in the text and once in the list, **Then** the text about the changes and the saved lesson are the same.

---

### User Story 4 - Cut into sentences (Priority: P2)

**Independent Test**: pasted rows with more sentences, in a text and in a song.

**Acceptance Scenarios**:

1. **Given** a text where the owner pastes one row with 3 sentences, **Then** "Line 4 has 3 sentences." and "Cut into sentences" show.
2. **When** the owner taps it, **Then** the field has 3 rows in the place of this one, "Line 4 is now 3 lines." shows with "Undo", and nothing is saved.
3. **When** the owner taps "Undo", or presses Ctrl+Z, **Then** the one row is back.
4. **Given** the owner saves without a cut, **Then** the row is one line.
5. **Given** a song, **Then** there is no such button.

---

### User Story 5 - Nothing is lost by accident (Priority: P1)

**Independent Test**: two tabs, a page from before the update, and the version before.

**Acceptance Scenarios**:

1. **Given** two tabs with the same lesson, **When** the first one saves and then the second one, **Then** the second one is refused: "This lesson was changed in another tab. Copy your new text, then reload the page." The text stays in the field.
2. **Given** a page from before the update, **When** it corrects a line with a card, **Then** the card goes along too.
3. **Given** a lesson that was saved as text, **When** the version before opens it, **Then** it can read, edit and review it.

## What happens to a card

| Case | The card |
|---|---|
| Its line stays or moved | No change |
| Its line is cut, joined or corrected, and one piece has the word | It goes to this piece |
| Its line is cut, and two pieces have the word | It goes to the piece that is most like the old line, and in a tie to the first |
| Its line is deleted, and an equal line stands a second time (a chorus) | It goes to that line. Its sentence and its translation stay |
| Its line is deleted, and another line has the word | It goes to that line (question 1) |
| Its word is nowhere in the text | It is deleted, after the question |
| The word is written in another way: 비가와요, then 비가 와요 | It is deleted, after the question |

**A line has the word** when one of its words is the word of the card, or starts with it: 우산 in 우산을. The second way needs at least two syllables, because one syllable such as 이 starts many words.

## Requirements

### The text and its rows

- **FR-001**: The field shows one row for each line and one empty row for each space. An old line with a line break inside shows as one row.
- **FR-002**: The saved text of an old line is never written again when its row is equal. So a line that nobody touched keeps each letter, blank and hidden sign.
- **FR-003**: A new or changed row is saved without blanks at its ends, double blanks and hidden signs, as a song line is today. A line break is each one that "Paste a song" knows. One or more empty rows make one space, none before the first and none after the last line.
- **FR-004**: An empty line is not saved, in both views. An old line that was emptied is deleted. Without any line, saving is not possible.
- **FR-005**: One row is one line, in both views. Enter in a line of the list cuts it, and a pasted text with more rows becomes more lines.

### Finding the same lines

- **FR-006**: Sona compares the old lines with the rows, in this order:
  1. Equal rows in the same order: they **stay**. Sona finds the most lines that can stay.
  2. Equal rows that are left over: they **moved**. Lines with the same text are taken in their order.
  3. The rest, between two lines that stay. An old line and a row belong together when at least half of the shorter one stands in the other one, counted in pairs of letters without blanks. The first such row is the **changed** one. One old line and one row that are alone there always belong together.
  4. All other rows are **new**. All other old lines are **deleted**.
- **FR-007**: A line that stays, moved or changed keeps its id. The page and the server use the same function, so the numbers on the page are what is saved. The server compares with its own lines.
- **FR-008**: Spaces are counted between two lines that stay. A space that goes away with a deleted paragraph does not count, as in [039](../039-paragraphs/spec.md). When no old line stays, nothing is said about spaces.

### Saving

- **FR-009**: The page sends all rows, and all is saved in one step, or nothing.
- **FR-010**: Saving sends no request to Claude and none to the voice.
- **FR-011**: The saved place stays at its line, also when it moved. For a cut line it is the first piece. A changed line starts at its beginning. When the line is gone, the place goes to the next old line, as today. When no old line is left, the lesson opens at line 1.
- **FR-012**: "finished" does not change. The date of the last reading does not change.
- **FR-013**: A line that stays or moved keeps its voice, meanings, breakdowns, prepared exercises, times from a subtitle file, and its count of heard words. A changed line keeps its count of heard words and its time. The rest is made again only when the owner asks for it. A new line has none of it.
- **FR-014**: A waiting round of "Listen and build" loses changed and deleted lines and keeps moved ones, as in [042](../042-listen-and-build-waits/spec.md). A waiting round of "Build from meaning" keeps a changed line with its old text and loses a deleted one, as in [036](../036-round-waits/spec.md).
- **FR-015**: The title, the level, the source and the kind of the lesson change only when the owner changes them. The search and "You have this text already" know the new text.

### The cards

- **FR-016**: All rows of the table [What happens to a card](#what-happens-to-a-card), for each card of the lesson: also for one that waits, and one that the owner knows.
- **FR-017**: A card that goes to a line with another text gets the new sentence, its line and its key. Its old sentence translation goes away in both languages. All else stays: the word, its meaning, its kind, the grammar, the way to say it, the dates and the ratings.
- **FR-018**: The card can go to each line of the new text that has its word.
- **FR-019**: The question comes only when a card is lost. The server gives the lost words with their number, and the text is the one of the drawing: at most 12 words, then "and 12 more". "Go back" changes nothing. A page from before the update gets the same text.
- **FR-020**: A card without a sentence translation shows the one of its line, in the language of the card's texts, when the lesson has it for the same Korean. It is free, and nothing is written.
- **FR-021**: A translation that was asked for another sentence than the card has now is not saved on the card.
- **FR-022**: In a lesson from the cards, a red word goes to each new or changed row at its old place that has it, by the same rule for "has the word".

### The page

- **FR-023**: The switch, the row above the text, the field, the numbers, the red marks, the texts about the changes, the question and the bar at the bottom are those of the drawing.
- **FR-024**: The choice between Text and List is saved only on the device. The first time it is Text.
- **FR-025**: A switch keeps all changes. The same line stays in view. The cursor goes along when it was in the text or in the list. If not, no keyboard opens on a phone.
- **FR-026**: "Cut into sentences" shows only in the text field, only when the lesson is no song, and only for new and changed rows. It cuts as "Paste Korean text" does. One tap cuts all of them. Ctrl+Z and "Undo" take it back in one step.
- **FR-027**: Typing Korean works as in each other field. While a letter is not finished, Sona writes nothing into the field. The numbers, the red marks and the changes are drawn beside it, and never touch its text or its cursor.
- **FR-028**: On a phone, the page above the open keyboard is only as high as the free room, so the bar at the bottom is in view. This holds for each page of the app.
- **FR-029**: "Leave without saving?", a login that ended, and an error work as today, in both views.

### Old pages and the way back

- **FR-030**: A page from before the update sends its steps for each line. The server still knows them, and FR-016 to FR-019 hold for them too.
- **FR-031**: The save is refused when the title, the level, the lines or the spaces are different from what the page saw at the start.
- **FR-032**: No table and no column is new. The version before opens all data.

### Key Entities

- **Line** (`content_blocks`): no change of its form.
- **Card** (`review_cards`): can now move to another line of the same lesson.

## Not in the drawings

These small things are chosen here. The designer gets them after the code:

| What | Chosen |
|---|---|
| Lines that moved, together with other changes | "3 lines changed, 2 new, 1 deleted, 1 moved. 1 space added. 11 stay as they are." |
| Lines changed, and none stays as it is | The last sentence is left out |
| The name of the field for a screen reader | "Text of the lesson" |
| When the bar at the bottom gets low | Up to 640 px wide and less than 500 px high. The app does not ask if there is a keyboard, so a very low window looks the same |
| An error in the low bar | It stands in the place of the text about the changes |

## Limits that stay

- **A switch forgets the steps of Ctrl+Z.** The text is there, but steps from before the switch cannot be taken back.
- **A card keeps its explanation.** "Edit card" can change it when it speaks about the old sentence.
- **An open round of cards on another device** shows the old sentence until the next round. The voice already reads the new one. A rating works, and does not bring the old sentence back.
- **A lesson with more than about 300,000 letters** cannot be saved: the server takes 2 MB at once, and the page sends the old and the new text. Its text stays in the field.
- **An old line that has only signs that nobody can see** has no row. It goes away with the next save.

## Risks: nobody has tested these yet

| Risk | How it is tested |
|---|---|
| **The owner's Android phone with the open keyboard.** The bar must stand above it, and the cursor in view | First in Edge in a low window (SC-005, SC-007). This does not show the real keyboard. Then the owner on the phone, after the deploy, also on the login page, Edit card, the search and "Add a lesson" |
| **Korean with a real keyboard**, while the red marks and the comparing run. A letter can be lost or doubled | A test sends the events of an unfinished letter and looks that nothing writes into the field. Then by hand in Edge with the Korean keyboard of the Mac, in the middle of a long line, and with Enter in an unfinished letter. Then the owner on the phone |
| **The speed in a lesson with many hundreds of lines.** The drawing alone took less than 4 ms for one letter, the comparing alone 0.4 ms with 1,000 lines. Both together in Sona are not measured | The built page with 400 and 1,000 lines: one letter with one change, with all lines changed, and after a whole new text (SC-003). Also with the browser made 4 times slower, as a phone |

## Data, source and review load

- **Data**: no new table or column. It stays on the owner's server.
- **Source**: a card always has a line of its own lesson, and shows the text of this line.
- **Review load**: no new card, and no date changes. Fewer cards are deleted than today.
- **Without Claude or the voice**: all of this works. Nothing in this phase is paid.

## Success Criteria

- **SC-001**: Three long lines cut, one line moved: all lines that were not touched have the same data, letter for letter. All cards are there with the same dates. 0 requests.
- **SC-002**: For each invented change of the tests, the numbers on the page and the saved lesson are the same, and Text and List give the same lesson.
- **SC-003**: With 1,000 lines, one letter is on the screen in less than 50 ms, in the built page on the Mac.
- **SC-004**: The sizes in a real browser are those of the drawing, plus or minus 1 px, at 320, 390, 768, 1200 and 1440 px, light and dark. Each number stands at the first row of its line.
- **SC-005**: At 360 x 380 px, as with an open keyboard, the cursor and "Save changes" are both in view. At 320 px too.
- **SC-006**: The version before opens, edits and reviews a lesson that was saved as text, in a test with its real code.
- **SC-007**: The login page, Edit card, the search and "Add a lesson" can be used at 390 x 400 px.

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All of the above, only with invented lines |
| Sona session, in a real browser | Both views at 5 widths, light and dark, also low windows, with pictures for the owner |
| The owner, after the deploy | In an old song with a card in a long line: cut three long lines, move one line, save. Look at the card in a round. Paste a whole new text over another lesson. On the phone: type Korean with the keyboard, and see if the bar stands above it |
