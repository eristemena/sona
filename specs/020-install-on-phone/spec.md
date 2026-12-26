# Feature Specification: Install on Phone

**Created**: 2026-12-26 | **Status**: The owner said yes to this spec on 2026-12-26. Live since 2026-12-26.

**Input**: Phase 14. The owner opens Sona from its own icon on an iPhone, without the address bar.

## Why

On a phone, Sona is a page in Safari. The address bar takes room, and Sona is one tab between others. In a long lesson the phone locks
itself, because nobody touches it.

**The result**: one tap on the Sona icon opens Today, in its own window and without a login. The screen stays on while the voice plays.
The next morning, Today shows the numbers of today.

## Decided by the owner (2026-12-26)

- First: build for the iPhone. The manifest also works for Android, but nobody tests it.
- **Changed later on the same day**: the owner uses Sona on an **Android phone** every day. So the test on the real phone is on Android. The iPhone part stays
  as it is, and was seen only in the simulator.
- The screen stays on while the voice plays.
- No listening with a locked phone.
- **Not in this phase**: offline mode, a service worker, push messages, an install guide in the app.

## The three choices

The owner took the recommendation for all three on 2026-12-26.

| | Question | Decided | Not taken |
|---|---|---|---|
| A | After how much time away does Sona get fresh numbers? | **5 minutes, or a new day.** A short look at another app changes nothing | Each time, also after 10 seconds |
| B | "Repeat" never ends by itself. Does the screen then stay on for ever? | **No: 10 minutes without a touch.** After that the phone may lock as normal. A touch starts the 10 minutes again | Always on, until the battery is empty |
| C | Does the screen also stay on when a lesson plays on a computer? | **Yes, the same rule everywhere.** The computer does not go dark in the middle of a lesson | Only on the phone |

**Still to say**: which Android phone, and which version of Android.

## Words

- **Own window**: Sona opened from its icon, without the address bar.
- **Edge**: the strip at the top with the clock, and the strip at the bottom with the line of the iPhone.
- **To come back**: Sona was not visible, and is visible again. The phone was locked, or another app was open.
- **Another version**: the server has a different build of Sona than the open page. Also an older one, after a way back.
- **Round**: the cards of Review, from the first card to the last rating.

## User Scenarios & Testing

### User Story 1 - Open Sona from its icon (Priority: P1)

The owner logs in in Safari, adds Sona to the home screen, and opens it from there.

**Why this priority**: without it there is no phase.

**Independent Test**: add Sona in the simulator and open it. It is useful alone, also without the other stories.

**Acceptance Scenarios**:

1. **Given** a login in Safari, **When** the owner adds Sona from any page, **Then** the name "Sona" and the red icon are filled in.
2. **Given** the new icon, **When** the owner taps it, **Then** Today opens without an address bar and without a login.
3. **Given** no login, **When** the owner adds Sona from the login page, **Then** the name and the icon are the same, and Sona opens on
   the login page. After the login, Today opens in the same window.
4. **Given** a visitor without a login, **When** the visitor asks for the manifest or an icon, **Then** the server gives it. Everything
   else still needs a login.

---

### User Story 2 - The edges belong to the page (Priority: P1)

Nothing is under the clock or under the line of the iPhone, and the strips have the colour of the page.

**Why this priority**: in its own window, the buttons of the audio bar stand partly under the line of the iPhone. This was measured.

**Independent Test**: open each page in the simulator, light and dark, and look at the edges.

**Acceptance Scenarios**:

1. **Given** Sona in its own window, **When** Today, Library, Settings, Reading, Edit lesson, Add a lesson or a card is open, **Then** no
   button and no text is under the clock or the line.
2. **Given** a light phone, **When** the owner chooses Blackboard in Settings, **Then** the strip at the top gets the dark colour at once,
   and the clock gets light. The other way round too.
3. **Given** Reading, **When** the owner looks at the top, **Then** the strip has the colour of the header, not the colour of the desk.
4. **Given** Safari on the phone or a browser on a computer, **When** any page is open, **Then** it looks the same as before.

---

### User Story 3 - Sona is up to date when it comes back (Priority: P2)

A phone keeps an app open for days. The numbers and the version must not be from the day before.

**Why this priority**: the daily start is on Today. Wrong numbers there are the most visible fault.

**Independent Test**: hide Sona, change the time and the cards, show it again.

**Acceptance Scenarios**:

1. **Given** Today was open in the evening, **When** the owner opens Sona the next morning, **Then** the cards, the calendar and the date are
   of today. Nothing was tapped.
2. **Given** a new version on the server, **When** the owner comes back to Today, **Then** Sona loads again, once.
3. **Given** a new version and an open lesson, **When** the owner comes back, **Then** the lesson stays at its line. Sona loads again
   when the owner opens another page.
4. **Given** new text in Edit lesson, Add a lesson or Edit card, **When** the owner comes back, **Then** the text is still there.
5. **Given** a round with 3 of 5 cards done, **When** the owner comes back, **Then** the round is still at 3 of 5, with the same card.

---

### User Story 4 - The screen stays on while the voice plays (Priority: P2)

The owner puts the phone on the table and listens.

**Why this priority**: with Go on, a lesson takes longer than the phone waits before it locks.

**Independent Test**: play a lesson of some minutes on the real phone and do not touch it.

**Acceptance Scenarios**:

1. **Given** a lesson with Go on, **When** the voice plays and nobody touches the phone, **Then** the screen stays on to the last line.
2. **Given** a paused, stopped or finished lesson, **When** nobody touches the phone, **Then** it locks as normal.
3. **Given** a phone that refuses this, **When** the owner taps Play, **Then** the voice plays as before and there is no message.
4. **Given** a locked phone in the middle of a lesson, **When** the owner unlocks it and taps Play, **Then** the lesson goes on at the same
   line, and the screen stays on again.

---

### Edge Cases

| Case | What happens |
|---|---|
| The start screen, before the page is there | White or black. iOS takes this from the phone, not from Sona. With a light phone and Blackboard there is a short white moment |
| The first start from the icon | iOS copies only the login. The saved colours are not copied. So the first start can show the colours of the phone for a moment, until the server answers |
| The login page | It follows the phone, as now. The strip has the colour of the page |
| An iPhone without a line at the bottom | iOS says 0, so no extra room |
| The phone on its side | The page stays away from the camera and the round corners, as now in Safari |
| No connection when Sona comes back. The Wi-Fi often needs some seconds | Sona tries once more after 3 seconds. Only then the normal message with "Try again" shows |
| The login ended while Sona was away | The login page opens, and then the same page again. With new text, the page stays and says so, as now |
| Loading again does not bring the version of the server | Sona does not try again for the same version. It never loads in a circle |
| "Show the meaning" on Today is the first tap after a new version was seen | The card opens with its question. One more tap shows the meaning |
| iOS closes Sona in the background, because it needs the memory | Sona starts new, with fresh numbers. Text that was not saved is lost. That is so today too, and does not change here |
| An older version of Sona comes back on the server | It says no version. An open page stays until it is closed |
| The battery is low, or the phone saves power | The phone may refuse to keep the screen on. The voice still plays |

## Requirements

### The icon and its files

- **FR-001**: The app page and the login page MUST link to one manifest: name "Sona", start page Today, own window, the icons of 192 and 512
  px, and the two light colours of the desk.
- **FR-002**: The manifest and the icons of 512 px MUST open without a login. They MUST NOT hold any data of the learner. A phone MUST NOT
  keep an old manifest, or it does not see a new icon.
- **FR-003**: No other address may open without a login. A test compares the full list.
- **FR-004**: Android MUST get one more icon with a smaller letter, marked as "maskable". The other icons MUST NOT have this mark: Android cuts
  it round, and would cut the letter.

### The edges

- **FR-005**: In its own window, the page MUST start below the clock, and nothing to tap or read may stand in the bottom strip.
- **FR-006**: The bottom menu, the audio bar and the row with "Save changes" MUST reach the lower end of the screen with their own colour.
- **FR-007**: The top strip MUST have the colour of the page: paper in Reading and Edit lesson, and on a phone in Library and Settings. Else
  the desk.
- **FR-008**: The strips and the clock MUST follow the choice in Settings, also when the phone has the other one. A change shows at once.
- **FR-009**: The word note and the English note MUST stand on the audio bar as now, at most 45% of the screen high.
- **FR-009a**: On Android, the menu and the audio bar MUST end at the end of the screen, also after a change of light and dark.
- **FR-010**: In a browser tab, on a phone and on a computer, every page MUST look the same as before.

### Coming back

- **FR-011**: After 5 minutes or more away, or on a new day, Sona MUST load the numbers of the open page again: Today, Library, the end
  page of Review, and the number of cards in the menu. The date MUST be the one of today.
  The end page of the day before starts again. An end page of the same day shows new numbers, but opens no card by itself.
- **FR-012**: The old page MUST stay visible until the new numbers are there. The place on the page and the focus do not move.
- **FR-013**: In an open round, in a lesson, in Edit lesson and in Add a lesson, nothing on the page may change.
- **FR-014**: When the first try fails, Sona MUST try once more after 3 seconds, before it shows a message.
- **FR-015**: The server MUST tell a logged-in page which version it has. The page MUST know its own.
- **FR-016**: With another version, Sona MUST load again at once on Today when it comes back. On all other pages it loads again when the
  learner opens the next page.
- **FR-017**: Sona MUST NOT load again while a text is not saved or a round is open. It MUST save the place in the lesson first.
- **FR-018**: Sona MUST load again at most once for the same version.

### The screen

- **FR-019**: While the voice of a lesson plays, loads its next line, or waits before a repeat, Sona MUST ask the device to keep the screen on.
- **FR-020**: Sona MUST give this back when the voice is paused, waits for the learner, stops, fails or ends, and when the page closes.
- **FR-021**: After Sona comes back and the voice plays again, it MUST ask again.
- **FR-022**: With Repeat, Sona MUST give it back after 10 minutes without a touch or a key. The next touch asks again.
- **FR-023**: When the device refuses or does not know this, the voice MUST work as before, without a message.

## The points of the plan, answered

| Question | Answer |
|---|---|
| After how much time does Sona get fresh numbers? | After 5 minutes, or on a new day (choice A) |
| How does the page know that there is another version? | Each build gets a random mark, written in the page. The server sends its mark with each answer. When the two are not the same, there is another version. No extra request, no new table |
| What happens with an open lesson? | It stays. Sona loads again at the next page |
| The theme in Settings can differ from the phone | The strip takes the colour of the page itself, so it follows Settings. Measured in the simulator, in both directions |
| Does the login of the app and of Safari both work after 30 days? | **Only where Sona is used.** Both have the same login on the server, but each keeps its own copy for 30 days. A visit renews only the copy of the place that asked. So when only the app is used for 30 days, Safari asks for the password again. That is one login, and nothing changes here |
| "Log out" | It ends the copied login on the server, so Safari and the app are both logged out. After a new login in only one of them, they are separate |
| Does a page in the browser look the same? | Yes. All new room and colours count only in the own window (FR-010). Measured for Safari, upright and on its side |

## What the simulator showed (iPhone 17, iOS 26.5, 2026-12-26)

A small test page outside the repo was added to the home screen of the simulator. It had the colours and the heights of Sona, but no code of it.

| Tried | Result | What it means |
|---|---|---|
| Without `viewport-fit=cover` | The page starts below the clock. At the bottom it goes to the end of the screen, and iOS says "0 px" for the strip | **Not enough.** The page cannot know how much room it needs at the bottom |
| With `viewport-fit=cover` | The page also starts below the clock. iOS says 34 px for the bottom, a moment after the start. On its side: 20 px, and 62 px left and right | **This one is needed.** The fault 301108 did not show here |
| The colour of the top strip | iOS takes the background of the page. The text of the clock gets light or dark by itself | No extra colour code on iOS 26. But Reading needs the paper colour as its background |
| `theme-color`, in red | iOS 26.5 ignores it | Not needed there. But see the next line |
| The colour of the top strip on iOS 18.2 (iPhone SE, with the real pages) | iOS does not take the background of the page. It takes the colour of the manifest, or black without one. It listens to `theme-color` | An iPhone before iOS 26 must be told the colour, on each page and after each choice in Settings |
| The colour in the manifest | iOS ignores it for the start screen: white on a light phone, black on a dark one | The start screen cannot have the colour of the desk without a picture for each phone size. Those pictures stay out |
| Ask to keep the screen on | iOS says yes in the own window | It can work. If the screen really stays on, only the real phone shows |

So the plan's first idea, "without `cover`", does not work at the bottom. The report that the screen lock fails on iOS 26.1 was taken back
by its writer. The fault with sound after opening again is still open at WebKit.

## What the Android emulator showed (Android 16, Chrome 133, 2026-12-26, after the first deploy)

| Tried | Result | What it means |
|---|---|---|
| Add to Home screen | "Install". Sona opens in its own window and asks for no login | Works |
| A lesson of 25 seconds, with a screen that turns off after 15 | The screen stays on. After Pause it turns off | Works |
| The icon | A small red square in a white circle | It needs its own icon. Android shows only about two thirds of it, less than the guide of "maskable" says |
| A change of light and dark on a busy phone | The menu stands 56 px too low, 9 of 9 times. `100dvh` keeps the height of a moment with an address bar | The page takes its height from the window. After that: 0 of 9 |
| A new manifest | Chrome keeps the old one for a day, because the server said so | The server says "ask each time", and the link has a new address |
| The strip with the clock on a white page | It stays grey. Chrome does not take very light colours | A rule of Chrome. It stays |
| The strip at the bottom | Black, and Chrome says 0 px for it | Newer versions of Chrome can do this in another way. Only the real phone shows it |

## What the designer must draw

Sent to the designer only after the owner's yes to this spec. An iPhone 17: 402 × 874 px, 62 px at the top, 34 px at the bottom.

| Page | Light and dark | The question |
|---|---|---|
| Today | Both | The bottom menu is 78 px high. Does it get the full 34 px more, or less? Where do the icons stand? |
| Reading | Both, and one with an open word note, one with an open English note | The same for the dark audio bar. The top strip on paper |
| A review card | Both, with the question and with the four ratings | How much room is under the buttons? |
| The login page | Both | Only a look at the top strip. No change is planned |

- **The answer**, with the owner's choice of 2026-12-26: the bars are 98 px high, a row of 64 px and then the strip. A phone without a strip keeps 78 px.
  Under the buttons of a card and under "Save changes", the strip takes the place of the room there. The top strips are fine as planned.
- **No new text and no new page.** The line for a new version, from the plan, is not needed: Sona loads again by itself.

## Data Ownership & Learning Load Impact

- **Learner data**: no new table and no change of data. The page keeps one mark of a version for the open window.
- **Outside services**: none. No request to Claude or Azure.
- **Open without a login**: two more files. They hold a name, colours and a picture.
- **Source material**: no change.
- **Review load**: no new card, no other date. Fresh numbers only show what is due.
- **Reading and listening**: the voice, the place in the lesson and the text work as now. Without audio, the screen may turn off as normal.
- **Cost**: nothing.

## Success Criteria

- **SC-001**: From the home screen, the owner is on Today with one tap, without an address bar and without a login.
- **SC-002**: On all pages of FR-005, in light and dark, no button is under the clock or the line.
- **SC-003**: The next morning, Today is right within 5 seconds after opening, without a tap.
- **SC-004**: After a deploy, an open Sona that comes back has the new version after at most one change of page. No text and no round is lost.
- **SC-005**: A lesson of 5 minutes plays to its end on the real phone without a touch.
- **SC-006**: In a browser at 390, 768 and 1440 px, pictures before and after are the same.

## Who tests what

**In the simulator (iOS 26.5), by the session**: adding Sona, the name and the icon, the copied login, the edges and colours of every page in
light and dark, the phone on its side, coming back after 5 minutes and on a new day, another version. An older simulator (iPhone SE, iOS 18.2)
shows a phone without a line at the bottom, and one that cannot keep the screen on.

**On the owner's Android phone, before the deploy, by the session with a USB cable and invented data**: adding Sona from Chrome, the name and the icon, the
strips at the top and the bottom on every page in light and dark, the screen while the voice plays, coming back, another version.

**Only the owner, on the real phone, about ten minutes, after the deploy**:

1. Log in in Chrome, add Sona, and open it. No login is asked.
2. Play a lesson with Go on for some minutes, and do not touch the phone. The screen stays on.
3. Lock the phone while the voice plays. Unlock it, tap Play. It goes on at the same line, with sound.
4. Close Sona fully, open it, tap Play, pause, and tap Play again. There is sound each time.
5. Look at the bottom of Today and of a lesson. All buttons are easy to tap.
6. Log out, and log in again with 1Password.

**The owner's answer on 2026-12-26, after the second deploy: "All looks good".** Not said one by one, and the next morning (SC-003) comes later.

Step 6 can show that 1Password does not fill in the password there. Then the owner copies the password. On an iPhone, step 1 is in Safari, and steps 3 and 4
can show an open fault of iOS.

## Steps with their own yes

1. **[YES]** This spec, with the choices A, B and C. After it: the message to the designer. *Yes on 2026-12-26*
2. **[YES]** The code.
3. **[YES]** The commit.
4. **[YES]** The deploy. The exact change is shown first.

## Assumptions

- The owner is the only user, with one Android phone and Chrome.
- The way to add Sona is told to the owner in the chat and stands in the README. It is not in the app.
- Fresh numbers and the new version work the same in a browser tab. This is not a change of how it looks.
- Links to other sites open on top of Sona, with a button to close. Links to Sona from a mail open in the browser. Both come from iOS.

## Checked before this spec

- The code of the server, the page and the login, on the last commit `1df4b07`.
- The pages of WebKit and MDN, on 2026-12-26: [Safari 26](https://webkit.org/blog/17333/webkit-features-in-safari-26-0/),
  [the copied login](https://webkit.org/blog/14787/webkit-features-in-safari-17-2/),
  [the screen from iOS 18.4](https://webkit.org/blog/16574/webkit-features-in-safari-18-4/),
  [when a device refuses](https://developer.mozilla.org/en-US/docs/Web/API/WakeLock/request), and the faults
  [301108](https://bugs.webkit.org/show_bug.cgi?id=301108), [254545](https://bugs.webkit.org/show_bug.cgi?id=254545) and
  [295518](https://bugs.webkit.org/show_bug.cgi?id=295518).
- **Not checked before this spec**: a real iPhone, and Android. Android was checked later, see above. A real iPhone was never used.
