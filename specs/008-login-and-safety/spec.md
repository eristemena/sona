# Feature Specification: Login and Safety

**Feature Branch**: none (work is done on `main`)  
**Created**: 2026-12-25  
**Status**: Draft  
**Input**: User description: "Only the owner can use Sona, with one password. A visitor without the
password sees nothing except the login page. Guessing the password must be slow. The owner stays
logged in on their own devices and can log out. API keys are never shown or stored with the study
data. Importing an article can only read public web pages. Everything the owner can do today still
works after login."

## Clarifications

### Session 2026-12-25

- Q: How long does a login last? → A: 30 days after the last use.
- Q: What does "Log out" end? → A: Only the device the owner is on. A new password ends all logins.
- Q: What is the limit on paid calls? → A: 100 per hour and 300 per day. Saved clips and saved
  explanations do not count.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Only I can open Sona (Priority: P1)

The owner opens Sona and sees a login page. After the right password, all lessons and cards are
there. The owner stays logged in on that device and can log out. A visitor without the password sees
only the login page.

**Why this priority**: Without it Sona cannot go on the Internet.

**Independent Test**: Open Sona in a private window, ask for a page, an action and an audio clip
without login, then log in and use them.

**Acceptance Scenarios**:

1. **Given** a visitor who is not logged in, **When** they open any address of Sona, **Then** they get
   the login page and no study data.
2. **Given** a visitor who is not logged in, **When** they call any action or audio address directly,
   **Then** it is refused, and the answer does not say if the item exists.
3. **Given** the login page, **When** the owner gives the right password, **Then** Sona opens with all
   lessons and cards.
4. **Given** the owner is logged in, **When** they close the browser, or the server restarts, **Then**
   they are still logged in.
5. **Given** the owner is logged in, **When** they press "Log out", **Then** that device sees the login
   page again, and the old login no longer works, even if someone copied it.
6. **Given** a phone-sized window, **When** the login page opens, **Then** it is easy to read and use.

---

### User Story 2 - Guessing the password is slow (Priority: P1)

A stranger tries many passwords. After a few wrong ones, they must wait.

**Why this priority**: The login page is open to the whole Internet, and one password protects
everything.

**Independent Test**: Give wrong passwords until Sona refuses, then try the right one and check that
it is refused too until the wait is over.

**Acceptance Scenarios**:

1. **Given** 5 wrong passwords from one visitor in 15 minutes, **When** they try again, **Then** they
   must wait, even with the right password, and the page says for how long.
2. **Given** one visitor must wait, **When** the owner logs in from another address, **Then** it works.
3. **Given** a stranger uses many addresses, **When** there are 50 wrong passwords in one hour from
   everyone together, **Then** all new logins must wait.
4. **Given** all new logins must wait, **When** the owner uses a device that is already logged in,
   **Then** Sona works as normal there.
5. **Given** a visitor sends a false address with the request, **When** Sona counts wrong passwords,
   **Then** the false address is not used.

---

### User Story 3 - My API keys are safe (Priority: P2)

The API keys move out of the study data into a protected file on the server. New sentences,
explanations and audio still work. Settings says only if a key is set. "Test" tells the truth.

**Why this priority**: In Phase 9 the study data goes to another server and to Google Drive.

**Independent Test**: Start Sona on a copy of the data, search the whole data file for the keys, then
make one new sentence lesson and one new clip.

**Acceptance Scenarios**:

1. **Given** study data with saved keys, **When** the owner sets Sona up, **Then** the keys are in the
   protected file and no part of them is left in the study data file.
2. **Given** the keys are in the protected file, **When** the owner asks for a word explanation, new
   sentences or a new clip, **Then** it works as before.
3. **Given** the owner opens Settings, **When** a key is set, **Then** it shows "key is set" and has no
   field to type a key.
4. **Given** a false or expired OpenRouter key, **When** the owner presses "Test", **Then** Sona says
   the key is not valid.
5. **Given** a service refuses a key, **When** Sona shows the reason, **Then** no part of the key is in
   the message.

---

### User Story 4 - Article import reads only public pages (Priority: P2)

The owner imports an article from a web address as before. An address that points inside the server
or the home network is refused.

**Why this priority**: Sona will run next to other private services in Phase 9.

**Independent Test**: Import one public article, then try internal addresses, and a public address
that sends Sona on to an internal one.

**Acceptance Scenarios**:

1. **Given** a public article address, **When** the owner imports it, **Then** the lesson is saved as
   before.
2. **Given** an address of the server itself or of a private network, by number or by name, **When**
   the owner imports it, **Then** it is refused before that address is contacted, and
   nothing is saved.
3. **Given** a public page that sends Sona on to an internal address, **When** the owner imports it,
   **Then** it is refused.
4. **Given** a page that is very large or very slow, **When** the owner imports it, **Then** Sona stops
   and says why.

---

### User Story 5 - Paid services have a limit (Priority: P3)

If someone gets in, or if something in Sona goes wrong, it cannot spend a lot of API credit.

**Why this priority**: It limits the damage after the other protections fail.

**Independent Test**: Reach the limit with a pretend service, then check that saved lessons, saved
clips and review still work.

**Acceptance Scenarios**:

1. **Given** the limit is reached, **When** the owner asks for something new from a paid service,
   **Then** Sona says the limit is reached and when to try again, and no paid call is made.
2. **Given** the limit is reached, **When** the owner plays a saved clip, opens a saved explanation or
   reviews cards, **Then** it works.

---

### Edge Cases

- No password is set yet: Sona does not start, and says how to set one.
- The login ends while a page is open: the next action opens the login page, and nothing is shown as
  saved when it was not.
- The owner forgets the password: they set a new one on the server. All devices must log in again.
- The protected file can be read by other users of the computer: Sona does not start, and says why.
- A key is not set: saved lessons, saved clips and review work, as today.
- Setup is stopped halfway: the keys are never lost. They leave the study data only after they are in
  the protected file.
- Setup runs a second time: it does not replace existing keys without asking.
- Another website tries to use the owner's login: the request is refused.
- A web address changes its target between the check and the reading: the checked address is the one
  that is read.
- An internal address is written in an unusual way (as one number, or as an IPv6 form of an IPv4
  address): it is refused.

## Data Ownership & Learning Load Impact *(mandatory)*

### Learner Data & Privacy

- **Removed** from the web copy of the study data: the OpenRouter key, the OpenAI key, and
  the saved error texts of failed audio, because such a text can hold a part of a key. Nothing else is
  removed.
- **Added** to the study data: a list of logged-in devices. It cannot be used to log in if the file is
  stolen.
- **New protected file**, outside the repository: the keys, and the password in a form that cannot be
  turned back.
- The desktop data is only read, never changed. The desktop app keeps its own keys there until
  Phase 9.
- Outside services get the same text as today. The font no longer comes from another website, so
  opening Sona contacts only Sona.

### Source Material & Provenance

- No change. An imported article keeps its web address as its source.

### Review Load & Recovery

- No new review work. No change to the limits.

### Reading, Listening, and TTS

- Audio clips need a login, like everything else. When the paid limit is reached, sentences stay
  readable without audio, as today when the voice service is down.

## Requirements *(mandatory)*

### Functional Requirements

**Login**

- **FR-001**: Without a login, Sona MUST give only the login page and the files that page needs.
  Every other page, file, action and audio clip MUST be refused.
- **FR-002**: Sona MUST have one password, with no user name, no sign-up and no reset by email.
- **FR-003**: Sona MUST keep the password only in a form that cannot be turned back. The owner MUST be
  able to set it on the server without it being shown on the screen or saved in the command history.
  It MUST have at least 12 characters.
- **FR-004**: Sona MUST NOT start without a password.
- **FR-005**: A login MUST survive a browser restart and a server restart, and MUST end
  30 days after its last use.
- **FR-006**: There MUST be a "Log out" button. It MUST end the login of this device on the
  server. Other devices stay logged in.
- **FR-007**: A new password MUST end all logins.
- **FR-008**: The login page MUST have the current look of Sona and MUST work on a phone-sized screen.

**Attempts**

- **FR-009**: After 5 wrong passwords in 15 minutes from one visitor, Sona MUST refuse that visitor's
  logins until 15 minutes have passed.
- **FR-010**: After 50 wrong passwords in one hour from everyone together, Sona MUST refuse all new
  logins until the hour has passed. Devices that are logged in MUST NOT be affected.
- **FR-011**: Behind the web proxy, Sona MUST count by the visitor's real address, and MUST believe
  the proxy's word for it only when the request really comes from the local proxy.

**Keys**

- **FR-012**: The web version MUST read API keys only from the protected file. They MUST NOT be in the study data,
  including deleted parts of the file.
- **FR-013**: The keys that are saved today MUST move to the protected file without being typed again
  and without being shown.
- **FR-014**: Settings MUST show only if each key is set. It MUST NOT have fields to type a key.
- **FR-015**: No answer, message or log may have an API key, a part of one, or the password.
- **FR-016**: "Test" MUST ask the service about the key itself and MUST refuse a false key.

**Paid services**

- **FR-017**: Sona MUST limit new requests to paid services to 100 in one hour and 300 in one day.
  Saved clips and saved explanations MUST NOT count.

**Article import**

- **FR-018**: Import MUST read only `http` and `https` addresses that point to the public Internet.
  Addresses of the server, private networks and other special ranges MUST be refused, by number or by
  name. Only the normal web ports (80 and 443) are allowed.
- **FR-019**: Every redirect MUST get the same check, and there MUST be at most 5.
- **FR-020**: Import MUST stop after 15 seconds or 5 MB.

**Server**

- **FR-021**: The public address MUST be a setting. Sona MUST refuse requests for any other address,
  and requests that come from other websites.
- **FR-022**: Sona MUST still listen only on the computer itself.
- **FR-023**: Sona MUST load nothing from other websites, and other websites MUST NOT be able to show
  Sona inside their pages.
- **FR-024**: The parts Sona is built from MUST have no known critical or high security problem that
  has a fix. The desktop-only parts are not included, because they leave in Phase 9.

**Nothing breaks**

- **FR-025**: Everything the owner can do today MUST work after login, except typing API keys.
- **FR-026**: The desktop app MUST still build, as a way back.
- **FR-027**: The full test run MUST have no failures and MUST cover FR-001 to FR-021.

### Key Entities

- **Password**: one, for the owner. Lives in the protected file, in a form that cannot be turned back.
- **Login**: one logged-in device, with its last use and its end. Ends by logout, by time, or by a new
  password.
- **API key**: one for each outside service. Lives only in the protected file.
- **Attempt count**: wrong passwords, for one visitor and for everyone.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 100% of Sona's actions, pages and audio addresses are refused without a login, except
  the login page and its files.
- **SC-002**: A stranger can try at most 1,200 passwords in one day, from any number of addresses.
- **SC-003**: The owner logs in once and does not see the login page again in daily use.
- **SC-004**: A search of every byte of the study data finds 0 API keys and 0 parts of them.
- **SC-005**: Lessons, sentences, cards, ratings, known words and clips have the same counts before and
  after the change.
- **SC-006**: 100% of a list of internal addresses is refused, by number, by name, by redirect and in
  unusual forms.
- **SC-007**: The full test run shows 0 failures.

## Out of Scope

- Putting Sona on Rumah, the data move and the backup (Phase 9).
- A new voice or text model (Phase 10).
- A new look, and small screens for the other pages (Phase 11).
- User accounts, sign-up, password reset by email, and a second login step.
- A list of logged-in devices on the screen, and changing the password in the browser.

## Assumptions

- One owner, who can use a terminal on the server to set the password and the keys.
- The OpenAI key stays until Phase 10, because the old voice still works until 2027-01-06.
- Paid counts and attempt counts may start again from zero when the server restarts. A visitor cannot
  restart the server.
- A stranger who tries many passwords can make the owner wait on a **new** device (FR-010). This is
  the price of the limit for everyone.
- The setting "max LLM calls per session" is saved today but does nothing. It stays as it is. FR-017 is
  a separate, fixed limit.
