# Feature Specification: Go Live

**Feature Branch**: none (work is done on `main`)  
**Created**: 2026-12-25  
**Status**: Draft  
**Input**: User description: "The owner opens Sona at its own web address and finds all their lessons,
cards and progress from the desktop app. Nothing is lost in the move. Sona starts again by itself
after a crash or a server restart. If the server is lost, the owner can get back everything up to the
last nightly backup. The browser tab shows the Sona icon, also on the login page."

## Clarifications

### Session 2026-12-25

- Q: Which desktop database is the real one? → A: The one of the installed app, with 10 lessons and 41
  cards. Its last rating is of 2026-08-29.
- Q: How do the 11 cards of the older data come over? → A: With 3 small old lessons (24 sentences, 21
  clips). Two of the cards are tied to the same sentence in the main data instead.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - My study data is on the web (Priority: P1)

The owner opens Sona at its own web address, logs in, and finds every lesson, card, rating, known
word and audio clip from the desktop app. The 11 cards that are only in the older desktop data are
there too.

**Why this priority**: It is the goal of the phase. A lost review cannot be made again.

**Independent Test**: Move a copy of the data, compare every table with the source, then log in from
outside the home, review a card and play an old clip.

**Acceptance Scenarios**:

1. **Given** the desktop data, **When** it is moved, **Then** every table has the same rows as before,
   except for a written list of expected differences.
2. **Given** the move is done, **When** the owner logs in at the public address, **Then** lessons,
   cards, review history and settings are there, and old clips play.
3. **Given** 11 cards exist only in the older data, **When** the data is moved, **Then** those cards
   are added with their learning state, their last rating and the sentence they came from.
4. **Given** something goes wrong during the move, **When** it stops, **Then** the desktop data is
   unchanged and the move can start again.
5. **Given** the owner logs in on a phone, **When** they close the browser and open it again, **Then**
   they are still logged in.

---

### User Story 2 - Only I can reach it, also on the Internet (Priority: P1)

All protections of Phase 8 also work at the public address.

**Why this priority**: From this moment, strangers can reach Sona.

**Independent Test**: From outside, without a login, ask for pages, actions, clips and files. Then
give wrong passwords.

**Acceptance Scenarios**:

1. **Given** a visitor without a login, **When** they ask for any address, **Then** they get only the
   login page, the files that page needs, and the icon files.
2. **Given** the owner has just played a clip, **When** a visitor without a login asks for the same
   clip, **Then** it is refused, because nothing on the way keeps a copy.
3. **Given** one visitor gives 5 wrong passwords, **When** the owner logs in from another network,
   **Then** it works.
4. **Given** somebody asks the server directly, not through the public address, **When** they ask for
   Sona, **Then** they get nothing.
5. **Given** the owner imports an article, **When** the address is the server's own public number,
   **Then** it is refused.

---

### User Story 3 - It keeps running (Priority: P1)

Sona starts again by itself after a crash and after a server restart. The other sites on the same
server do not notice Sona.

**Why this priority**: Nobody watches the server.

**Independent Test**: Stop Sona's process by force and see it come back.

**Acceptance Scenarios**:

1. **Given** Sona runs, **When** its process dies, **Then** it is back in 30 seconds and the owner is
   still logged in.
2. **Given** the server restarts, **When** it is up again, **Then** Sona runs without any action.
3. **Given** Sona uses too much memory, **When** it reaches its limit, **Then** only Sona is stopped,
   and it starts again.

---

### User Story 4 - I can get everything back (Priority: P1)

Each night Sona makes a backup of the study data and the clips. The owner's Mac puts the newest one
in the owner's Google Drive.

**Why this priority**: After the move, the server has the only live copy.

**Independent Test**: Take one backup from Google Drive, restore it on the Mac, open Sona on it and
compare it with the live data.

**Acceptance Scenarios**:

1. **Given** a night has passed, **When** the owner looks, **Then** there is a new backup on the
   server and a copy in Google Drive.
2. **Given** the owner is studying during a backup, **When** the backup is restored, **Then** it is
   complete and not damaged.
3. **Given** the server is lost, **When** the owner follows the written steps, **Then** Sona runs
   again with everything up to the last backup.
4. **Given** the Mac was off or asleep at night, **When** it is on again, **Then** it gets the newest
   backup.
5. **Given** the newest copy in Google Drive is more than 2 days old, **When** the Mac is on, **Then**
   the owner gets a message on the Mac.

---

### User Story 5 - A bad update is quickly undone (Priority: P2)

The owner puts a new version live with one command. If it is bad, one command brings the previous
version back.

**Why this priority**: Phases 10 and 11 will change a Sona that is in daily use.

**Independent Test**: Put a second version live, go back, and check that reviews made in between are
still there.

**Acceptance Scenarios**:

1. **Given** a new version, **When** the owner runs the command, **Then** the new version is first
   tried on a copy of the data, and goes live only if that works.
2. **Given** a new version does not start, **When** the command sees that, **Then** the previous
   version comes back by itself.
3. **Given** a new version runs but is bad, **When** the owner runs the way-back command, **Then** the
   previous version runs in less than 1 minute, with all reviews.

---

### User Story 6 - I know the tab by its icon (Priority: P3)

The browser tab shows the Sona icon, also on the login page.

**Why this priority**: Nice to have. Going live does not wait for it.

**Independent Test**: Open the login page without a login and look at the tab. Log in and look again.

**Acceptance Scenarios**:

1. **Given** a visitor without a login, **When** the login page opens, **Then** the tab shows the icon.
2. **Given** the owner is logged in, **When** any page is open, **Then** the tab shows the icon.

---

### User Story 7 - The desktop app is retired (Priority: P3)

After a few days of use on the web, the desktop code leaves the project.

**Why this priority**: It must wait. Until then it is a way back.

**Independent Test**: Search the project for desktop parts, then build and run all tests.

**Acceptance Scenarios**:

1. **Given** the owner has used the web version for a few days and says yes, **When** the desktop code
   is removed, **Then** Sona still builds, all tests pass, and the README describes only the web
   version.
2. **Given** the move is done, **When** the owner studies, **Then** they cannot use the old desktop
   app by mistake.

---

### Edge Cases

- The installed desktop app still deletes the older ratings of a card at each review. That is why it
  must be stopped for good at the final copy.
- The owner reviews a card in the desktop app during the move: the desktop app must be closed before
  the final copy, and the move refuses to start while it is open.
- A card from the older data has a sentence that is also in the main data: the card is tied to the
  sentence in the main data, and the lesson is not added twice.
- The web address already has data: the move refuses to overwrite it without keeping a copy.
- The server's disk is full: the backup fails, the older backups stay, and the owner gets the message
  about an old backup.
- The visitor's address is missing in a request: all such visitors share one count of wrong passwords.
- An update needs a change in the way data is stored: a backup is made just before the update.
- Google Drive is not running on the Mac: the copy is not reported as done.
- A voice or text service is down after the move: saved lessons, old clips and review still work.

## Data Ownership & Learning Load Impact *(mandatory)*

### Learner Data & Privacy

- The study data moves from the Mac to the learner's own server. The desktop data is only read.
- **Added** to the main data: 11 cards, their 11 last ratings, and 3 lessons with 24 sentences and 21
  clips. With today's data that gives 13 lessons, 293 sentences, 52 cards, 39 ratings and 136 clips.
- **Removed** from the moved copy: the two API keys and the saved error texts of failed audio, as
  decided in Phase 8.
- **Backups** hold the study data and the clips. They hold no API key and no password. Google Drive is
  the backup storage that the learner chose.
- Copies made before the keys were removed stay on the Mac and are never uploaded.
- No new outside service gets study text.

### Source Material & Provenance

- Every moved lesson and card keeps its source. A card from the older data stays tied to a sentence
  that the owner can open.

### Review Load & Recovery

- The 11 extra cards are overdue, so they are due at once. This happens one time. The limit of 50
  active new cards does not change.

### Reading, Listening, and TTS

- All old clips move and are in the backup, because the old voice cannot make them again after
  2027-01-06.

## Requirements *(mandatory)*

### Functional Requirements

**Move**

- **FR-001**: Every row of the main desktop data and every audio clip MUST be on the web version after
  the move. The only allowed differences are those listed in "Learner Data & Privacy".
- **FR-002**: The move MUST compare every table and every clip with the source, show the result, and
  stop if there is a difference that is not expected.
- **FR-003**: The 11 cards that are only in the older data MUST be added with their learning state,
  last rating and source sentence. Only the 3 lessons that 9 of these cards need are added. The other
  2 cards use the same sentence in the main data. The owner has seen the list and agreed.
- **FR-004**: The desktop data MUST NOT be changed. A final copy of all desktop databases and audio
  folders MUST be kept on the Mac.
- **FR-005**: The final copy MUST be taken as late as possible, when everything else is ready and
  tested with an earlier copy. The owner MUST be told clearly when to stop using the desktop app. The
  copy MUST be taken directly after that, while the app is closed.
- **FR-006**: No API key may reach the server inside the study data.
- **FR-007**: After the move, the installed desktop app MUST be put away, so no review goes to the old
  data by mistake.

**Public address**

- **FR-008**: The owner MUST be able to use everything in Sona at its own https address.
- **FR-009**: Without a login, only the login page, its files and the listed icon files MUST open at
  the public address.
- **FR-010**: Nothing between Sona and the visitor may keep a copy of a page, an answer or a clip that
  needs a login.
- **FR-011**: Wrong passwords MUST be counted for each real visitor at the public address. A visitor
  MUST NOT be able to choose the address that is counted.
- **FR-012**: Sona MUST be reachable only through its public address, not directly on the server's
  network addresses.
- **FR-013**: Sona MUST NOT be able to open the server's own public addresses or private networks.

**Running**

- **FR-014**: Sona MUST start by itself after a crash and after a server restart.
- **FR-015**: Sona MUST run as its own user that cannot log in, MUST be able to write only to its own
  data folder, and MUST have a memory limit.
- **FR-016**: The password and API keys MUST be readable only by the service and the server's
  administrator. Only the owner types the password, and it is not shown.
- **FR-017**: No other site or service on the server may stop working because of Sona.

**Backup**

- **FR-018**: A backup of the study data and all clips MUST be made every night. It MUST be complete
  even when Sona is writing.
- **FR-019**: The server MUST keep the backups of the last 14 days.
- **FR-020**: The Mac MUST copy the newest backup to the owner's Google Drive, and MUST catch up after
  it was off.
- **FR-021**: The access that the Mac uses for this MUST be able to read backups and nothing else.
- **FR-022**: The owner MUST get a message on the Mac when the newest copy is more than 2 days old.
- **FR-023**: One backup MUST be restored as a test, and the steps to restore MUST be written down.
- **FR-024**: A backup MUST NOT have an API key or the password in it.

**Updates**

- **FR-025**: One command MUST put a new version live. It MUST make a backup and try the new version
  on a copy of the data first.
- **FR-026**: If the new version does not start, the previous version MUST come back by itself.
- **FR-027**: One command MUST bring the previous version back in less than 1 minute, without losing
  reviews.

**Icon**

- **FR-028**: The tab MUST show the Sona icon on every page and on the login page. Exactly four icon
  files open without a login: `favicon.svg`, `favicon.ico`, `apple-touch-icon.png` and
  `icon-192.png`. The logo inside the screens, also on the login page, is not part of this phase.

**Project**

- **FR-029**: The public project MUST NOT hold study data, clips, keys, or real details of the server.
- **FR-030**: The desktop code MUST be removed after a few days of web use and the owner's yes. The
  README MUST then describe only the web version.
- **FR-031**: The full test run MUST have no failures.

### Key Entities

- **Main data**: the desktop data that the owner used until now.
- **Older data**: an earlier desktop database with 11 cards that are nowhere else.
- **Version**: one build of Sona on the server. The live one and the previous one are both there.
- **Backup**: the study data and all clips of one moment.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of the lessons, sentences, cards, ratings, known words, lookups and clips of the
  main data are there after the move, and the 11 cards with their 3 lessons.
- **SC-002**: 0 addresses other than the login page, its files and 4 icon files open without a login.
- **SC-003**: Sona is back in 30 seconds after its process is killed.
- **SC-004**: At most 1 day of study is lost when the server is lost.
- **SC-005**: A restored backup has the same count in every table and the same clips as the live data
  of that moment.
- **SC-006**: Going back to the previous version takes less than 1 minute.
- **SC-007**: All other sites on the server answer the same before and after each change.
- **SC-008**: The full test run shows 0 failures.

## Out of Scope

- A new voice or text model (Phase 10).
- A new look, the logo inside the screens, and small screens (Phase 11).
- A web app manifest, a home screen app and offline use.
- Moving data back from the web to the desktop app.
- The other cards and lessons of the older data.

## Assumptions

- The server, its user for Sona, its folders and the web address with a "coming soon" page exist
  already.
- The server has other live sites. Every change on it needs the owner's own yes.
- The icon is the one the owner chose on 2026-12-25 ("the squares").
- The keys are not in the backup. After a total loss, the owner types the password and the keys again.
- A short stop of a few seconds at each update is fine, because there is one user.
