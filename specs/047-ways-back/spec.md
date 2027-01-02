# Feature Specification: Ways Back

**Created**: 2027-01-02 | **Status**: Live since 2027-01-02, tested by the owner. Accepted on 2027-01-02, with the advice for the question

**Input**: Phase 25. The owner mostly uses Sona on a desktop. After a review of the navigation, the owner chose how to leave a lesson, and three more points: real links, no arrow keys in the main menu, and a Library that remembers.

## Why

A lesson that was opened from Today has only one way out: "Library". Back in the browser then opens the lesson again. After three lessons, it takes seven times Back to reach Today.

**The result**: the owner opens a lesson from Today. At the top left stands "← Today". One click, and Today is there. Back does not open the lesson again.

## Decided by the owner (2027-01-01)

| | Decided |
|---|---|
| A | The drawing of the way out of a lesson |
| B | Lesson rows, the menu and the ways back are real links |
| C | No left and right arrow keys in the main menu |
| D | The Library remembers the search and the place in the list |

**Not in this phase**: the other points of the review. So "Continue" on Today, "Add a lesson", "Edit", "Stop for now" and the other buttons stay buttons, also where they open a page.

## The question

**The owner took the advice on 2027-01-02** ("yes, start, the menu opens the Library fresh").

| | Question | Advice, taken | Other way |
|---|---|---|---|
| 1 | Does a click on "Library" in the menu also bring back the search and the place, or only Back? | **Only Back, and the arrow of a lesson.** A click in the menu starts fresh: all lessons, no search, at the top. The filter already works like this. An old search would hide lessons, and the owner would have to clear it first | The menu brings back the filter, the search, the order and the place too |

## The drawing

The owner said yes to it on 2027-01-01. It is in the design guide, in `planned/way-out-of-a-lesson.md`, light and dark. **The guide decides the words, the places and the sizes. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

## What Sona does now

Tried on 2027-01-02 in a hidden Chrome, with the built page of `bcb0111` and invented lessons. All six points are still there.

| | Tried | Now |
|---|---|---|
| 1 | Today > lesson > arrow | The Library |
| 2 | Then Back | The lesson again. After three lessons: 7 times Back to Today |
| 2 | Add a lesson > arrow > Back | The form again |
| 2 | On a phone: a new lesson is saved, then Back | The list of ways |
| 2 | A line of "Build from meaning" > lesson > arrow | The Library. The exercise is two steps back, at the same line |
| 3 | The arrow of a lesson at 390 px | 36 × 44 px |
| 4 | Cmd+click on a lesson or in the menu | Opens in the same tab. A middle click does nothing |
| 5 | Focus on "Library", left arrow or Cmd+Left | Opens Today as a new step |
| 6 | Library at 500 px, Settings, Back | At the top, without the search |

## What the plan did not say

| | Found | So |
|---|---|---|
| 1 | **The place is lost after a lesson too.** The list goes to its top, and then only as far as the row needs. A row at 345 px from the top came back at 845 px, at the bottom edge | The same memory also works after a lesson (FR-014) |
| 2 | The order of the list ("Name A to Z") is lost too. With another order, the same place shows other lessons | The order is remembered with the place (FR-013) |
| 3 | With the order "Last read", a lesson that was just read is now the first one. Its row and the old place cannot both be on the screen | The row wins, as now (FR-014) |
| 4 | A phone on its side is wider than 640 px. Then the form and the list of ways are one page, but still two steps in the history | Each step knows where the learner came from, not only the page before it (FR-002) |
| 5 | A round that was opened by its address has no page before it. The arrow could say "Today", but Back would leave Sona | Today is put into the history below the next page. So both open Today (FR-006) |
| 6 | Edit lesson has a page with the word "Library" too, while it loads and when loading fails | It follows the same rule (FR-003) |
| 7 | "Open Today" on a wrong address, and the menu there, leave that page in the history | It is never a page to come back to (FR-008) |
| 8 | "Open the Library" in "From your cards", when there are too few words, adds a step above the form | It leaves the form as the arrow does (FR-007) |
| 9 | A click on "Library" while the Library is open keeps the search. Without a filter, the click does nothing at all | It starts fresh in both cases (FR-015) |
| 10 | On a phone, the arrow stands 4 px more to the left in a lesson than while the lesson loads. So it jumps | With 44 px it stands at the same place on both |

## User Scenarios & Testing

### User Story 1 - The arrow goes to where I came from (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: open a lesson from each place, and check the word, the arrow, Back, and Back once more.

**Acceptance Scenarios**:

1. **Given** a lesson from Today, **Then** the arrow says "Today". It opens Today, and the focus is on the "Continue" of the lesson.
2. **Given** the end of a round of cards, **When** a lesson is opened there, **Then** it says "Today", also when the round was opened by its address. The round is over and does not open again.
3. **Given** the Library with a filter and a search, **Then** the arrow says "Library", and the filter, the search, the order and the place are there again. The focus is on the row.
4. **Given** a line of "Build from meaning" or "Listen and build", **Then** the arrow has the name of the exercise and opens it at the same line.
5. **Given** a lesson in a new tab, by its address or after a new login, **Then** it says "Library".
6. **Given** a refresh, Edit lesson and back, or Back and Forward, **Then** the word is the same as before.
7. **Given** two quick taps on the arrow, **Then** only one page is left.

---

### User Story 2 - Back never opens what I just closed (Priority: P1)

**Acceptance Scenarios**:

1. **Given** three lessons were read and closed from the Library, **Then** one Back opens the page before the Library.
2. **Given** Add a lesson from the Library, **When** it is left with the arrow, **Then** Back does not open the form.
3. **Given** a phone, and the list of ways and then a form, **When** the lesson is saved, **Then** its arrow says "Library" or "Today", and Back opens that page. The form and the ways are gone from the way back.
4. **Given** "Make a lesson from these words" at the end of a round, **Then** Add a lesson says "Today", also on a phone. The new lesson says "Today" too.
5. **Given** new text in a form, **When** the owner clicks the arrow or goes back, **Then** Sona asks first, as now. "Keep writing" changes nothing.

---

### User Story 3 - Links work as links (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a lesson row, an item of the menu or a way back, **When** it is opened with Cmd+click, Ctrl+click or the middle button, **Then** a new tab opens, and this tab does not change. Nothing is asked, also with new text in a form.
2. **When** it is clicked, or Enter is pressed on it, **Then** the page changes without loading Sona again.
3. **Given** a phone, **When** the owner presses long on a lesson, **Then** the browser shows its own menu for links.

---

### User Story 4 - The Library remembers (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a search, an order and a place in the list, **When** the owner opens Settings or Today and goes back, **Then** all of them are there again.
2. **Given** the list got shorter in between, **Then** it stands at its end, without an error.
3. **Given** the owner scrolls while the list still loads, **Then** the place of the owner stays.
4. **Given** the search, **Then** it is never in the address and never in a request.
5. **Given** the Library is open with a search, **When** the owner clicks "Library" in the menu, **Then** all lessons are there, from the top, and one Back still opens the page before the Library.

---

### User Story 5 - No arrow keys in the menu (Priority: P3)

1. **Given** the focus in the menu, **When** left, right or Cmd+Left is pressed, **Then** Sona does nothing, and the browser can use the keys.

## Requirements

### Where the arrow goes

- **FR-001**: The word is the name of the page that the arrow opens: "Today", "Library", "Build from meaning" or "Listen and build". A screen reader hears "Back to Today", and so on.
- **FR-002**: Each step in the history knows the last **place** before it: Today, the Library with its filter, or one of the two exercises. A lesson, Edit lesson and Add a lesson are not places. They pass on the place of the page before.
- **FR-003**: This is for the header of a lesson, of Add a lesson, and of the page that shows while a lesson or Edit lesson loads, or cannot load.
- **FR-004**: Without a known place, it is the Library. This is so for a new tab, an address, and after a login.
- **FR-005**: With a known place, the arrow goes back in the history to it. Without one, the Library takes the place of this page. It never adds a step.

| The lesson was opened from | Word | Back after the arrow |
|---|---|---|
| Today | Today | The page before Today |
| The end of a round, however the round was opened | Today | The page before Today |
| The Library | Library | The page before the Library |
| A line of an exercise | Its name | The page before the exercise |
| Add a lesson, after saving | The word of Add a lesson | The page before that place |
| Edit lesson | The same as before Edit | As before Edit |
| Edit lesson that was opened by its address | Library | The page outside Sona |
| Its address, a new tab, after a login | Library | The page outside Sona |

- **FR-006**: When a page opens from the end page of a round, Today is always the page before it. This replaces "the next page takes the place of the round" only where Today is not there yet.
- **FR-007**: After a lesson is saved, it takes the place of the form, and on a phone also of the list of ways. "Open the Library" in "From your cards" leaves the form like the arrow.
- **FR-008**: The page for a wrong address, and the one for a lesson that is gone, are never pages to come back to.
- **FR-009**: On a phone, a form says "Add a lesson" only when the list of ways is the page before it. Else it has the word of FR-001.
- **FR-010**: After a lesson from Today, the focus on Today is on the "Continue" or "Read again" of the lesson. It waits until the page is loaded, and it does not take the focus from something else.

### Links

- **FR-011**: These are links with an address: the name of a lesson in the Library, the three items of the menu, the arrows of FR-003 and the arrow "Add a lesson", "Open Today" and "Open the Library" on the pages of FR-008. The two links "from ..." in the exercises work the same way, as they do now. All other controls stay buttons.
- **FR-012**: A plain click or Enter stays in this page. Cmd, Ctrl, Shift and the middle button belong to the browser. Space on a link does nothing. A second tap that Sona stops (spec 045) opens no link. The look is the same as now: at rest, under the mouse, and with the focus.

### The Library

- **FR-013**: Each Library in the history keeps its search, its order and its place in the list, also after a refresh. Back, Forward and the arrow bring them back. They stay in the browser. Nothing goes to the server or into the address.
- **FR-014**: The place is set when the rows are there. After a lesson, the row then gets the focus, and the list moves only when the row is not on the screen.
- **FR-015**: A click on "Library" in the menu opens it fresh, as in the advice: all lessons, no search, the order "Last read", at the top. This is so also when the Library is open already. *(the question)*

| The Library is open | A click on "Library" |
|---|---|
| Without a filter | The search, the order and the place are cleared. No new step in the history |
| With a filter | A new step, and it is fresh. Back brings the filter, the search, the order and the place back |

### Sizes and keys

- **FR-016**: On a phone, the touch area of the arrow in a lesson is 44 × 44 px. The arrow stands 18 px from the left edge, as while the lesson loads and as in Edit lesson. It was 14 px.
- **FR-017**: The left and right arrow keys do nothing in the main menu.

### Old pages and the way back to the old version

- **FR-018**: A history from the version before has no place in it. Then the page before is used, and without one it is the Library. A history that the version before continued never gives a wrong word.

## Limits that stay

- **After a new login the history is cut.** The word is "Library", but Back can still open Today.
- **Forward** can open a closed lesson or an empty form again, as in each browser.
- **A lesson in a new tab**: Back is not possible there. The arrow opens the Library.

## Data, source and review load

- **Data**: nothing new on the server. The search text, the order and the place are in the history of the tab, on the owner's device.
- **Source and review load**: no change.
- **Without Claude or the voice**: all of this works. Nothing in this phase is paid.

## Success Criteria

- **SC-001**: For each row of the table, the word, the arrow, Back, and Back once more are right, in tests and in a real browser.
- **SC-002**: Library > three lessons > Today takes one Back after the last arrow, not seven.
- **SC-003**: After Settings and Back, the list is at the same place, plus or minus 1 px, at 1440 and 390 px.
- **SC-004**: At 1440, 768, 390, 375 and 320 px, light and dark, the header of a lesson has the same sizes as before. Only the word, and on a phone the arrow, are different.
- **SC-005**: No request has the search text in it.

## What was measured

The built page with invented lessons, in a hidden Chrome, next to the version before.

| Window | The arrow of a lesson before | Now | The icon starts at |
|---|---|---|---|
| 390, 375 and 320 px | 36 x 44 px, at 6 px | 44 x 44 px, at 6 px | 18 px |
| 768 px, from the Library | the same | the same | 32 px |
| 1440 px, from the Library | the same | the same | 40 px |

- Light and dark, all five sizes: the menu, the rows, the lesson name, the switch and the pages for a wrong address have the same place, size, colour and letters as before, also under the mouse. Only the arrow on a phone is different.
- "Today" is 90 px wide with its arrow, and "Build from meaning" 189 px. At 701 px it ends 78 px before the name of a short lesson. A long name gets shorter, as before.
- The Library after Settings and Back: 420 px before and 420 px after, at 1440 and 390 px. After a lesson and the arrow, its row was at the same place to the pixel. The search, the order and the filter were there too, also after a refresh.
- The search text was in none of the requests.
- Three plain clicks on links loaded the page zero times. Cmd + click and the middle button each opened one new tab, and the page itself stayed.
- Three lessons from the Library: one Back to Today.
- The version before on a history of the new one, and the new one again: no wrong word and no error.
- The real Command + Left and the Back of Android cannot be tried in a hidden browser. They are in the test of the owner.

## Limits that stay

- After a lesson from Today, the focus is on "Continue". Space then presses that button, and does not open the first card.
- A search or a place from the last 0.2 seconds before Back in the browser can be lost.
- A round that was opened by its address, a lesson from it, Back, the end of the round, and then Forward to that lesson: the word can still be the one of the exercise.

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All of the above, only with invented lessons |
| Sona session, in a real browser | The table, the links and the Library, at 5 sizes, light and dark, with pictures for the owner |
| The owner, after the deploy | **Mac:** a lesson from Today and from an exercise, Cmd+click, and Cmd+Left, which a hidden browser cannot try. **Phone:** the same with the Back of Android |
