# Feature Specification: Paragraphs

**Created**: 2026-12-30 | **Status**: Live since 2026-12-30, tested by the owner. The owner accepted this spec on the same day, with the repair of the bin

**Input**: Phase 20. The owner wrote on 2026-12-30: "For article or lyrics, this view is confusing. We need a space the separate between paragraph. Maybe when editing there's an option to add blank line. Also when adding a text for new lesson it automatically detect blank line."

## Why

A long lesson is one block of lines today. Nobody can see where a verse or a paragraph ends. The pasted text had empty lines, but Sona saves only the lines, so the empty ones are lost.

**The result**: the owner pastes a song with empty lines between its verses, and Reading shows each verse as its own block. "17 lines" is still 17 lines. In an old song, the owner adds the spaces by hand and saves once. The voice, the meanings, the breakdowns and the cards stay, and nothing is paid.

## Decided by the owner (2026-12-30)

| | Question | Decided |
|---|---|---|
| A | How does the space look? | Only empty room, about as high as one line. The numbers go on |
| B | Does an article from a web page get spaces? | Yes, at its paragraphs |
| C | How do you add a space? | A second button, "Add a space here", next to "Add a line here". An X takes the space away |
| D | How do the 9 old lessons get their spaces? | By hand |

**Not in this phase**: names such as "chorus", a longer pause of the voice, spaces found by Claude, moving or joining lines. "Listen and build", "Build from meaning", Today and the Library do not change.

## The open question

**The owner took the advice on 2026-12-30: "Yes, with the bin".**

**The first press on a bin in Edit lesson can delete nothing.** This is there today. Line 2 is chosen, and the owner presses the bin of line 5. The buttons under line 2 go away, the bin moves up 44 px before the click is done, and nothing is deleted. The second press works.

| | Question | Advice | Other way |
|---|---|---|---|
| 1 | Is the bin repaired in this phase too? | **Yes.** The X of a space needs the same repair, in the same place. For the bin it is almost no extra work | Only the X works at the first press. The bin stays as it is today |

The X works at the first press in both cases (FR-019).

## The drawings

The owner said yes to them on 2026-12-30. They are in the design guide, in the part "Planned, not built: Paragraphs", light and dark. **The guide decides where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

## What the plan did not say

The plan was compared with the code. Nothing in it is wrong, but these points were missing:

| | Found in the code | So |
|---|---|---|
| 1 | Not only pages from Windows are a problem. Many pages write each line as `<br>` and then a line break in the file. Tried with invented lines: the code sees an empty line after **each** of them, also when the page shows none | For a web page, only what the page itself shows as a paragraph counts, not the line breaks in its file (FR-006) |
| 2 | In a normal text, a line with only blanks does not always cut the text today. Two parts can become one long line | The cut stays as it is. Then the empty line is inside a line, and there is no space (FR-004) |
| 3 | After a way back, the old version can delete the first paragraph. Then the mark stands on line 1 | A mark on line 1 never shows, and the next save removes it (FR-002) |
| 4 | A new line that stays empty is not saved today | When it had the space, the next line gets it (FR-013) |
| 5 | A lesson without squares is copied by the browser itself, and the browser knows nothing of the space | Sona writes the copied text itself when a space is in it (FR-010) |

**Three limits that stay**:

- Some web pages put an empty line after every line when you copy from them. Then Sona makes a space after every line. The count under the field shows it before you save: "17 lines, 16 spaces."
- A web page that writes each paragraph only as a simple box (`<div>`) gets no spaces from "From a web page". The owner adds them by hand.
- A web page that writes each line as a paragraph of its own (`<p>`) gets a space after every line. This way has no text field with a count, so the owner sees it only after saving, and takes the spaces away one by one.

## Words

- **Space**: the empty room between two paragraphs or verses. It is not a line. It has no number, no voice and no meaning.
- **Mark**: what is saved for it: "a new paragraph starts at this line".
- **Empty line**: a line in a pasted text with nothing in it, or only blanks. In a song also one with only hidden signs, as today.

## User Scenarios & Testing

### User Story 1 - A new text keeps its paragraphs (Priority: P1)

**Why this priority**: from now on, each new song and text is right without work.

**Independent Test**: paste invented texts, with and without empty lines, and compare the lines and the marks.

**Acceptance Scenarios**:

1. **Given** a song with 4 verses and one or more empty lines between them, **When** it is saved, **Then** it has the same lines as today and 3 spaces.
2. **Given** the same text in the field, **When** the owner looks under it, **Then** "17 lines, 3 spaces." stands there, and the saved lesson has just as many.
3. **Given** empty lines before the first line and after the last one, **When** it is saved, **Then** they make no space.
4. **Given** a text with line breaks from Windows and no empty line, **When** it is saved, **Then** it has no space.
5. **Given** a web page with three paragraphs, **When** it is added, **Then** it has 2 spaces. A page with only `<br>` after each line has none.
6. **Given** a text that exists already, **When** the owner pastes it with other empty lines, **Then** "You have this text already" shows.

---

### User Story 2 - Reading shows the space (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: a lesson with marks at 320, 390, 768, 1200 and 1440 px, with and without squares, light and dark. Measure the height of the space.

**Acceptance Scenarios**:

1. **Given** a space after line 4, **When** the lesson opens, **Then** the next block starts lower, its first number is 5, and nothing stands in the space.
2. **Given** a voice that plays line 4, **When** it goes on, **Then** line 5 starts as soon as today.
3. **Given** a tap in the space, **Then** nothing happens.
4. **Given** the meaning or the breakdown is open, **Then** the space keeps its height.
5. **Given** marked text over a space, with or without squares, **When** it is copied, **Then** the copied text has an empty line there.

---

### User Story 3 - Add and remove a space by hand (Priority: P1)

**Why this priority**: the 9 old lessons need it.

**Independent Test**: a lesson with a voice, meanings, a breakdown, cards and a place gets two spaces. Compare all data before and after, and count the requests.

**Acceptance Scenarios**:

1. **Given** line 4 is chosen, **When** the owner taps "Add a space here", **Then** "Space" and "New" stand under it, the cursor stays in line 4, and "1 space added." stands above "Save changes".
2. **Given** this space, **When** the owner taps its X, **Then** it is gone, there is no text, and "Save changes" is at 45%.
3. **Given** only spaces changed, **When** the owner saves, **Then** Sona does not ask about cards, and all other data is the same, letter for letter. No request goes to Claude or to the voice.
4. **Given** another line is chosen, **When** the owner presses the X of a space once, **Then** it goes away.
5. **Given** each row of the table [What happens to a space](#what-happens-to-a-space), **When** the owner does it and saves, **Then** the lesson is as the table says.

---

### User Story 4 - Nothing is lost by accident (Priority: P1)

**Independent Test**: requests of an old page, of two tabs, and of the version before.

**Acceptance Scenarios**:

1. **Given** a page that was open before the update, **When** it saves another title, a new line or a deleted line, **Then** the spaces stay, by the same rules as in the table.
2. **Given** two tabs with the same lesson, **When** the first one saves only a space and then the second one saves, **Then** the second one is refused: "This lesson was changed in another tab. Copy your new text, then reload the page."
3. **Given** a lesson with spaces, **When** the version before opens it, changes it and saves, **Then** the new version opens it again with the other spaces still there.

## What happens to a space

| What the owner does in Edit lesson | The space |
|---|---|
| Deletes the first line of a paragraph | It stays. The next line starts the paragraph |
| Deletes a whole paragraph | One space stays, not two |
| Deletes the first lines of the lesson | No space at the top |
| Deletes the last paragraph | The space before it goes too |
| Adds a line after the last line of a paragraph | The new line belongs to this paragraph, above the space |
| Adds a line at the start | No change |
| Changes the text of a line | No change |

A new first line of a paragraph has no direct way. The way round is in the drawing notes. It is rare.

## Requirements

### The data

- **FR-001**: Each line can have the mark "a new paragraph starts here". All lines from before have none. The text and the id of a line never change through it.
- **FR-002**: The first line of a lesson never shows a space, also when the saved data has a mark there. The next save removes such a mark.
- **FR-003**: Lessons from Claude, lessons from the cards and subtitle files get no marks. The owner can add spaces to them by hand.

### New lessons

- **FR-004**: The lines are cut as today, letter for letter, for a song, a text and a web page. When an empty line is inside a line that is not cut there, it makes no space.
- **FR-005**: One or more empty lines make one space. None before the first line and none after the last one. One line break from Windows is one line break.
- **FR-006**: On a web page, a paragraph ends where the page says so: at `</p>`, at two `<br>` one after the other, or where two boxes (`</div>`) end together. Line breaks in the file of the page do not count.
- **FR-007**: The texts under the two fields are those of the drawing. The count of the page and the saved lesson are always the same. Without a space, only "17 lines." stands there.
- **FR-008**: The search for the same text sees no difference when only the empty lines differ.

### Reading

- **FR-009**: The heights are those of the drawing: 52 px with squares and 40 px without, on a phone 45 and 28 px. The space is outside the lines, and a tap there does nothing. The voice, "Next line", the count, the saved place and the exercises do not know the space.
- **FR-010**: Copied text has one empty line at a space, with and without squares. A text without a space in it is copied as today.

### Edit lesson

- **FR-011**: Under the chosen line stand "Add a line here" and "Add a space here", on a phone "Add a line" and "Add a space". For all other lessons "sentence" stands in the place of "line". After the last line there is only the first button, and above line 1 there is none for a space.
- **FR-012**: When the space is there already, its button stays at 45% and does nothing. It does not lose the focus.
- **FR-013**: All rows of the table above. A new line that stays empty gives its space to the next line.
- **FR-014**: After "Add a space", the cursor stays where it is, and on a phone the keyboard stays open. A screen reader says "Space added after line 4."
- **FR-015**: After the X, the line above is the chosen one, and the focus is on its "Add a space". A screen reader says "Space removed." The name of the X is "Remove the space after line 4".
- **FR-016**: The texts of the changes are those of the drawing. Only spaces that the owner added or took away count. A space that was added and taken away again is no change.
- **FR-017**: Spaces that were not saved count as a change: "Save changes" works, and leaving asks first.
- **FR-018**: A space is never an edit of a line. Saving it deletes no card, asks nothing about cards, and sends no paid request.
- **FR-019**: A press on an X with a mouse or a finger works the first time, whatever line is chosen. The same for a press on a bin and on "Add a line here".

### Old pages and the way back

- **FR-020**: A page from before the update does not send spaces. The server then keeps them by the table above, as if the owner had only changed the lines.
- **FR-021**: The page sends the spaces that it saw at the start. The save is refused when they are different now.
- **FR-022**: The version before can open the data, and add, change and delete lessons in it. Only the space of a line that it deletes can be lost.

### Key Entities

- **Line** (`content_blocks`): gets one value, 0 or 1. All else stays.

## Data, source and review load

- **Data**: one new column. No old value changes. The mark is saved only on the owner's server.
- **Source**: where a lesson comes from does not change.
- **Review load**: none. No card, no date and no study day changes.
- **Without Claude or the voice**: all of this works. Nothing in this phase is paid.

## Success Criteria

- **SC-001**: The tests of today for cutting pass without a change in them.
- **SC-002**: A lesson with a voice, meanings, breakdowns, cards and a place has the same data after two new spaces, apart from the two marks. 0 requests.
- **SC-003**: The number of spaces in the field and in the saved lesson is the same for each invented text of the tests.
- **SC-004**: The heights in a real browser are those of the drawing, plus or minus 1 px.
- **SC-005**: The version before opens the new data, changes a lesson, and the new version opens it again, in a test.
- **SC-006**: Nothing is cut and nothing scrolls to the side at 320, 390, 768, 1200 and 1440 px.

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All of the above, only with invented lines |
| Sona session, in a real browser | Reading, Edit lesson and both fields at 5 widths, light and dark, with pictures for the owner |
| The owner, after the deploy | Paste a text with empty lines. Look at it on the Mac and on the phone. On the phone: are both buttons above the open keyboard? Add the spaces in one old song |
