# Feature Specification: Listen and Build

**Created**: 2026-12-27 | **Status**: The owner said yes to this spec on 2026-12-27, with the advice for A to D, and to the code on the same day. Live since 2026-12-27. The owner tested it on the same day.

**Changed later**: [042](../042-listen-and-build-waits/spec.md) (Phase 22) changes choice D ("A refresh starts a new round"), "known only while the page is open" in choice C, and "Nothing is saved". A round then waits until it is finished.

**Input**: Phase 15. The owner hears a line without text, then taps its words in the order of the voice. A round has 5 lines.

## Why

Reading in Sona always shows the text while the voice speaks. So the eyes help the ears. Here the ears must do the work first.

**The result**: "Start" on Today opens a round. The voice says a line, and there is no text. Then its words stand there, mixed. The owner
taps them in the order of the voice, and hears the line again as often as needed. After "Check", the real line stands there with its signs and its
English. After 5 lines the round is done.

## Decided by the owner (2026-12-26)

- It starts on Today, as its own part, with lines from all lessons that the voice already said.
- Sona checks after all words are placed, with "Check".
- The words show only after the voice said the line once.
- Nothing is saved: no score, no count, no study day, no change to cards or review dates.
- After "Next line" the voice starts by itself. Only the first line of a round needs "Play the line", also in a round of "5 more lines".
- When the browser refuses the sound, or the clip is slow or missing, "Play the line" stands there as the way out, and nothing is red.
- The design in the pictures.
- **Not in this phase**: lines of one lesson, hard lines that come back, dragging, typing.

## The four choices

The owner took the advice for all four on 2026-12-27, and changed none of the small rules below.

| | Question | Decided | Not taken |
|---|---|---|---|
| A | What does the large button say on the last line? The drawings do not show it | **"Finish"**. There is no next line | "Next line", as on the other lines |
| B | Where does the link to the lesson open it? | **At the owner's place in that lesson**, as each other link to a lesson. A round then changes nothing | At this line. That is nicer to look at, but the place where the owner stopped reading is lost |
| C | Which lines come in the next round? | **By chance, but not a line of the round before.** That is known only while the page is open | Not one line again until all were there. Also possible, but only until the page is closed |
| D | Back, and a refresh, in the middle of a round | **Back leaves without a question. A refresh starts a new round.** Nothing is lost, because nothing is saved | A question first, as with a text that is not saved |

## Small rules that the designer set alone

The plan did not say these points. The owner saw only point 7. Each of them can be changed with one word.

1. **The empty paper tells nothing.** It has a fixed number of squares, so nobody can count how many letters are missing. A free place between words is
   always 2 squares wide, also when a word of 5 letters belongs there.
2. **Words that stay after "Check" cannot be taken back.** They are right, so they are written now.
3. **"Next word" fills the first place that is not right.** When another word stands there, that word goes back. The other placed words do not
   move.
4. **A word keeps its place and its number.** After a tap, a thin dashed frame stays where the word was. So the other words do not jump, and their
   number keys stay the same.
5. **"Next word" and "Show the line" come together with the words**, not before. So the first listen cannot be skipped.
6. **When the voice stops working while the owner builds**, the words stay, and "Check" stays the main button. "Next line" is there only
   when the first listen fails.
7. **On Today on a wide screen**, "Words you saved last" shows 3 words, not 5, to make room. *The owner saw this one.*
8. **In a low phone window** (less than 760 px), the row at the bottom is 72 px high, not 104. Then 10 words fit on 390 × 680 px without
   scrolling.
9. **The screen reader does not read "Listen. The words come after the voice."** when the voice starts by itself. Else two voices speak at the
   same time.

## Small rules that are new in this spec

The plan and the drawings do not say these either.

1. **Red only after a tap.** When the voice should start by itself and does not, "Play the line" comes back, and nothing is red. The red text
   "The voice does not play." comes only after the owner pressed Play.
2. **"Play the line" comes back after 3 seconds** without a voice. From then on Sona waits for the tap. A late clip does not start by itself.
3. **A pause in the first listen**: Play goes on at the same place. The words come when the voice reached the end.
4. **Enter never moves a word.** It is always the large button. Space presses the button that has the focus.
5. **Backspace takes back the word that was placed last in time**, also when it stands in the middle.
6. **"Next word" never gets grey.** A grey button would tell that the order is right already. When all is right, it shows the line, as "Check" does.
7. **A word that is there two times**: "Next word" takes the copy that is not placed yet, so nothing on the paper moves.
8. **Each line that was left counts at the end**, also with "Show the line" or without a voice. "Five lines done." means only that the round is over.
9. **A line counts as heard when the voice said at least one of its words** in a lesson. That is how Sona writes it down today.
10. **The page without any line** can only be opened by its address, or with old numbers on Today. It says "No lines to build yet." and "Play a lesson
    first. Its lines come here." with "Back to Today".
11. **The address is `/listen`**, and the browser tab says "Listen and build".
12. **"Next line" works half a second after the line is there.** The drawings say "at once". But "Check" and "Next line" are the same place, so a double tap
    would skip the line.

## Words

- **Line**: one sentence of a lesson.
- **Word**: what stands between two spaces, with its ending: 우산이. Also "3시에". Not smaller, because Sona has no safe way to cut a Korean word.
- **Signs**: full stops, commas, question marks, quotes, brackets, dashes and the like.
- **To place**: a tap puts the word on the paper.
- **Round**: up to 5 lines. Not the round of Review, and not its number in Settings.
- **First listen**: the voice says the line for the first time, to its end.
- **The answer**: the right order, the line, its signs, its number of letters, its English and the name of its lesson.
- **To be right**: a word is right when its text is the text of that place in the line.

## User Scenarios & Testing

### User Story 1 - Hear a line and build it (Priority: P1)

The owner hears a line without text, taps its words in order, and sees the real line.

**Why this priority**: this is the phase. Without it, nothing else is useful.

**Independent Test**: open `/listen` with invented lines and a pretend voice, and build one line.

**Acceptance Scenarios**:

1. **Given** the first line, **When** it opens, **Then** there is no word, only empty paper and "Play the line".
2. **Given** the first listen, **When** the voice ends, **Then** the words stand there, mixed and without signs.
3. **Given** the words, **When** the owner taps one, **Then** it is written on the first free place. A tap on a placed word takes it back.
4. **Given** all words placed in the right order, **When** the owner taps "Check", **Then** the line stands there with its signs, and the voice says it once more
   with the yellow word.
5. **Given** two right words and then a wrong one, **When** the owner taps "Check", **Then** the page says "Not the order of the voice yet." The first 2 words stay, and the
   others go back.
6. **Given** the words, **When** the owner taps "Next word", **Then** the next right word is written.
7. **Given** the words, **When** the owner taps "Show the line", **Then** the same page comes as after the right order.
8. **Given** a word that is there two times, **When** the two are changed with each other, **Then** the order is still right.

---

### User Story 2 - A round from Today (Priority: P1)

One tap on Today starts a round of 5 lines. It has a small end.

**Why this priority**: without it, nobody finds the page.

**Independent Test**: make lessons with heard lines and saved clips, open Today, play a round.

**Acceptance Scenarios**:

1. **Given** at least one line to use, **When** Today opens, **Then** the part "Listen and build" is there, without a number.
2. **Given** no line to use, **When** Today opens, **Then** the part is not there, and Today looks as now.
3. **Given** line 1 is done, **When** the owner taps "Next line", **Then** the voice of line 2 starts by itself.
4. **Given** the last line is done, **When** the owner taps the large button, **Then** the page says "Five lines done." and offers "5 more lines".
5. **Given** only 3 lines to use, **When** the round ends, **Then** the page says "Three lines done." and has only "Back to Today".
6. **Given** "5 more lines", **When** the new round opens, **Then** it waits for "Play the line", and has no line of the round before.

---

### User Story 3 - The voice does not start (Priority: P2)

A browser can refuse a sound, and a clip can be slow or gone. The round goes on.

**Why this priority**: it is rare, but without a way out the round is stuck.

**Independent Test**: a pretend browser that refuses the sound, a clip that comes late, and a clip that is gone.

**Acceptance Scenarios**:

1. **Given** a browser that refuses, **When** line 2 opens, **Then** "Play the line" stands there and nothing is red.
2. **Given** a clip that comes after 5 seconds, **When** 3 seconds are over, **Then** "Play the line" stands there. After a tap the voice speaks.
3. **Given** a clip that is gone and cannot be made, **When** the owner taps "Play the line", **Then** the reason stands there in red, and the large button is "Next line".
4. **Given** words on the paper, **When** "Hear it again" fails, **Then** the words stay, and "Check" works.

---

### User Story 4 - The round stays (Priority: P2)

The phone locks, or a new version of Sona comes. The round is not lost.

**Why this priority**: a phone locks often, and to start again is annoying. But without it, the exercise still works.

**Independent Test**: place 2 words, hide the page for 6 minutes, change the version of the server, show the page again.

**Acceptance Scenarios**:

1. **Given** line 3 with 2 placed words, **When** the owner comes back after 5 minutes or on a new day, **Then** the line and the 2 words are still there.
2. **Given** another version on the server, **When** the owner comes back to an open round, **Then** nothing loads again. It happens on the next page.
3. **Given** "5 more lines", **When** there is another version, **Then** the new round starts without loading Sona again.

---

### User Story 5 - The English of the line (Priority: P3)

After the line is there, the owner reads what it means.

**Why this priority**: the exercise works without it, and most of these lines have no saved English yet.

**Independent Test**: one line with saved English and one without, and a pretend Claude.

**Acceptance Scenarios**:

1. **Given** saved English, **When** the line is there, **Then** the English stands under it, without a tap.
2. **Given** no saved English, **When** the line is there, **Then** the button "English" stands in its place, and nothing is asked.
3. **Given** a tap on "English", **When** Claude answers, **Then** the English stands there. The other lines of that lesson have theirs too, also in this round.

---

### Edge Cases

| Case | What happens |
|---|---|
| A word comes two times | It is there as two words. Both are the same, so it does not matter which one comes first. 25 of the 252 lines have this |
| All words of a line are the same, such as 네 네 네 | The line is left out. Each order would be right |
| A line has no saved clip in the chosen speed | It is left out when the round starts |
| 1 to 4 lines to use | The round is shorter. The squares, "line 1 of 3" and the end show the real number |
| No line to use | No part on Today. By its address, the page says so (new rule 10) |
| The same text in two lessons | It comes once in a round. The copy with saved English counts first, then the one that was heard last |
| A line was edited after it was heard | It is used only when the new text has a clip. The clip belongs to the text, so the voice always says what the owner builds |
| A line, or its lesson, was deleted | It is not used. What was heard is deleted with it, as now |
| A line is edited or deleted while it is in an open round | The round keeps the old text and the old clip, and it can be built to the end. The voice never says the new text |
| The same, and then the other speed | There is no clip for that. The reason stands there in red: "This sentence is not in the lesson any more.", or "This line was changed." |
| The same, and then "English" | "This line was changed.", without "Reload". A reload would end the round |
| The same, and then the link to the lesson | The lesson opens. When it is gone, the page for a missing lesson opens, as now |
| Another speed in the middle | A missing clip is made then. That is $0. When that fails: the reason in red, and the other speed still works |
| The speed changes while the voice speaks | The line starts again in the new speed. When it is silent, nothing starts |
| Line 1, and Slow or Normal | The speed is not there before "Play the line", as drawn. It comes with the voice |
| Headphones or another app stop the voice | This is a pause. It is no error |
| The voice breaks off in the first listen, and it started by itself | "Play the line" comes back, and nothing is red |
| "Next line" while the voice still speaks | It stops, and the next line starts |
| A tap on a word while the voice speaks | The voice goes on |
| "Check" while the voice speaks | Not the order: the voice goes on. The right order: the voice starts at the first word |
| Two fast taps on "Check" | The first one checks. "Next line" does not react in the first half second, so the line is not skipped |
| Enter is held down | It counts once |
| The server does not answer in a round | The words, "Check" and "Show the line" work. Only a new clip, the English and "5 more lines" need the server |
| The round cannot be loaded | The reason and "Try again", as on the other pages. With "5 more lines", the reason stands above that button |
| The login ended | The login page opens at the next request, as now, and then a new round. It is rare: a login lasts 30 days after the last visit |
| Two windows with a round | They know nothing of each other, and need not |
| Back from the lesson of the link | A new round starts |

## Requirements

### Today

- **FR-001**: Today MUST show the part "Listen and build" with "Hear a line, then put its words in order." and the button "Start", when there is at least one
  line to use. It MUST stand under the lesson, and above the saved words.
- **FR-002**: It MUST NOT show a number of lines, or a text that sounds like a duty. "Show the meaning" MUST stay the only filled button. Without a card to
  review, the button of the lesson stays the filled one.
- **FR-003**: From 1200 px, "Words you saved last" MUST show 3 words when the part is there, and 5 without it.

### Which lines

- **FR-004**: A line can be used only when all of this is true:
  - the voice said it in a lesson
  - it has 3 to 10 words after the signs are gone, and at least 2 different ones
  - it has Korean, by the rule that Sona has already (`hasKorean`)
  - its text of now has a saved clip, with its file, in the chosen speed and the voice of now
- **FR-005**: A round MUST have 5 lines, or fewer when there are not enough. They are chosen by chance from all lessons, and go from few words to many. The
  same text comes only once.
- **FR-006**: "5 more lines" MUST NOT bring a line of the round before.
- **FR-007**: To choose lines MUST NOT ask Claude or the voice service.

### The words

- **FR-008**: Quotes and brackets are taken out of each word, and all other signs at its start and its end. A sign between two letters or digits stays, as in
  "3.5". What has only signs is not a word.
- **FR-009**: The mixed order MUST NOT be the right one, also not by the text of the words.
- **FR-010**: A word is placed on the first free place. A tap on a placed word takes it back, and leaves a free place when other words stand after it.
- **FR-011**: Each word MUST keep its place and its number from the first listen until the line is there.
- **FR-012**: "Check" MUST work only when all words are placed. Until then it is at 45%, and a tap does nothing.
- **FR-013**: "Check" MUST compare the text of the words, place for place. When all are right, the line comes. Else the right words from the start up to the first
  wrong one stay, and all others go back.
- **FR-014**: Sona MUST NOT say or show anything about right or wrong before "Check", "Next word" or "Show the line".
- **FR-015**: "Next word" MUST write the right word in the first place that is not right. That word and all before it stay. A word that stood there goes back. When
  the right word stood in a later place, that place gets free. Sona still waits for "Check".
- **FR-016**: "Next word" and "Show the line" MUST work without a limit, and nothing counts them.

### The voice

- **FR-017**: The first line of each round MUST wait for "Play the line". On each other line the voice MUST start by itself after "Next line".
- **FR-018**: The words MUST show only after the first listen. When the page cannot play the line after a tap, they do not come.
- **FR-019**: When a voice that should start by itself does not speak after 3 seconds, is refused, has no clip or breaks off, "Play the line" MUST come back with the text
  of line 1. Nothing is red.
- **FR-020**: When the first listen fails after a tap, the reason MUST stand there in red, with Play and "Next line".
- **FR-021**: When the voice fails later, the reason MUST stand above the paper. The placed words, the other words and the large button stay as they are.
- **FR-022**: The voice MUST be there without a limit in each step: Play or "Hear it again", Pause, Slow and Normal. The speed is the same setting as in lessons and Review.
- **FR-023**: After the line is there, the voice MUST say it once more from its first word, with the yellow word. "Next line" does not wait for the voice. It works
  after half a second.
- **FR-024**: The voice MUST say the text that the owner builds, also when the line was edited in the meantime.
- **FR-025**: One voice at a time. It stops when the owner goes to the next line or leaves the page.

### The answer stays hidden

- **FR-026**: Until the order is right, or the owner taps "Show the line", the answer MUST NOT be anywhere in the page: not in a text, a label, a title, the name of the
  browser tab, a message of the phone about the sound, or a hidden part for the screen reader.
- **FR-027**: Until then, no word is yellow, and the empty paper MUST look the same for each line. The number of words MUST NOT show before the first listen ended.
- **FR-028**: The words MUST stand in the page in the mixed order, and nothing with them tells their right place.

### After the line, and the end

- **FR-029**: With the line, the page MUST show its saved English and the name of its lesson as a link. Without saved English, the button "English" stands in its place.
- **FR-030**: "English" MUST work as in Reading ([019](../019-english-for-each-line/spec.md)): for the whole lesson at once, saved, with the same limit, reasons and "Try again". Only a tap may ask for it.
- **FR-031**: The end MUST show one red square for each line, the real number in the title, and the real number in "5 more lines". With no more lines, only
  "Back to Today" is there, and it is filled.
- **FR-032**: The end MUST NOT show a score, a study day, or how often a hint was used.

### Nothing is saved, and the round stays

- **FR-033**: A round MUST NOT change lessons, places in lessons, cards, review dates, study days, or the list of what the voice said (`exposure_log`).
  Only three things may be saved: the speed, a clip that was missing, and the English after a tap.
- **FR-034**: An open round MUST NOT change by itself: not after 5 minutes away, not on a new day, and not with new numbers.
- **FR-035**: Sona MUST NOT load again for another version while a round is open, also not with "5 more lines". It does so at the next page.
- **FR-036**: The page MUST have its own address. The app and the server both know it. Without a login it does not open.
- **FR-037**: The menus MUST be hidden in a round, and be there on the end page, with "Today" marked and the number of cards after Review.

### Keys, touch and screen reader

- **FR-038**: The keys, on a computer:

  | Key | What it does |
  |---|---|
  | 1 to 9, and 0 for the tenth | Places the word with that number. A word that is placed already: nothing |
  | Backspace | Takes back the word that was placed last. Not a word that stays |
  | Enter | The large button: "Play the line", "Check", "Next line" or "Finish". While it is grey: nothing |
  | H, also with a Korean keyboard (ㅗ) | The voice button |
  | Space | The button with the focus |

- **FR-039**: Enter MUST be the large button also when the focus is on a word, on a placed word or on the voice button. On any other button and on the link,
  Enter presses that one, as everywhere.
- **FR-040**: The keys MUST do nothing while a question is open, with Ctrl, Cmd or Alt, or when a key is held down.
- **FR-041**: The focus MUST never get lost. When a word goes to the paper with Space, the focus goes to the next word, and after the last one to "Check". When a
  placed word goes back, the focus goes with it. After "Show the line" it is on the large button. On a new line it is
  on the voice button, or on "Play the line".
- **FR-042**: Each word MUST be a button with its whole text, marked as Korean. After it is placed, the screen reader says for example "학교에, place 3 of 5". A free place is
  "place 3 of 5, free".
- **FR-043**: The text above the paper MUST be read when it changes, but not "Listen. The words come after the voice."
- **FR-044**: Each touch area MUST be at least 44 × 44 px, also where the drawn button is smaller. With `prefers-reduced-motion`, nothing moves.

## The texts

Sizes, colours and places are in the design guide, "Planned, not built: Listen and build", and its pictures. A phone has the shorter texts of the pictures.

| Step | Text above the paper |
|---|---|
| Line 1, and the way out | "First you only listen. The words come after the voice." |
| The first listen | "Listen. The words come after the voice." |
| Build | "Put the words in the order of the voice." |
| Not the order, from 641 px | "Not the order of the voice yet." and "The first 2 words stay. Hear it again, then go on." |
| Not the order, on a phone | "Not the order of the voice yet." and "The first 2 words stay. Hear it again." |
| The same with one word, or with none, from 641 px | "The first word stays. Hear it again, then go on.", or only "Hear it again, then go on." |
| The same, on a phone | "The first word stays. Hear it again.", or only "Hear it again." |
| The line | "This is the line." |
| No voice after a tap, from 641 px | In red "The voice does not play." or the reason of the server. Then "Press Play to try again, or go on with the next line." |
| No voice after a tap, on a phone | The same, and then "Press Play, or go on with the next line." |
| No voice, later | Only the red text |
| No line to use. New | "No lines to build yet." and "Play a lesson first. Its lines come here." |

- **Another word order is never called wrong.** Korean word order is free in many lines, so another order can be good Korean. The page speaks only about
  the voice. The words "wrong", "mistake", "bad", "right", "correct" and "good" are nowhere.
- When a clip needs longer than 500 ms after a tap on Play, "Loading..." stands there, as in Reading: in the place of "Play the line", later in the place of "Hear it
  again", and on a phone later at the top right in the place of "2 of 5". The yellow button shows Pause, and a tap on it stops the wait.
- On the last line, "or go on with the next line." is "or finish." (choice A). On a phone: "Press Play, or finish."
- The page without a line has the menus, with "Today" marked. "Back to Today" is the filled button.

## The points of the plan, answered

| Point | Answer |
|---|---|
| The next line starts by itself | Yes. One player is used for the whole round, because a phone allows the sound only where a tap started it once. The next clip is loaded one line ahead, so there is almost no wait |
| The browser refuses the sound | "Play the line", nothing red (FR-019). Red only after a tap (FR-020) |
| Enter is "Check", but also presses the button with the focus | Enter never moves a word, and it is the large button also from the voice button (FR-039). That one is important: from line 2 on, the voice button has the focus |
| A new version of Sona | No reload in a round (FR-035). An open page loads again only on Today, or at the next page. So "Start" can bring the new version first, before the round |
| Coming back after 5 minutes | The round stays, with its placed words (FR-034) |
| An edited or deleted line | Used only when the new text has a clip. In an open round, the old text and its own clip stay (FR-024) |
| Back, Forward and a refresh | Choice D. Forward opens a new round too |
| Lines with numbers or English words | The word is what stands in the text: "3시에", "TV를". 6 of the 252 lines have a word without Korean |
| Which lines come next | Choice C |
| Today's texts | "Listen and build", "Hear a line, then put its words in order.", "Start". No number (FR-002) |

## What did not fit

| Found in the plan, the drawings or the code | Answer |
|---|---|
| The drawing of line 2 without a voice is red. The owner said that nothing is red when the voice does not start by itself | Both are right: red comes only after the owner pressed Play |
| The way to get a clip in Reading asks with the name of the line. After an edit it gives the clip of the new text | A round needs the clip of its own text. The answer of the server has it already, and for another speed the page sends its text too |
| `exposure_log` is also used to choose words for "Lesson from your cards" | A round must not write there (FR-033) |
| The English note of Reading has texts such as "The voice stops after this line." and "Reload" | They do not fit here. The voice does not wait for the English in a round |
| "The words are not in the page" is not the same as "nobody can find them" | The page must know the answer, or "Check" would need the server each time. So the answer is in the memory of the browser, and only the tools for developers show it |
| The design guide does not have the shorter texts of the phone pictures | They stand in this spec |

## Data Ownership & Learning Load Impact

- **Learner data**: **no new table, no migration, no change of a row.** What a round needs is there already: the lines, what the voice said, the clips with the
  times of their words, and the English. The page forgets the round when it closes.
- **No new package**, no new key, no program in the background.
- **New between page and server**: one request for a round, one for a clip of a text in another speed, and one yes or no in the answer for Today.
- **Outside services**: none in a normal round. A missing clip sends one line to Azure, and "English" sends lines of that lesson to Claude, both as in Reading today.
- **Source**: each line keeps the name of its lesson, with a link. The line itself is edited in its lesson.
- **Review load**: none. No card, no date, no round of cards and no number of waiting lines. After a week without it, nothing waits.
- **Reading and listening**: only lines that were heard in a lesson come back, so it is the same material for the ears.
- **Without outside services**: a round works without any key. Without saved clips there is no part on Today, and all else works as now.
- **Way back**: the version before does not know the page and shows "page not found" for its address. No data has to be changed.

## Cost

| | Cost |
|---|---|
| A round, with all of its voice | **$0.** Saved clips, and no AI |
| Another speed, when that clip is missing | $0. Azure is on the free tier. All missing clips together are about 360 letters, and 500,000 are free each month |
| "English" for a lesson without it | About $0.014 for 30 lines, once for each lesson, **only after a tap** |
| All tests while it is built | $0, with invented lines, a pretend Claude and a pretend voice |

## Success Criteria

- **SC-001**: From Today, the owner hears the first line after two taps.
- **SC-002**: After "Next line", the voice speaks within one second on the owner's phone, without a tap.
- **SC-003**: In each step before the line is there, a search through the whole page finds no part of the answer.
- **SC-004**: After a round, the tables of lessons, cards, reviews, study days, places and heard words are the same as before.
- **SC-005**: A round with saved clips sends no request to Claude or Azure.
- **SC-006**: 10 words fit on 390 × 680 px without scrolling, and nothing is cut at 320 px.
- **SC-007**: After 6 minutes in another app, the round is at the same line with the same placed words.
- **SC-008**: A round can be played from start to end with only the keys.
- **SC-009**: Today without the part, Review and Reading look the same as before.

## Who tests what

**By the session, with invented lines, a pretend Claude and a pretend voice**

1. Tests first, and they fail: which lines are chosen, how a line is cut into words, the mixed order, "Check" and "Next word", the hidden answer in each step, the
   voice and its way out, the keys and the focus, coming back, another version, the address with and without a login.
2. All tests with Node 26, the type check, the builds, and the container test, because the server changes.
3. The page in the browser at 1440, 768, 641, 390 and 320 px, light and dark, and in the low window, next to the pictures.
4. What a screen reader gets: the list of all names and texts of the page in each step. **This is not the same as hearing it.**
5. A copy of a backup: how many lines can be used, and that a round changes none of the tables in SC-004. The copy is deleted after that.
6. The Android emulator (Android 16, Chrome), not at the same time as all tests: the voice that starts by itself, in a tab and from the icon. The way out with a slow clip. Coming back after
   a lock.

**Only the owner, after the deploy, about ten minutes**

1. On the Android phone, from the icon: one round. Does the voice of line 2 to 5 start by itself? Is the sound good?
2. On the phone: are the words easy to tap with one hand, also in a line with many words?
3. On the phone: lock it in the middle of a line, unlock it, and go on.
4. On the Mac: one round with only the keys, once with the Korean keyboard. H and the numbers must work.
5. After some days: is it useful for the ear, too easy or too hard? No test can say that.

*Result on 2026-12-27: the owner says that steps 1 to 4 all work. Step 5 needs some days.*

**Nobody tests**: a real iPhone, and a real screen reader, unless the owner asks for it.

## Steps with their own yes

1. **[YES]** This spec, with the choices A to D. *Yes on 2026-12-27.* After it: a message to the designer about "Finish" and the page without a line, then `plan.md` and `tasks.md`.
2. **[YES]** The code, after the owner saw the plan and the tasks. The rules of the design move into `DESIGN.md` of the repo in the same change.
3. **[YES]** The commit.
4. **[YES]** The deploy. The exact change is shown first.

There is no paid test in this phase.

## Assumptions

- The owner is the only user, with one Mac and one Android phone with Chrome.
- 3 seconds, 3 to 10 words and 5 lines are fixed numbers. There is no setting for them.
- A good reader can guess a part of the order, because Korean puts the verb at the end. That is why the words come after the voice, and the lines get longer.

## Checked before this spec

- The code of Today, Review, the addresses, the player, the clips, the English and coming back, on the last commit `2ec64e9`.
- The design guide and its pictures: Today, each step, the end, the phone, the low window and 768 px.
- **The numbers**, in a copy of the backup of 2026-12-27, 05:40. The copy is deleted, and no text was read out:

  | Lines | Number |
  |---|---|
  | All, in 17 lessons | 334 |
  | With Korean and 3 to 10 words, by the rule of FR-008 | 252 |
  | Of these, the voice already said them | 121, from 15 lessons |
  | Of these, with a clip in Slow | 108, and 105 different texts |
  | Of these, with a clip in Normal | 113, and 110 different texts |
  | Of the 121, with saved English | 27 |

  The longest word has 7 letters. No word of these 252 lines has a sign inside, and no line has only equal words. So these two rules are for later lessons.
- **Not checked yet**: if Chrome on Android lets the voice start by itself after "Next line". It should, because the owner tapped on the page before. The
  emulator shows it while it is built, and the real phone after the deploy.
