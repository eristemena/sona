# Feature Specification: Redesign

**Feature Branch**: none (work is done on `main`)  
**Created**: 2026-12-25  
**Status**: Accepted by the owner on 2026-12-25  
**Input**: User description: "Sona gets a new, calm look based on Korean squared manuscript paper, with
notes in red pen, and a blackboard version for dark mode. Each screen has one clear main action. After a
break, the learner sees an easy way to start, not a big number of waiting cards. In a lesson, the spoken
word, the chosen word and the current sentence are easy to see, and the meaning of a word does not cover
the text. Every screen is easy to use on a desktop and on a phone. The learner starts with 5 cards and can
change it. Audio goes on to the next sentence. The list of lessons shows the place in each lesson. Cards
can be rated with number keys. An action that failed never looks like a success, and new text is not lost
when the login ends."

One spec for five parts. Each part goes live by itself, before the next one starts:

| Part | What | User story |
|---|---|---|
| 1 | Safe actions, in the look of today | 1 |
| 2 | The new look on all pages | 2 |
| 3 | Today and Review | 3 |
| 4 | Reading and Edit | 4 |
| 5 | Library, Add a lesson, Settings | 5 |

"The guide" is the design guide of design A, manuscript paper. It is final since 2026-12-25 and replaces
`DESIGN.md` in this repository at the start of part 2. If an image and the guide disagree, the guide wins.

## Clarifications

### Session 2026-12-25

All decided by the owner.

- Q: Which design? → A: Design A. Light is "Paper", dark is "Blackboard". The logo is 소나 in two squares.
- Q: Do lessons open with squares? → A: Yes. The switch remembers the last choice.
- Q: Which new features? → A: Start with 5 cards and a setting for it, the first card on Today, audio goes
  on, the place in each lesson, number keys, the switch for squares. A word list at the end of a review
  comes later, not in this phase.
- Q: When is a day a study day? → A: After the first rated card. The 3 older days with a saved rating count
  too, so Today starts with 13 study days.
- Q: What happens to "Max LLM calls per session"? → A: It goes away. It did nothing. The fixed limit stays.
- Q: What happens to the daily goal? → A: It goes away in part 3.
- Q: When is a lesson finished? → A: When its last sentence was played or chosen. Opened again, it starts at
  sentence 1. The Library keeps "finished" until sentence 2 is played or another sentence is chosen.
- Q: Which lesson does Today offer? → A: The last one that is not finished. If all are finished: "Read again".
- Q: What if the saved sentence was deleted? → A: The lesson opens at the next sentence that is left, or at
  the last one if there is none after it. No message, and this does not finish the lesson.
- Q: May "Keep playing" make missing audio by itself? → A: Yes, one sentence ahead.
- Q: Where is the web address of an article? → A: On the Edit page.
- Q: How are lessons sorted? → A: By "Last read" at first.
- Q: What shows that the server cannot be reached? → A: The message stands in the page, next to what failed. The
  bar at the top goes away in part 2, because it covers the header.
- Not in this phase: working without a connection, a home screen app, a change to when cards come back.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Nothing I do gets lost or looks saved when it is not (Priority: P1)

A failed rating looks like an error, and I can choose again at once. When my login ends, my new text stays on
the screen. One card is enough for a study day. I can review with only the keyboard.

**Why this priority**: Both problems were seen in a test on 2026-12-25. They need no new design, so they go
live first, in the look of today.

**Independent Test**: Make the server refuse a rating, end the login during an edit, and rate one card.

**Acceptance Scenarios**:

1. **Given** an open answer, **When** the rating cannot be saved, **Then** the reason is shown as an error, the
   same card stays open with its answer, and the four ratings can be used.
2. **Given** a rating that was saved while its answer got lost, **When** I rate again, **Then** Sona says "This
   card was already reviewed.", the next card opens, and the card is counted once.
3. **Given** the details of a card, a known word or an undo cannot be saved, **Then** this is shown as an error
   with its reason too. An open form stays open with its text, and Undo can be used again.
4. **Given** new text in Edit lesson, Add a lesson or Edit card, **When** the login has ended, **Then** the page
   and my text stay, also when another request than Save finds it out, and Sona says: "Your login ended. Copy
   your new text, then reload the page."
5. **Given** that message, **When** I discard my new text, **Then** the login page opens.
6. **Given** no unsaved text, **When** the login has ended, **Then** the login page opens, as today.
7. **Given** no rating today, **When** I rate one card and stop, **Then** today is a study day, and Home shows
   it in the streak and in the week.
8. **Given** a study day, **When** its cards are deleted, **Then** it is still a study day.
9. **Given** Settings, **Then** "Max LLM calls per session" is not there.
10. **Given** a closed card, **When** I press space, **Then** the answer opens. **Given** an open answer,
    **When** I press 1, 2, 3 or 4, **Then** the card gets Again, Hard, Good or Easy once.
11. **Given** a text field has the focus, or a question or the card form is open, **When** I press these keys,
    **Then** no answer opens and no card is rated.

---

### User Story 2 - The whole app looks like one calm paper (Priority: P1)

Every page has the same colours, fonts, buttons and menu, on a desktop and on a phone.

**Why this priority**: All later parts build on it. It changes all pages on the same day, so the app never
looks half old and half new.

**Independent Test**: Open every page in both themes at 375, 768, 1280 and 1440 px.

**Acceptance Scenarios**:

1. **Given** any page, **Then** it uses only the colours, fonts and shapes of the guide. No old blue, no round
   sheets, no colour gradients, no small capital labels.
2. **Given** a desktop, **Then** the menu is at the top. **Given** 640 px or less, **Then** it is at the bottom,
   and there is no sidebar.
3. **Given** the login page, **Then** it has the new look and the logo, and loads only its own files.
4. **Given** the theme "Same as computer", **When** the computer changes, **Then** Sona changes too.
5. **Given** any page, **Then** the browser tab says the page or the lesson first, for example "Library -
   Sona", and no text says "local".
6. **Given** 375 px, **Then** nothing is cut off and nothing scrolls sideways.

---

### User Story 3 - An easy start after a break (Priority: P1)

Today shows one card with its sentence and one button. A review is 5 cards, and I can do more.

**Why this priority**: After a break, many waiting cards make it hard to start again. This part makes it easy.

**Independent Test**: On a restored backup with 27 due cards, open Today, and finish 5 cards with only the
keyboard.

**Acceptance Scenarios**:

1. **Given** 27 due cards, **When** I open Today, **Then** I see the first card in squares, its sentence, "Show
   the meaning", and "The other 22 can wait". There is no streak and no word about missed days.
2. **Given** that card, **When** I choose "Show the meaning", **Then** Review opens with this answer open.
3. **Given** the setting is 5, **When** I rated 5 cards, **Then** the round ends, and I can read on, do 5 more,
   or stop. If no cards are left, "5 more words" is not there.
4. **Given** 3 due cards, **Then** the round has 3 cards.
5. **Given** the front of a card, **Then** I see the word in its sentence, and no meaning and no Latin letters.
6. **Given** the answer opens, **Then** the rating buttons are where "Show the meaning" was.
7. **Given** no due cards, **Then** the last lesson that is not finished takes the big place, and no number is
   shown.
8. **Given** no lessons and no cards, **Then** "Add your first lesson" is the main button.
9. **Given** this month, **Then** each study day has a mark, and Today shows how many study days there are.

---

### User Story 4 - I can listen to a lesson and look up words without losing my place (Priority: P1)

The lesson is on squared paper. The audio goes on by itself. The meaning of a word stands next to the text.

**Why this priority**: It solves the biggest problem in Reading. It is also the hardest part, so it comes
after the squares have worked on the cards.

**Independent Test**: Play a lesson of 30 sentences to the end, look up 3 words while it plays, and turn the
squares off and on.

**Acceptance Scenarios**:

1. **Given** a sentence ends, **When** "Keep playing" is on, **Then** the next one starts, and the text scrolls
   with it. When it is off, the audio stops.
2. **Given** the last sentence ends, **Then** the audio stops, the bar says "finished", and Play starts again at
   sentence 1.
3. **Given** the next sentence has no saved audio, **Then** Sona makes it while the sentence before it plays,
   one sentence ahead and not more. If it is not ready in time, the bar shows "Loading..." after 500 ms. After 5
   seconds, a line says that new audio can take up to 20 seconds. Review and "Listen" in Settings show
   "Loading..." too, and the ratings still work.
4. **Given** the limit is reached or the voice does not answer, **Then** the audio stops there, the reason is
   shown, and I can go on reading.
5. **Given** I tap a word, **Then** it gets the red circle, and its note does not cover the text on a desktop.
   On a phone the note takes at most 45% of the height, and the sentence stays visible.
6. **Given** an open note, **When** audio plays, **Then** the note stays.
7. **Given** a spoken word, **Then** its squares are yellow, in time with the voice, also without squares.
8. **Given** a sentence longer than a row, **Then** it breaks between words. Only a word longer than a row
   breaks inside the word.
9. **Given** English letters, numbers or other signs in a sentence, **Then** they can be read and tapped.
10. **Given** I copy a sentence, **Then** I get normal text with normal spaces.
11. **Given** Edit lesson, **Then** the sentences are normal lines, and nothing is lost when a save is refused.

---

### User Story 5 - I see my lessons and where I am (Priority: P2)

The Library shows the place in each lesson. One click opens a lesson there.

**Why this priority**: These pages are used less often, and they already have the new look from story 2.

**Independent Test**: On a restored backup, compare every place in the Library with the open lesson.

**Acceptance Scenarios**:

1. **Given** a lesson, **When** I click its row, **Then** it opens at once at the saved place.
2. **Given** a started lesson, **Then** its row shows "7 of 30". A finished one says "finished", and a new one
   says "30 sentences".
3. **Given** two lessons with the same name, **Then** both show the date they were added.
4. **Given** Add a lesson, **Then** it is a full page with one way at a time, and the button says what will
   happen, for example "Make 10 sentences".
5. **Given** a lesson from a web page, **Then** I can still see and open its address.
6. **Given** Settings, **Then** a change is saved at once, and a change that was not saved says so.

### Edge Cases

- A sentence of 51 characters, a word of 22 letters, a lesson with 60 sentences, and one with 4. The real
  lessons have all of these. A lesson above 80 sentences shows one bar in the place of squares.
- The sentence of the saved place was deleted: the lesson opens at the next one that is left.
- A card with a long meaning, or without a sentence.
- The card was rated in another tab.
- Midnight passes during a review: each rating counts for the day it was given, in the time zone of the server.
- A rating is saved, but the next cards cannot be loaded: the rated card does not come back as if it were new.
- A lesson text is changed and its cards are deleted: the study day stays.
- The version before runs again for some days: the days studied with it count too.
- A number key is held down or pressed twice fast: one rating.
- A browser shortcut like Cmd + 1 does not rate a card.
- The login ends in two places at once, for example while a lesson is edited and the number of due cards is
  asked for: one message, no login page.
- The keyboard is open on a phone, a short window, and page zoom of 200%.
- The new fonts do not load: the text still shows, in another font.

## Data Ownership & Learning Load Impact *(mandatory)*

### Learner Data & Privacy

- New on the learner's server: the study days (part 1), "finished" and the place by its number (parts 4 and 5),
  and settings for cards in a round, squares and keep playing (parts 3 and 4).
- No lesson, card, rating, place or saved word answer changes or gets lost.
- Nothing new goes to an outside service. "Keep playing" (part 4) sends one sentence to the voice service, one
  sentence ahead, as Play does today. When the service is down, saved audio plays and all text works.

### Source Material & Provenance

- Lessons, cards and their sources do not change. A card on Today and in Review shows the sentence it came from.
- The web address of an article moves from the Library to the Edit page. It is never lost.

### Review Load & Recovery

- No new cards are made, and it does not change when a card comes back.
- A round is 5 cards at first. The others wait. After a break there is no big number, no lost streak, and no
  catch-up session.

### Reading, Listening, and TTS

- Reading and Review keep the same clips. The squares show the spoken word in both.
- Without audio, a lesson and a card can still be read, and a card can be rated.

## Requirements *(mandatory)*

### Functional Requirements

**Safe actions (part 1)**

- **FR-001**: Every action that fails in Review MUST show its reason as an error that differs from a success,
  also for a screen reader, and MUST keep the card and its answer open. Only a card that was already reviewed
  goes away, and the next card shows why.
- **FR-002**: When a login ends, a page with unsaved text MUST stay open with the text and the reason. This
  covers Edit lesson, Add a lesson and Edit card, for every request and not only for Save.
- **FR-003**: A day MUST count after its first saved rating, and MUST NOT disappear when a card is deleted.
- **FR-004**: The 10 study days from finished reviews MUST stay. The 3 other days with a saved rating are added.
- **FR-005**: The setting for AI calls per session MUST go away. The fixed limit of 100 an hour and 300 a day
  stays.
- **FR-006**: Space MUST open the answer and 1 to 4 MUST rate once, only when no text field has the focus and
  no question or card form is open. When a button has the focus, space presses that button.

**The look (part 2)**

- **FR-007**: All colours, fonts and shapes MUST come from one place, with the values of the guide.
- **FR-008**: All pages MUST change to the new look in the same version.
- **FR-009**: Fonts MUST come from Sona's own server, and a page MUST load only the font parts it needs.
- **FR-010**: The login page MUST work without any file that needs a login.
- **FR-011**: Every text in the guide's list "Texts to change in Phase 11" MUST be changed, at the latest in the
  part that changes its page.

**Today and Review (part 3)**

- **FR-012**: A round MUST have as many cards as the setting says: 5 at first, from 1 to 50.
- **FR-013**: Today MUST show the first card that Review will show.
- **FR-014**: Sona MUST NOT show a streak, missed days, or the full number of due cards as a title.
- **FR-015**: The daily goal MUST go away, because no new page uses it.

**Reading and Edit (part 4)**

- **FR-016**: Audio MUST go on to the next sentence when "Keep playing" is on. It is on at first.
- **FR-017**: Sona MUST NOT prepare more than one sentence ahead, and MUST NOT make audio when nothing plays.
- **FR-018**: Squares MUST be on at first, and the last choice MUST be remembered on every device.
- **FR-019**: A screen reader MUST read a word as one word.
- **FR-020**: The word note MUST stay until the learner closes it or chooses another word.

**Library, Add a lesson and Settings (part 5)**

- **FR-021**: The Library MUST show the place in each lesson and "finished".
- **FR-022**: One click MUST open a lesson.
- **FR-027**: The Library MUST sort by "Last read" at first. Lessons that were never opened come after the read
  ones, newest first.

**Always**

- **FR-023**: No lesson, card, rating, place or saved word answer may change or get lost.
- **FR-024**: The version before MUST still open the data, so Sona can go back after each part.
- **FR-025**: From part 2, text MUST have a contrast of 4.5 : 1 or more. All actions MUST work with only the
  keyboard.
- **FR-026**: From part 2, each page MUST have one main action, as in the guide.
- **FR-028**: A part MUST go live before the work on the next part starts, because a deploy sends the whole
  folder. Part 1 keeps the look of today. A message that changes gets the text of the guide.

### Key Entities *(include if feature involves data)*

- **Study day**: a date with at least one rating. New: it is saved on its own.
- **Round**: the cards of one review, as many as the setting says.
- **Place**: the sentence where the learner is in a lesson. Saved today. New: "finished".
- **New settings**: cards in a round, squares, keep playing.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: From opening Sona to the first rating takes 2 key presses: space, then a number (part 3).
- **SC-002**: A lesson of 30 sentences with saved audio plays to the end with one press on Play.
- **SC-003**: No page scrolls sideways at 375, 768, 1280 and 1440 px, in both themes.
- **SC-004**: The tests for both problems of story 1 fail on the version of today and pass after part 1.
- **SC-005**: A count of all rows before and after each part is the same, except for new tables and settings of
  that part. After part 1 there are 13 study days.
- **SC-006**: After each part, all pages have the same look. Checked with one picture of each page.
- **SC-007**: The spoken word is as well in time as after Phase 10, with and without squares.
- **SC-008**: The owner uses Today and one lesson on the live site after parts 3 and 4, and says they are good.

## Assumptions

- Phase 10 is live. Part 1 needs no design.
- Until part 3, Home keeps its streak and its week. Both count a day from its first rating.
- Desktop is the main layout. The phone layout works, but it is not tested on many phones.
- Sentences have no Latin letters under them in Reading. No sentence in the real data has them today.
- All tests use a restored backup and never the live data. Tests do not call a paid service. Each version that
  goes live needs the owner's own yes.
