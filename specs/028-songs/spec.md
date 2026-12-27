# Feature Specification: Songs

**Created**: 2026-12-27 | **Status**: The owner accepted this spec on 2026-12-27, with the advice for the open choice. Live since 2026-12-28. The owner tested it on the phone and the Mac on the same day: all works, see [Who tests what](#who-tests-what)

**Input**: Phase 18. The owner wrote: "i love learning Korean by singing a song i like" and "i think we should have a separate category for lyrics".

## Why

The owner pastes songs under "Paste Korean text" today. Three things are not good there:

1. A song stands under "Articles", between real articles.
2. The text is sometimes cut wrong. Tried with invented lines on `b1cb384`:

| Pasted | Today | Right for a song |
|---|---|---|
| Two English lines in a part of their own: `hey blue kettle` / `sing to me` | One line: `hey blue kettle sing to me` | Two lines |
| One line with two full stops: `물이 끓어요. 차를 마셔요.` | Two lines | One line |

3. A chorus comes back, and "Break it down" is paid again for each time.

**The result**: the owner taps "Paste a song", pastes the text and saves. The Library shows it under "Songs", with "38 lines". The breakdown of the first chorus is there at the second one, without a new payment.

## Decided by the owner (2026-12-27)

| | Question | Decided |
|---|---|---|
| A | How does a new song get in? | A way of its own, "Paste a song" |
| B | How do old songs move? | "Move to Songs" in the menu of the row |
| C | Does a line that comes back use the saved breakdown? | Yes, when the Korean and the meaning are the same |
| D | English words in "Listen and build" | They stay word cards, as today |
| E | A field for the singer | No. It goes in the title |

**Not in this phase**: a field for the singer, parts such as verse or chorus, music, a search on the internet, and a change of "Listen and build".

## The one open choice

**The owner took the advice on 2026-12-27.**

| | Question | Advice, and now decided | Other way |
|---|---|---|---|
| 1 | What happens with a line such as `[Chorus]` or `(x2)` in a pasted song? | **No rule. It becomes a line of the lesson.** None of the 246 lines that were pasted until now is such a line, and the owner can delete it in the field before saving | Sona leaves out a line that stands completely in square brackets. Then a real line in brackets is lost too |

## The drawings

They are in the design guide, in the part "Planned, not built: Songs", in light and dark. The owner accepted them on 2026-12-27. **The guide decides where things stand, how large they are, and the words. This spec decides what Sona does,
and when.** With the code, the rules move into the `DESIGN.md` of this repo.

## What the plan did not say

The plan was compared with the code. Nothing in it is wrong, but these points were missing:

| | Found in the code | So |
|---|---|---|
| 1 | The title of a lesson without a title is its first **sentence**. For `물이 끓어요. 차를 마셔요.` it is only the first half | For a song it is the whole first line, because the field says "Uses the first line" |
| 2 | An open lesson keeps its own list of breakdowns, one for each line. A new one would show at the second chorus only after a request, and "Make it again" would leave the old one there | The page also shares them between equal lines |
| 3 | When two equal lines wait for one answer, and the first line is edited in that time, the second one would hear "This line was changed." | Each line that waits looks at itself |
| 4 | "You can move that lesson" would also stand there when the same text is a **generated** lesson. That one has no "Move to Songs" | The hint shows only when the lesson can be moved |
| 5 | 13 test files, the container test and one script add a lesson without the names of the columns. With one column more they fail | They get the names. No data and no screen is touched |
| 6 | Two texts in Edit lesson come from the server or from the loading, and also say "sentences" | They say "lines" too, see [The word "line"](#the-word-line) |

**This changes a rule of [026](../026-break-down-a-line/spec.md)**: "Two equal lines in a lesson: each has its own breakdown, and each is paid." Its test changes too. And "Phase 18" in 026 means an exercise. That exercise has no number now.

## Small rules that are new in this spec

Each of them can be changed with one word.

1. **"Paste a song" and "Paste Korean text" have the same text inside.** Who pasted a song in the wrong place taps the other way, and the text is still there.
2. **A line with nothing to see is empty**, also when it has hidden signs from a web page.
3. **The line with "Undo" stands where the row would stand**, also after another sort. A search that does not find the lesson hides it.
4. **After "Undo"**, the row is back and the focus is on its three dots. There is no "Moved" then.
5. **When "Undo" fails**, the line stays, with "The lesson was not moved. Try again." in it.
6. **A lesson that was deleted on the other device** cannot be moved. The list loads again, and the row is gone.
7. **When the same text exists several times**, Sona names the one that is a song.
8. **In Reading, nothing changes.** "Sentence" stands there only in hidden names for a screen reader, such as "Play sentence 3".

## Words

- **Song**: a lesson with the mark "is a song". It has no other difference from other lessons.
- **Kind**: article, subtitle or generated. A song keeps its kind, and it counts again after "Take out of Songs".
- **Equal lines**: two lines of the same lesson with the same Korean, letter for letter. `좋아` and `좋아!` are not equal.

## User Scenarios & Testing

### User Story 1 - Paste a song (Priority: P1)

The owner pastes a song, and each line stays one line.

**Why this priority**: this is how all new songs come in.

**Independent Test**: paste an invented song with English parts, empty lines and full stops, and compare the lines.

**Acceptance Scenarios**:

1. **Given** a part with only English between two empty lines, **When** the song is saved, **Then** each of its lines is a line of the lesson.
2. **Given** a line with two full stops, **When** the song is saved, **Then** it is one line.
3. **Given** some text in the field, **When** the owner looks under it, **Then** "14 lines." stands there, and the saved lesson has just as many.
4. **Given** no title, **When** the song is saved, **Then** the title is the first line.
5. **Given** the same text is an article already, **When** the owner taps "Save the song", **Then** nothing is saved, and Sona names that lesson and says how to move it. "Save it again" saves it anyway.
6. **Given** the same text under "Paste Korean text", **When** it is saved, **Then** it is cut as today.

---

### User Story 2 - Songs have their place in the Library (Priority: P1)

**Why this priority**: the owner asked for it.

**Independent Test**: a Library with articles, subtitles, a generated lesson and songs, at all widths of the guide.

**Acceptance Scenarios**:

1. **Given** a song, **When** the owner chooses "Songs", **Then** only songs are there, and under "Articles" and "Subtitles" there is none.
2. **Given** a song, **When** it stands under "All", **Then** its row says "Song, 초급", and "38 lines" when it was never opened.
3. **Given** no song, **When** the owner chooses "Songs", **Then** "No songs yet." stands there with a button "Paste a song", which opens this way at once.
4. **Given** a phone of 320 px, **When** the Library opens, **Then** all five filters stand on one line and nothing is cut.
5. **Given** the address of the filter or of "Paste a song", **When** the page is loaded again, **Then** the same page shows.

---

### User Story 3 - Move an old song (Priority: P1)

**Why this priority**: 6 of the 7 pasted texts look like songs, and they should not be pasted again.

**Independent Test**: move an article and a subtitle, with a place, cards, meanings, audio and a breakdown, and compare all data before and after.

**Acceptance Scenarios**:

1. **Given** the filter "All", **When** the owner taps "Move to Songs", **Then** the row stays, its kind is "Song", and "Moved" stands there.
2. **Given** the filter "Articles", **When** the owner taps "Move to Songs", **Then** the row goes away, the number in the title changes, and "… is in Songs now." with "Undo" stands in its place.
3. **Given** this line, **When** the owner taps "Undo", **Then** the lesson is an article again.
4. **Given** a song, **When** the owner taps "Take out of Songs", **Then** it is again what it was before: an article or a subtitle.
5. **Given** a generated lesson, **When** its menu opens, **Then** it has only "Edit" and "Delete".
6. **Given** the server does not answer, **When** the owner taps "Move to Songs", **Then** the row stays as it was, with "The lesson was not moved. Try again."

---

### User Story 4 - A chorus is paid once (Priority: P1)

This is for all lessons, not only for songs.

**Why this priority**: each breakdown costs about $0.03. In the song of the check, 7 Korean lines come back.

**Independent Test**: a lesson with equal lines and a pretend Claude, and count the requests.

**Acceptance Scenarios**:

1. **Given** a breakdown of the first chorus, **When** the owner taps "Break it down" at the second one, **Then** it shows at once, and nothing is asked. Also when the lesson was open all the time.
2. **Given** a breakdown from before this phase, **When** an equal line is opened, **Then** it shows there too.
3. **Given** two equal lines with two different meanings, **When** both are broken down, **Then** each has its own.
4. **Given** "Make it again" at the second chorus, **When** the new one is there, **Then** the first chorus shows the new one too.
5. **Given** two taps on two equal lines at the same time, **When** the answer comes, **Then** both show it, and Claude was asked once.
6. **Given** two equal lines in two lessons, **When** both are broken down, **Then** each lesson has its own.

---

### User Story 5 - A song has lines, not sentences (Priority: P2)

**Why this priority**: it is only a word, and all works without it.

**Independent Test**: open Today, Edit lesson and the question at Delete, with a song and with an article.

**Acceptance Scenarios**:

1. **Given** a song as the lesson of now, **When** Today opens, **Then** it says "Read from line 7" or "line 7 of 38".
2. **Given** a song, **When** Edit lesson opens, **Then** no text on the page says "sentence".
3. **Given** an article, **When** the same pages open, **Then** all their texts are as today.

---

### Edge Cases

| Case | What happens |
|---|---|
| A song with only English | It is saved, as an English text under "Paste Korean text" today |
| A whole article under "Paste a song" | Each paragraph is one long line. The owner sees the small number of lines before saving. "Edit" can cut it, or the owner pastes it again as a text |
| A text that has no ends of lines | One line |
| A web page that puts an empty line after each line | The empty lines do not count |
| Many spaces inside a line | One space, as today |
| An old song that was cut wrong | "Move to Songs" does not cut again. "Edit" repairs it. In the check no old song had a joined line |
| The same text, cut in another way | It is the same text, so "You have this text already" comes |
| Two taps on "Move to Songs", or a tap on both devices | The song is a song. The second tap changes nothing |
| A song is edited | It stays a song |
| The place of a song is moved, for example by reading | It stays a song |
| A row with "Moved" is deleted | It goes away as today |
| The first chorus is edited after its breakdown | The second one still shows it, until the edited line has a breakdown of its own |
| The first chorus is deleted, and the breakdown was made there | The breakdown goes away with its line. The second chorus asks once more |
| "Make it again" at the second chorus, and then this line is deleted | The older one of the first chorus counts again |
| "Clear" | As today: all breakdowns are gone |
| A line comes back with another meaning | Its own breakdown, and it is paid |
| An open page from before the deploy | It works as before. A song shows there as "Article" |
| An open new page after `npm run deploy -- --back` | "Save the song" and "Move to Songs" give an error, and nothing is saved in a wrong way. A reload brings the old page |

## Requirements

### Adding a song

- **FR-001**: "Add a lesson" MUST have a sixth way "Paste a song", with the text, the level and the title, and an address of its own.
- **FR-002**: Sona MUST cut a song only at the end of a line. Empty lines MUST NOT count. Spaces at the start and the end of a line go away.
- **FR-003**: The page and the server MUST cut with the same rule, so the number under the field is always the number of saved lines.
- **FR-004**: The way "Paste Korean text", a web page and a subtitle file MUST cut as before.
- **FR-005**: Without a title, the first line MUST be the title. A line above 48 letters is cut with "...", as today.
- **FR-006**: The check for the same text MUST look at songs and other lessons together. The hint about "Move to Songs" MUST show only when the found lesson is no song and can be moved.
- **FR-007**: "Paste a song" and "Paste Korean text" MUST share their text on the page.

### The Library

- **FR-008**: The Library MUST have the filter "Songs", with an address of its own. A song MUST show only under "All" and "Songs".
- **FR-009**: All five filters MUST stand on one line at each width of the guide.
- **FR-010**: The row of a song MUST say "Song" and count lines.
- **FR-011**: The empty filter "Songs" MUST have the text and the button of the guide. With a search, the text of today stays.

### Moving

- **FR-012**: The menu MUST have "Move to Songs" for an article and a subtitle, "Take out of Songs" for a song, and none of them for a generated lesson. The server MUST refuse it for a generated lesson too.
- **FR-013**: A move MUST change only the mark. Lines, title, level, place, cards, dates, audio, meanings, breakdowns and the moment of adding MUST stay.
- **FR-014**: After a move, the page MUST show what the table "After the tap" of the guide says, with "Undo" when the row leaves the open filter.
- **FR-015**: "Moved" and the line with "Undo" MUST stay until another filter is chosen, another lesson is moved, or the page is left. They have no timer.
- **FR-016**: After a refused move, the row MUST be as before, with the reason of the guide.
- **FR-017**: The focus MUST never get lost, and a screen reader MUST hear the sentence of the guide, once.

### Lines that come back

- **FR-018**: A breakdown MUST count for all lines of the same lesson that have the same Korean and the same meaning, in the same language and with the same number of the form.
- **FR-019**: When there are several, the newest one MUST count. This is also so for "There is nothing to break down here."
- **FR-020**: Nothing MUST be copied for this, and no table of the breakdowns changes. Old breakdowns count at once.
- **FR-021**: For equal lines with the same meaning, in one language, only one request may run at a time. Every other tap MUST wait for it, also from another device.
- **FR-022**: After the answer, each line that waited MUST look again at its own Korean and meaning. When the first line was changed in the meantime, the answer MUST still be saved for the other one.
- **FR-023**: The open lesson MUST show a new breakdown at all equal lines, without a reload.
- **FR-024**: The meanings MUST be made as before, for all lines together.

### The word "line"

- **FR-025**: For a song, these texts MUST say "line" in the place of "sentence". For all other lessons they MUST NOT change:

| Where | For a song |
|---|---|
| Library | "38 lines", "1 line" |
| Delete | "The lesson and its 38 lines go away.", "The lesson and its line go away." |
| Today | "Read from line 7", "line 7 of 38" |
| Edit lesson, at the top | "38 lines" |
| Edit lesson, the changes | "1 line changed, 1 new.", and the same for new and deleted ones |
| Edit lesson, buttons | "Add a line here", and the hidden names "Add a line after line 3", "Add a line at the start", "Line 3", "Delete line 3" |
| Edit lesson, other texts | "Write a line", "Add at least one line. Then you can save.", "The lines could not be loaded." |
| The question about lost cards | "They come from lines that you changed or deleted." |

### Always

- **FR-026**: No task text for Claude may change, and nothing in this phase asks Claude by itself.
- **FR-027**: No card, no review date and no study day may change.
- **FR-028**: No text and no title of a real song may be in the repo.

## What is saved, and where

**One new column** in the table of the lessons, `content_library_items`:

| Column | What is in it |
|---|---|
| `is_song` | 1 for a song, else 0. All old lessons get 0 |

No old table is built again, and no old row changes. The kind of the source stays "Pasted text", because that is where it comes from.

### The version before, after `npm run deploy -- --back`

- It does not know the column, and works as before.
- A song shows as "Article" or "Subtitle" again. Nothing is lost.
- A lesson that is added in that time is no song.
- A line has only the breakdown that was made at this line.
- After the next deploy, all songs are back under "Songs".

## Data Ownership & Learning Load Impact

- **Local data**: one mark for each lesson, on the owner's server.
- **Source**: the owner pastes the text. Sona does not look for song texts. The lesson keeps that it was pasted, and can be edited.
- **Review load**: none. No card comes by itself.
- **Reading and listening**: a song is read and played as each lesson.
- **Without Claude or the voice**: adding, moving and reading work. Saved meanings and breakdowns show.
- **What goes out**: nothing new. The meanings and breakdowns ask Claude as today, only after a tap.

## Cost

| | |
|---|---|
| Build and tests | $0. No paid test is needed |
| Each breakdown of a line that comes back | $0 in the place of about $0.03 |
| All meanings of a new song with 38 lines | About $0.02 once, as today. An estimate, not measured |

## Success Criteria

- **SC-001**: An invented song with 14 lines, English parts, empty lines and full stops has exactly these 14 lines after saving.
- **SC-002**: The tests of today for the cutting of a normal text pass without a change.
- **SC-003**: After a move and after "Undo", all data except the mark is letter for letter the same.
- **SC-004**: With a saved breakdown, no equal line of the lesson makes a request to Claude. Two taps at the same time make one.
- **SC-005**: At 320, 360, 390, 641, 768, 1200, 1300 and 1440 px, all five filters stand on one line and nothing is cut, light and dark.
- **SC-006**: In a copy of a backup, the new column changes no old row. The version before opens this copy with songs in it, and reads, edits and deletes them.
- **SC-007**: For an article, no text on any page has changed. Only the small text of "Paste Korean text" is new.

## Who tests what

**By the session, with invented texts and a pretend Claude**

1. Tests first, and they fail: the cutting, the title, the same text, the filter, the addresses, the move and all its ends, the shared breakdowns, two taps, an edit while Claude writes, and the word "line".
2. All tests with Node 26, the type check, the builds and the container test, because the server and the data change.
3. The pages in Edge next to the drawings, at the widths of SC-005, light and dark.
4. By hand from start to end: paste a song, read a line, break down a chorus, save a word, review it, edit the song, move it and take it out.
5. A copy of a backup: the new column, the numbers before and after, and the version before on the same copy. Only numbers are read out. The copy is deleted.
6. The Android emulator, not at the same time as all tests.

**By the owner, after the deploy**

1. On the phone: "Move to Songs" for one old song under "Articles", then "Undo", then again.
2. On the Mac: move the other old songs.
3. Paste a new song, and compare the number of lines.
4. In this song: "Meaning" and then "Break it down" at the first chorus, about $0.05 together. Then open the second chorus: the table is there at once.

*Done on 2026-12-28, after the deploy. The owner's answer: "All works".*

**Nobody tests**: a real iPhone and a real screen reader.

## Steps with their own yes

1. **[YES]** This spec, with the open choice. *Yes on 2026-12-27*
2. **[YES]** The code. Just before, `git status` must show no work of another session.
3. **[YES]** The commit. The rules of the design move into `DESIGN.md` in the same change.
4. **[YES]** The deploy. The exact change is shown first.

Only a yes that the owner types counts.

## Assumptions

- The owner is the only user, with one Mac and one Android phone with Chrome.
- Equal lines with an equal meaning have the same grammar. A reason can still speak about the line before. "Make it again" helps, and then counts for all equal lines.
- The owner sees in the number of lines when a text was copied in a strange way.

## Checked before this spec

- The code of adding, cutting, the Library, the menu, Edit lesson, Today, the addresses, the migrations and the breakdowns, on the commit `b1cb384`. `git status` was clean, and `main` was level with GitHub.
- The two cutting faults, the title, and the new column on an empty database, with a small script outside of the repo.
- The numbers of the old songs and of the lines that come back are from the plan. They were read from a copy of the backup of 2026-12-27, 19:48.
- **Not checked yet**: the new column and the version before on a copy of a backup. This comes with the code.
