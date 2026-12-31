# Feature Specification: Practice on Today

**Created**: 2026-12-31 | **Status**: Live since 2026-12-31, tested by the owner. Accepted on the same day

**Input**: Phase 21. The owner wrote on 2026-12-31: "Love Sona so far, i think the next improvement we should do is about the navigation. That "Listen and build" and "Build from meaning" looks like an after thought." And then: "I like C, they're all part of Today. But so is Review right? because that's how i practice too."

## Why

The cards have a place in the menu, and the two exercises are small rows at the side of Today. But all three are practice.

**The result**: the menu has three items: Today, Library, Settings. Today has three sheets of the same size: **1 Cards, 2 Lesson, 3 Exercises**. The owner did two lines of "Build from meaning" in the morning, so there it says "Continue" and "line 3 of 5". On a phone all of it fits at 390 x 844 px without scrolling.

## Decided by the owner (2026-12-31)

The owner chose the drawing D ("Yes, D"), and then the three choices ("Accept all three"):

| | Question | Decided |
|---|---|---|
| A | How is the page `/review` called, in the browser tab and for a screen reader? | "Cards", as the sheet on Today. The address stays `/review` |
| B | A card can come back after 1 or 10 minutes, and an open Today does not see that. What takes the place of the tap on Review? | A tap on Today while you are on Today loads it again. No clock runs |
| C | "Words you saved last" is then nowhere in Sona | It goes away. Each word is still a card |

**The drawings decide where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into `DESIGN.md`.

**Not in this phase**: a new exercise, a mark for "done", a list of the last words, anything about the rounds themselves or their end. Nothing new is saved. No migration. Nothing is paid.

## What the plan did not say

The plan was compared with the code at `7bbc5a4`. Nothing in it is wrong, but these points were missing:

| | Found in the code | So |
|---|---|---|
| 1 | **A round can wait while there is no line for a new one.** For example, its lesson was moved to Songs after the round started. The open round still opens | A round that waits always shows "Continue". It counts more than "no line" (FR-013) |
| 2 | The page takes the menu from the answer of the server. An old server still sends "Review", and the new page has no icon for it: the page would break | The new page uses its own list (FR-003) |
| 3 | The sheet of the lesson is narrower on a computer than now, so in a lesson with 50 to 80 sentences the squares are thinner than the smallest allowed size, 4 px | Then one bar shows, at each width. Today does this now only on a phone (FR-010) |
| 4 | Between 641 and about 767 px, half a sheet has no room for "Continue", five squares and "line 3 of 5" in one row | There the squares are left out, as on a phone (FR-014) |

## User Scenarios & Testing

### User Story 1 - All practice stands on Today (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: open Today with invented data at each width, and look at the three sheets, their order, and the one filled button.

**Acceptance Scenarios**:

1. **Given** a card is due, a lesson, and lines for both exercises, **When** Today opens, **Then** the three sheets "1 Cards", "2 Lesson" and "3 Exercises" are there, and only "Show the meaning" is filled.
2. **Given** no card is due, **Then** the first sheet stays with "No words to review now.", and "Continue" of the lesson is the filled button.
3. **Given** a finished lesson, **Then** its button says "Read again", "finished" stands there, and all its squares are red.
4. **Given** no line was heard, **Then** both exercises are there without a button, and each one says what to do first.
5. **Given** no lesson and no card, **Then** the page of the first use shows, as now.
6. **Given** the focus is not on a button, **When** the space key is pressed, **Then** the card of Today opens with its meaning. With the focus on "Start", space presses "Start".

---

### User Story 2 - A round that waits (Priority: P1)

**Why this priority**: "Start" is wrong for a round that goes on.

**Independent Test**: the real server with a pretend Claude. Start a round, go to line 3, ask for Today, and compare all rows of the database before and after.

**Acceptance Scenarios**:

1. **Given** a round of "Build from meaning" at line 3 of 5, **When** Today opens, **Then** it says "Continue" and "line 3 of 5", and "Continue" opens this line.
2. **Given** the same round, **And** no card waits for a free place, **When** Today is loaded ten times, **Then** no round starts, its place is the same, no row changes, and no request goes to Claude.
3. **Given** a round that waits in Indonesian, **When** "Meanings" is English, **Then** Today says "Start". After the switch back it says "Continue".
4. **Given** a finished round, **Then** Today says "Start".
5. **Given** a line of the round was deleted, **Then** it is not counted: "line 2 of 4". **Given** all of them were deleted, **Then** no round waits.
6. **Given** a round that was opened and left at once, **Then** Today says "Continue" and "line 1 of 5".

---

### User Story 3 - The menu has three items (Priority: P1)

**Independent Test**: each page, and the end of each round, with the menu.

**Acceptance Scenarios**:

1. **Given** any page with the menu, **Then** it has Today, Library and Settings, and no number.
2. **Given** the end of a round of cards or of an exercise, **Then** Today is marked, and a tap on Today opens Today at its top.
3. **Given** Today is open, **When** the owner taps Today, **Then** its numbers are asked again, and what is on the page stays until they are there.
4. **Given** the Library or Settings, **Then** the number of due cards is not asked.

---

### User Story 4 - Nothing is lost on the way (Priority: P1)

**Independent Test**: old addresses, a window from before the update, and the way back of a deploy.

**Acceptance Scenarios**:

1. **Given** `/review`, `/listen` or `/build` is opened by its address, **Then** it works as now, and so does Back in the browser.
2. **Given** `/review` without a due card, **Then** "No words to review now." and the lesson show, with Today marked.
3. **Given** a window with the old page and a server with the new version, **Then** the old Today still opens.
4. **Given** the new page and an old server (after `--back`), **Then** Today opens: "Start", no red word, and a menu with three items.
5. **Given** a round of cards, **When** the page is loaded again, **Then** it stays on `/review`, and the cards that are still due come.

## Requirements

### The menu

- **FR-001**: The menu MUST have three items in this order, on a computer and on a phone: Today, Library, Settings. No number stands there.
- **FR-002**: Today MUST be marked on `/`, and at the end of a round on `/review`, `/listen` and `/build`. During a round there is no menu, as now.
- **FR-003**: The page MUST use its own list for the menu, not the one that a server of another version sends.
- **FR-004**: A tap on Today MUST open Today when another page is open, also at the end of a round. On Today it MUST ask for the numbers again and go to the top of the page. What is on the page stays until the answer is there.
- **FR-005**: Each page MUST start at its top. This includes the way from Today to a round and back.
- **FR-006**: The request that only counted the cards for the menu MUST go away.

### The three sheets

- **FR-007**: The order is Cards, Lesson, Exercises. The number stands before the name, in the red pen. It is an order, not a duty: no mark for "done". A screen reader hears a list with three parts and their numbers.
- **FR-008**: From 1200 px they stand side by side with the same width and height, and one line stands above them. "Welcome back. This is for today." shows when the last study day is longer ago than yesterday, else "This is for today." Below 1200 px this line is not visible, but it stays as the title of the page for a screen reader.
- **FR-009**: Cards: the next card, its sentence with the sound (on a phone at most two rows, then "…", since 2027-01-01), "Show the meaning", and "5 cards, about 2 minutes". "The other 22 can wait." shows only from 1200 px. The name of the lesson of a card, and "Here is your first card.", go away here.
- **FR-010**: Lesson: its name, the sentence of now, the squares, "Continue" or "Read again", and "sentence 7 of 30" ("line" for a song). From 1200 px the name has at most two rows and the sentence three, on a phone one and two, then "…". Where a square would be narrower than 4 px, one bar shows. A phone does not show "sentence 7 of 30", but a screen reader hears it.
- **FR-011**: With cards but without a lesson, the second sheet MUST say "No lesson yet." with the outline button "Add a lesson". The database does not allow this case today, so it is only for safety.
- **FR-012**: Exercises: both have the same size and are always there. From 641 px, "Listen and build" has 소리 in squares and "Build from meaning" has 의미, each with its meaning in the red pen, in the language of "Meanings": "bunyi" and "arti", or "sound" and "meaning". Without a known language there is no red word. A screen reader does not read these words. A phone does not show them.
- **FR-013**: The button and the texts of an exercise:

| State | Button | From 641 px | Up to 640 px |
|---|---|---|---|
| A round waits, also when no line is there for a new one | "Continue" | What the exercise is. "line 3 of 5" beside the button, with five squares where there is room | "line 3 of 5" in place of what the exercise is |
| At least one line | "Start" | What the exercise is | What the exercise is |
| No line | None. The squares of the Korean word are empty | What the exercise is, and under it what to do first | What to do first, in place of what the exercise is |

What the exercise is: "Hear a line, then put its words in order." and "See a meaning, then build the line in Korean.", with shorter texts below 1200 px. What to do first: "Play a lesson first. Its lines come here." and "Play a lesson and open its meanings first. Its lines come here."

- **FR-014**: The five squares show from 768 px. "line 3 of 5" always shows.
- **FR-015**: Only one button on Today is filled: "Show the meaning", or "Continue" / "Read again" of the lesson when no card is due.
- **FR-016**: The calendar stays under the sheets from 641 px, as now.
- **FR-017**: At 390 x 844 px with the menu, Today MUST fit without scrolling, with one card, the lesson and both exercises, also with long texts, a round that waits, and without lines. Lower windows can scroll. Nothing may be cut, and nothing may scroll to the side.

### The server

- **FR-018**: The answer for Today MUST get two new parts: the round that waits (the line of now and the number of lines, or nothing), and the language of "Meanings".
- **FR-019**: To find the round MUST change nothing, start nothing and ask nobody. It MUST count the lines as the round itself does. This is about the read of the round. The answer for Today can already give a waiting card a free place, and that stays as it is.
- **FR-020**: The server MUST still send the list of the words saved last, always empty, because an open page from before breaks without it. It can go in a later version.
- **FR-021**: The new page MUST work when the two new parts are missing.

### The page `/review`

- **FR-022**: Its name in the browser tab, its title when the cards cannot be loaded, and its names for a screen reader MUST be "Cards". All other texts with "review" stay: there it is something you do, not a place.
- **FR-023**: The rounds, their ends and "Make a lesson from these words" MUST NOT change. The part with the lesson at the end of a round looks the same as before.

## The constitution asks

| | |
|---|---|
| Data that is made or changed | None |
| Where a text comes from | Does not change |
| More to review | No. The same cards, in the same order and number |
| Without voice or Claude | Today asks none of them. A round that waits opens without Claude, as now |

## Known limits

- On a phone, the number of all due cards is nowhere. "The other 22 can wait." shows only from 1200 px.
- A card that is due again after 1 or 10 minutes shows only after a tap on Today, another page, or the return after 5 minutes.
- "Next line" and then "Stop for now" within a moment: Today can say the line before. "Continue" opens the right one.
- In a low window on a computer, such as 1280 x 680 px, Today scrolls.
- On a real phone the address bar takes room too.

## Success Criteria

- **SC-001**: At 390 x 844 px with the menu, the page is at most 844 px high in each case of FR-017. The drawings say 788 to 805 px. Now it is 817 and 835 px.
- **SC-002**: Ten answers for Today with a round that waits, and no card that waits for a free place: 0 changed rows and 0 requests to Claude, in a test.
- **SC-003**: Exactly one filled button in each case, in a test.
- **SC-004**: Nothing is cut and nothing scrolls to the side at 320, 390, 640, 641, 768, 1199, 1200, 1280 and 1440 px, light and dark.
- **SC-005**: The end of a round of cards has the same place for each box before and after, in a real browser.

## Measured

On 2026-12-31, in Edge, the built page with invented texts. The numbers are from light. Dark was looked at 390, 768, 1280 and 1440 px, with the same places. The height of the whole page, with the menu.

| Window | Normal | Long texts | Long texts, no line | No card |
|---|---|---|---|---|
| 390 x 844 px | 790 | 804 | 821 | 658 |
| 390 x 680 px | 790, scrolls | 804, scrolls | 821, scrolls | 658 |
| 320 x 640 px | 818, scrolls | 863, scrolls | 863, scrolls | 698, scrolls |
| 640 x 900 px | 763 | 790 | 786 | 631 |
| 641 x 900 px | 1033, scrolls | 1162, scrolls | 1188, scrolls | 889 |
| 768 x 1024 px | 1045, scrolls 21 px | 1117, scrolls | 1119, scrolls | 901 |
| 1199 x 900 px | 1045, scrolls | 1045, scrolls | 1045, scrolls | 901, scrolls 1 px |
| 1200 x 800, 1280 x 800, 1440 x 760, 1440 x 900 px | Fits | Fits | Fits | Fits |
| 1280 x 680 px | 784, scrolls | 784, scrolls | 786, scrolls | 784, scrolls |

- A round that waits changes no height, only 1 or 2 px at 320 px.
- Nothing goes over the edge of a sheet, at 18 widths from 320 to 1440 px, and nothing scrolls to the side. A long name of a lesson ends with "…" on a phone.
- The end of a round of cards: all boxes, sizes and colours are the same as before, on 10 pages at 5 window sizes.

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All stories, only with invented lines |
| Sona session, in a real browser | Today at 12 window sizes, light and dark, with long texts, a waiting round, no line, no card. The heights go into this file. Pictures of the calendar at 768 px and of "No lesson yet.", because they are not drawn |
| The owner, after the deploy | A day of practice on the Mac and the phone. Stop "Build from meaning" in the middle, go to Today, and continue |
