# Feature Specification: Sona in the Web Browser

**Feature Branch**: none (work is done on `main`)  
**Created**: 2026-12-25  
**Status**: Draft  
**Input**: User description: "Sona should work in a normal web browser instead of a desktop app. The
learner can do everything they can do today: browse the library, import an article or a subtitle
file, read with audio and word highlight, review cards and change settings. Progress is saved right
away and is still there after a page reload. The look of the app does not change. If something fails,
the app says what failed in plain words."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Study my saved lessons in the browser (Priority: P1)

The learner starts Sona on the Mac and opens it in a browser. The lessons and cards from the desktop
app are there. The learner opens a lesson, presses play, hears an old clip and sees the words light
up. The learner looks up words and adds them to the deck.

**Why this priority**: It proves the move works with real data. Without it nothing else matters.

**Independent Test**: With a copy of the desktop data, open a lesson that already has audio and play
it, with no internet connection.

**Acceptance Scenarios**:

1. **Given** a copy of the desktop data, **When** the learner opens the Library, **Then** all lessons
   are listed, with the same text and provenance.
2. **Given** a sentence with a saved clip, **When** the learner presses play, **Then** the clip plays
   and the current word is highlighted.
3. **Given** a clip is playing, **When** the learner jumps to a later word or changes the speed,
   **Then** playback and highlight stay together.
4. **Given** a lesson was half read, **When** the learner reloads the page and opens it again,
   **Then** it continues at the saved place.

---

### User Story 2 - Review cards and keep the result (Priority: P2)

The learner reviews due cards on the Dashboard and Review screens. Each rating is saved at once.

**Why this priority**: Daily review is the main habit.

**Independent Test**: Rate a card, reload the page, and check that the rating is still there.

**Acceptance Scenarios**:

1. **Given** due cards, **When** the learner rates one and reloads the page, **Then** that card is not
   due again and the due count on the Dashboard goes down. "Study activity" is updated when the
   whole session is finished, as in the desktop app.
2. **Given** a card with sentence audio, **When** the learner flips it, **Then** the audio works as it
   does in the desktop app.
3. **Given** the same card is open in two tabs, **When** it is rated in one and then in the other,
   **Then** only one rating is saved and the second tab says the card was already reviewed.

---

### User Story 3 - Add new content (Priority: P3)

The learner imports pasted text, an article from a web address, or a subtitle file chosen with the
browser's file picker, or asks for generated sentences. Lessons can be edited and deleted.

**Why this priority**: Needed to keep studying, but saved lessons already give value without it.

**Independent Test**: Import a subtitle file with the file picker and open the new lesson.

**Acceptance Scenarios**:

1. **Given** an `.srt` file on the Mac, **When** the learner picks it and imports, **Then** a lesson
   appears with one sentence per subtitle line.
2. **Given** a file that is not a valid subtitle file, **When** the learner imports it, **Then** the
   app says what is wrong and nothing is saved.
3. **Given** no AI key is set, **When** the learner asks for generated sentences, **Then** the app
   says the service is not set up, and paste and subtitle import still work.

---

### User Story 4 - Settings and theme (Priority: P4)

The learner changes study settings, the theme and voice choices, previews a voice and saves API keys.

**Why this priority**: Used rarely.

**Independent Test**: Change the daily goal and theme, reload, and check both are kept.

**Acceptance Scenarios**:

1. **Given** the theme is "system", **When** the computer changes between light and dark, **Then**
   Sona follows without a reload.
2. **Given** an API key is saved, **When** the learner opens Settings, **Then** the app shows only
   that a key is set, never the key.

---

### Edge Cases

- The server is stopped while a page is open: the next action says Sona cannot reach the server, and
  nothing is shown as saved when it was not.
- A clip file is missing: the sentence stays readable and the app says audio is not available.
- A saved clip points to the old desktop folder: it still plays from the copy.
- A very large or empty file is picked for import: the app refuses it and says why.
- The page is closed during reading: progress and lookups up to that moment are kept.
- Another web page open in the same browser tries to call Sona: the request is refused.
- Two tabs edit or delete the same lesson: the second tab gets a clear message, not a crash.

## Data Ownership & Learning Load Impact *(mandatory)*

### Learner Data & Privacy

- The web version works on a **copy** of the desktop data and audio. The desktop data is only read,
  never changed. The copy is kept outside the repository.
- The only planned data change is how the location of a clip is stored: a file name instead of a full
  path. No lesson, card, rating or setting is removed by the move.
- Outside services stay the same as today and receive the same text. Saved lessons, saved audio and
  review work when they are down.
- API keys stay in the server's data. They go from the browser to the server only when the learner
  types a new one, and never come back.

### Source Material & Provenance

- Same sources as today. A subtitle import keeps the file name as its source. A browser does not give
  the folder path, so new imports do not store one.

### Review Load & Recovery

- No new review work. The limits and recovery rules do not change. The new card limit of 50 that
  Eris chose is kept.

### Reading, Listening, and TTS

- No change to how text, audio and review are linked. No new voice in this feature. Only the model that
  writes sentences is new, because the old one is gone.
- When audio cannot be made or found, reading and review continue as text.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The learner MUST be able to open Sona in a normal browser on the Mac, with no desktop
  app window.
- **FR-002**: Dashboard, Library, Reading, Review and Settings MUST offer the same actions as the
  desktop app does today.
- **FR-003**: The look of the screens MUST NOT change.
- **FR-004**: Progress, ratings, known words and settings MUST be saved when the action happens and
  survive a page reload and a server restart.
- **FR-005**: Saved audio MUST play in the browser with word highlight, including jumping inside a
  clip.
- **FR-006**: Subtitle import MUST use the browser's file picker.
- **FR-007**: The server MUST check all input and MUST refuse invalid input without saving anything.
- **FR-008**: A failed action MUST show what failed in plain words. It MUST NOT show keys, file paths
  or program error details.
- **FR-009**: The server MUST be reachable only from the Mac itself.
- **FR-010**: The server MUST refuse requests that come from other web pages.
- **FR-011**: The theme MUST follow the learner's choice, and follow the browser when the choice is
  "system".
- **FR-012**: There MUST be a repeatable way to copy the desktop data and audio for the web version,
  that never writes to the desktop data and never overwrites an existing copy without being told to.
- **FR-013**: The desktop app MUST still build and start, as a way back.
- **FR-014**: The full test run MUST have no failures, including the 12 that fail today, and MUST
  cover the new server.

### Key Entities

- **Study data**: the learner's lessons, sentences, cards, ratings, known words, progress and
  settings. Same content as today.
- **Audio clip**: one saved sound file for a sentence, with its word times. It is found by its file
  name.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: All lessons, sentences, cards, ratings and known words in the copied data are visible in
  the browser, with the same counts as in the desktop data.
- **SC-002**: Every saved clip that exists on disk and matches the current voice settings plays without
  any call to a voice service.
- **SC-003**: A card rating is still there after a reload, in 100% of tries.
- **SC-004**: A saved lesson opens in under 2 seconds.
- **SC-005**: The full test run shows 0 failures.
- **SC-006**: The desktop data is byte for byte the same after the copy and after web testing.

## Out of Scope

- New voice or AI model, and remaking old clips (Phase 10). One exception: the sentence model, because
  OpenRouter removed the old one.
- Login and blocking internal addresses in article import (Phase 8). A layout for small screens
  (Phase 11).
- Putting Sona on the Internet, the final data move, the 11 extra cards, backup, and removing the
  desktop code (Phase 9).

## Assumptions

- One learner, on the same Mac that runs the server.
- Until Phase 9 the desktop data stays the main data. Study done in the browser copy is for testing
  and may be replaced by a new copy at Phase 9.
- The learner starts the server by hand with one command.
- A recent desktop browser is used (Edge, Chrome or Safari).
