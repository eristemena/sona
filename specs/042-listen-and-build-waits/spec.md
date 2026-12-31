# Feature Specification: Listen and Build Waits

**Created**: 2026-12-31 | **Status**: Live since 2027-01-01, tested by the owner. Accepted on 2026-12-31, with the advice for A to C

**Input**: Phase 22. The owner wrote on 2026-12-31, after the test of Phase 21: "ok works, but i just realize Listen and build is not continuable? maybe this for the next improvement, we should treat it similar to Build from meaning".

## Why

A round of "Build from meaning" waits until it is finished ([036](../036-round-waits/spec.md)). Today says "Continue" and "line 3 of 5" for it ([041](../041-practice-on-today/spec.md)). A round of "Listen and build" is lost when the owner leaves the page.

**The result**: on the Mac the owner finishes two lines of "Listen and build" and opens the Library. Today says "Continue" and "line 3 of 5". Later the owner taps "Continue" on the phone. Line 3 is there, with "Play the line". After "Finish", Today says "Start" again.

## This changes spec 023

It is not a bug. [023](../023-listen-and-build/spec.md) decided it so, because nothing was saved. This spec changes these points:

| In 023 | Then | Now |
|---|---|---|
| Choice D | "A refresh starts a new round." | A refresh, another page and another device open the same round at the same line. Back still leaves without a question |
| "Nothing is saved", also in FR-033 and "Data Ownership" | No table, no row | One row is saved: the round and its place. Still no score, no count, no study day, no change to cards, dates or `exposure_log` |
| Choice C | The lines of the round before are "known only while the page is open" | The server knows them. A new round takes other lines first, also on another day |
| Edge case: two windows | "They know nothing of each other" | Both have the same round (FR-007) |
| Edge cases: back from the lesson of the link, and after a new login | A new round | The same round |

All other rules of 023 stay: which lines can be used, the steps of a line, the hidden answer, the voice, the keys.

## Decided by the owner (2026-12-31)

The owner took the advice for all three.

| | Question | Decided | Not taken |
|---|---|---|---|
| A | You heard the line, the words were there, and you left before "Check". What do you see when you come back? | **"Play the line", then the words.** "First only the voice" stays true, and the browser needs a tap for the sound anyway | The words are there at once, without the voice |
| B | You corrected the text of a line that waits | **The line leaves the round.** You are at the next line, and Today counts one line less | It stays with the new text. The voice then needs a new clip |
| C | One round, or one for each language of the meanings? | **One.** The Korean and the voice are the same in both | One for each language, as in "Build from meaning". Then a switch in Settings hides your round |

## What the plan did not say

The plan was compared with the code at `edf573f`. One reason in it is wrong, and some points were missing:

| | Found in the code | So |
|---|---|---|
| 1 | The plan says for choice B: "as in Build from meaning". **That is not right.** There, a corrected line stays with its old text, because its prepared answer has that text | The choice stays, but for another reason: the old text is what the owner did not want, and the new text has no clip |
| 2 | The plan says that the choice of lines does not change. It does change a little: today a new round from Today knows nothing of the last one | FR-010 |
| 3 | An open page from before sends the same request as a new page, so the server cannot know which one asks | The server starts and saves a round for both. Today can then say "line 1 of 5" for a round that an old page started (FR-017) |
| 4 | When a shown line opens again, its voice starts without a tap. If the clip is missing, this would make a clip that nobody asked for | The voice starts by itself only when the clip is there (FR-006) |
| 5 | "Two devices" in the plan is not as in 036. There the last step counts, because "Build this line again" goes back. Here nothing goes back | The place only goes forward, also when two steps arrive in the wrong order (FR-007) |
| 6 | "Listen and build" does not use the word boxes of a lesson. It cuts a line at its spaces | Other word boxes change nothing |

## User Scenarios & Testing

### User Story 1 - The round is there again (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: the real server with a pretend voice, and the page. Leave at each step, and open `/listen` again.

**Acceptance Scenarios**:

1. **Given** line 3 of 5 before the first listen, **When** the owner leaves and comes back, **Then** the same 5 lines are there, at line 3, with "Play the line", and the voice says line 3.
2. **Given** line 3 with half of its words placed, **When** the page is loaded again, **Then** line 3 starts with "Play the line" and empty paper (choice A).
3. **Given** line 3 after the right order or after "Show the line", **When** the owner comes back, **Then** the line is there with "This is the line.", its meaning and "Next line". The voice says it if the browser allows it. If not, nothing is red.
4. **Given** the last line is shown but "Finish" was not pressed, **When** the owner comes back, **Then** this line is there with "Finish".
5. **Given** "Finish", **When** the exercise opens again, **Then** a new round starts at line 1.
6. **Given** a round that was started on the Mac, **When** the phone opens `/listen`, **Then** it has the same round at the same line.

---

### User Story 2 - Today says "Continue" (Priority: P1)

**Independent Test**: the real server. Go to line 3, ask for Today ten times, and compare all rows before and after.

**Acceptance Scenarios**:

1. **Given** a round at line 3 of 5, **When** Today opens, **Then** "Listen and build" has "Continue" and "line 3 of 5", and "Continue" opens this line.
2. **Given** both exercises wait, **Then** both have "Continue" with their own line, and each button opens its own round.
3. **Given** the same round and no card that waits for a free place, **When** Today is loaded ten times, **Then** no row changes, no clip is made, and nobody is asked.
4. **Given** no round or a finished one, **Then** Today says "Start".

---

### User Story 3 - The lessons or the settings change in the meantime (Priority: P2)

**Independent Test**: each row of the table "While the round waits", with the real server.

---

### User Story 4 - A new round has other lines (Priority: P2)

**Acceptance Scenarios**:

1. **Given** a finished round and at least 5 other lines, **When** a new round starts, also on another day or device, **Then** it has no line of the last one.
2. **Given** only 2 other lines, **When** the owner taps "Start" on Today, **Then** the round has these 2 and 3 of the last round.
3. **Given** only 5 lines in all, **When** the owner taps "Start", **Then** the same 5 lines come again.
4. **Given** the end of a round, **Then** "5 more lines" shows only as many as there are others, as now.
5. **Given** a finished round, and its other lines were deleted in the meantime, **When** the owner taps "5 more lines", **Then** no round starts and the saved row does not change. Today says "Start", not "Continue".

---

### User Story 5 - Old and new versions (Priority: P2)

**Acceptance Scenarios**:

1. **Given** an open page from before and the new server, **When** it opens the exercise, **Then** the round works from its first line, and the page saves no place.
2. **Given** the new page and an old server (after `--back`), **Then** the exercise works as before this phase: nothing is saved, and Today says "Start".
3. **Given** data after the migration, **When** the version before opens it, **Then** Today, a lesson, a card and both exercises work.

## While the round waits

| Case | What happens |
|---|---|
| **The speed changes** in Settings, in a lesson or in Review | The same lines at the same place, with the voice in the new speed. A line without a clip in this speed stays. Its clip is made after a tap on "Play the line", as the speed button in a round does now |
| **A clip is missing** | The line stays, and a tap makes the clip again. If that does not work: the reason in red and "Next line", as now |
| **A line is changed** | Choice B: it leaves the round. When only its spaces changed, it stays, because the voice is the same |
| **A line is deleted** | It leaves the round. The owner is at the next line that is there. Today counts one line less |
| **Its lesson is deleted** | The same, for each of its lines |
| **No line is left at this place or after it** | The round is over. A new one starts, and Today says "Start" |
| **The lesson moves to Songs**, or back | Nothing changes. "Listen and build" also uses songs |
| **The line gets other word boxes** | Nothing changes. This exercise does not use them |
| **A new version of Sona cuts words in another way** | The words are cut again each time the round opens. A line that does not fit any more (3 to 10 words, not all equal) leaves the round |
| **"Clear" in Settings** | The round stays, because it needs no saved meaning. The line then shows the button "Meaning" |
| **Another language of the meanings** | Choice C: the same round, with the meanings in the new language |
| **Two devices** | The place only goes forward. The device that is further counts. "Finish" on one of them ends the round |
| **A line is changed while the round is open on a page** | As now: this page keeps the old text to the end. The line leaves only when the round opens again |

## Requirements

### The round

- **FR-001**: The server MUST keep one round of "Listen and build": its id, its lines in their order with their Korean text, the place, if the line at this place was shown, and when it started.
- **FR-002**: To open the exercise MUST give the round that is not finished, else a new one. The answer MUST have the id of the round, the place, and if this line was shown.
- **FR-003**: The page MUST save each of these steps: a line is shown, "Next line", "Finish". It MUST NOT wait for the answer. A failure says nothing: at worst the owner comes back one step earlier.
- **FR-004**: The placed words, "Next word" and the first listen MUST NOT be saved.
- **FR-005**: The round and the voice MUST both start at the saved place. A line that was not shown starts with "Play the line". The hidden answer of 023 (FR-026 to FR-028) stays for it.
- **FR-006**: A line that was shown MUST open with its text. Its voice starts by itself only when its clip is there. When the browser refuses it, nothing is red.
- **FR-007**: The place MUST only go forward. "Shown" is further than "not shown" at the same line, and "Finish" is the furthest. An earlier step does nothing.
- **FR-008**: A step names its round. A step for another round than the one of now, or for a line that is not in it, does nothing.
- **FR-009**: The round stays until "Finish". There is no question and no button to throw it away.

### The lines

- **FR-010**: A new round MUST take lines that the last round did not have, by their text. Lines of the last round come only when there are fewer than 5 others. "5 more lines" never brings them.
- **FR-011**: The lines of a round that waits MUST be found by their id, not in the list for a new round. That list has each text once and can have the copy of another lesson.
- **FR-012**: When the page asks for a round without all lines of the open one, "Finish" did not arrive. The server MUST take the open round as finished.
- **FR-013**: A line of an open round can have no clip in the speed of now. To open a round MUST NOT make one.

- **FR-020**: When there is no line for a new round, Sona MUST NOT save one, and the answer has no id. The row of the last round stays, so Sona still knows its lines. Today never shows a round with 0 lines.

### Today

- **FR-014**: The answer for Today MUST get one new part, beside the one for "Build from meaning": the line of now and the number of lines, or nothing. It MUST count as the round itself does.
- **FR-015**: This read MUST change nothing, start nothing, make no clip and ask nobody.
- **FR-016**: With a round that waits, "Listen and build" MUST show "Continue" and "line 3 of 5", also when no line is there for a new round. No new text and no new button.

### Versions and data

- **FR-017**: All new parts of the answers MUST be optional for the page. Without the id of a round, the page saves nothing.
- **FR-018**: No old table changes. `npm run deploy -- --back` MUST work after the migration.
- **FR-019**: "Build from meaning", its table and its voice MUST NOT change.

## The constitution asks

| | |
|---|---|
| Data that is made or changed | One new table with one row. It is on the learner's server and in the backup |
| Where a text comes from | Does not change. Each line keeps the link to its lesson |
| More to review | No. No card, no date, no count. After a week away, one round waits, and nothing more |
| Without voice or Claude | A round with saved clips needs nobody. For a missing clip there is the way out of 023 |

## Price

$0. Claude is not asked. A clip that is missing in the other speed comes from Azure with the free key.

## Known limits

- The words of a half built line are not kept.
- When a step does not arrive, the owner comes back one step earlier. "Next line" and at once "Stop for now": Today can say the line before. "Continue" opens the right one. This is the same for "Build from meaning".
- The row stays after "Finish", so the next round knows its lines. After a lesson is deleted, the text of up to 5 of its lines is still in this row until the next round starts.
- When two lessons have the same line, a round that waits keeps its copy. After a switch of the language, this copy can show "Meaning" although the other one has a saved meaning.
- After `--back`, the version before does not know the round and starts its own. After the next update, the saved round is there again.

## Success Criteria

- **SC-001**: After leaving at each step of a line, the round is at the same line with the same 5 lines, on the server and in the page.
- **SC-002**: Ten answers for Today with both rounds waiting, and no card that waits for a free place: 0 changed rows, 0 new clips, 0 requests to Claude or Azure.
- **SC-003**: A whole round changes only the new table.
- **SC-004**: At 390 x 844 px with the menu, Today with both rounds waiting is at most 844 px high, with normal and with long texts. Phase 21 measured 790 px, and 821 px at most.
- **SC-005**: The tests of "Build from meaning" pass without a change.
- **SC-006**: The code of the version before opens a database after the migration.

## Measured

On 2026-12-31, in Edge, the built page with invented texts and both rounds waiting at line 3 of 5. The height of the whole page, with the menu. Light and dark have the same heights. "Long" has a long lesson name and a long sentence of now.

| Window | Normal | Long, card sentence of 2 rows on a phone | Long, card sentence of 3 rows on a phone |
|---|---|---|---|
| 390 x 844 px | 763 | 822 | **854, scrolls 10 px** |
| 390 x 680 px | 763, scrolls | 822, scrolls | 854, scrolls |
| 320 x 640 px | 784, scrolls | 875, scrolls | 875, scrolls |
| 640 x 900 px | 763 | 763 | 795 |
| 641 x 900 px | 1033, scrolls | 1172, scrolls | 1172, scrolls |
| 768 x 1024 px | 1045, scrolls 21 px | 1112, scrolls | 1112, scrolls |
| 1199 x 900 px | 1045, scrolls | 1045, scrolls | 1045, scrolls |
| 1200 x 800, 1280 x 800, 1440 x 760, 1440 x 900 px | Fits | Fits | Fits |
| 1280 x 680 px | 756, scrolls | 756, scrolls | 756, scrolls |

- **Changed on 2027-01-01, after the deploy**: on a phone the sentence of a card has at most two rows, then "…". The case of three rows is now 822 px at 390 px and 843 px at 320 px, so SC-004 is met. The table and the next point are from before.
- **SC-004 is not met for a card sentence of three rows** (35 signs). The waiting rounds do not cause it: the same texts give 854 px with two rounds, one round and no round. The Cards part of Today has no limit for its sentence. That is from 041, and this phase does not change it.
- The texts are not the ones of 041, so the heights cannot be compared one by one.
- Nothing goes over the edge, and nothing scrolls to the side.
- Coming back, with real clicks: with one word placed, line 3 starts with "Play the line". After "Check", line 3 is there with its text and the voice, with "Continue" and with a refresh. After "Next line", a window of a phone's size opens line 4.

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All stories and each row of "While the round waits", with invented lines and a pretend voice |
| Sona session, in a real browser | The built page with invented texts. Today with both rounds waiting, light and dark, at the 12 window sizes of [041](../041-practice-on-today/spec.md). Coming back to a line before and after "Check". No drawing is needed |
| The owner, after the deploy | Stop "Listen and build" at line 3 on the Mac, go on with it on the phone, and let both exercises wait at the same time |
