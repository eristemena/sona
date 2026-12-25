# Feature Specification: Voice and AI

**Feature Branch**: none (work is done on `main`)  
**Created**: 2026-12-25  
**Status**: Draft  
**Input**: User description: "All Korean audio in Sona should use one natural Korean voice, and the
highlighted word should match the word being spoken. Lessons made before this change should get the
same voice. The learner can still change the playback speed. New sentences and grammar explanations
should be natural and correct for the learner's level. When the voice or AI service is not available,
the learner sees why, and can keep reading and reviewing saved content."

## Clarifications

### Session 2026-12-25

- Q: Which speed does audio start with? → A: 1x of the new voice. Reading keeps 0.75x, 1x and 1.25x.
  Review plays at 1x.
- Q: What does Settings show for the voice, now that there is only one? → A: The name "Hyunsu" and the
  Preview button. The list of voices goes away.
- Q: How does Sona reach the text model? → A: Directly at the Claude API of Anthropic. Not through
  OpenRouter any more. The two models to compare stay Claude Haiku 5.5 and Claude Sonnet 5.6.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - New audio in one natural voice (Priority: P1)

The learner opens a sentence that has no audio yet and presses play. The new voice reads it, and the
word on the screen lights up when it is spoken.

**Why this priority**: The old voice service stops on 2027-01-06. After that day Sona cannot make new
audio without this.

**Independent Test**: On a restored backup, open sentences without a clip, press play, and compare the
highlighted word with the sound at the start, in the middle and at the end.

**Acceptance Scenarios**:

1. **Given** a sentence without a clip, **When** the learner opens it and presses play, **Then** the
   new voice reads the whole sentence.
2. **Given** a sentence of several words, with punctuation, numbers or Latin letters in it, **When** it
   plays, **Then** the highlighted word is the spoken word, also in the middle of the sentence.
3. **Given** the same sentence in two lessons, or on a review card, **When** it plays in the second
   place, **Then** the same clip is used, no new one is made, and the word times are just as exact.
4. **Given** a playing sentence, **When** the learner chooses another speed, **Then** the sound and
   the highlight change speed together.
5. **Given** a review card with a sentence, **When** the learner turns it, **Then** the new voice
   reads the sentence.

---

### User Story 2 - I see why there is no new audio (Priority: P1)

The voice service does not answer, refuses the key, or has reached a limit. The learner reads a short
reason, and everything that is saved still works.

**Why this priority**: It goes live together with the new voice. A free service has limits, so this
will happen.

**Independent Test**: Make the service fail in each way and look at the reading, review and settings
screens.

**Acceptance Scenarios**:

1. **Given** the service does not answer, **When** the learner opens a new sentence, **Then** within
   20 seconds a message says so, and the text stays readable.
2. **Given** the service refuses the key, **When** a clip is needed, **Then** the message says that
   the key was refused.
3. **Given** too many clips in one minute, **When** a clip is needed, **Then** Sona waits a short time
   or says when to try again.
4. **Given** the free amount is used up, **When** a clip is needed, **Then** the message says that the
   voice service has no free amount left, and that new audio has to wait.
5. **Given** no voice key at all, **When** the learner opens a sentence or a card with a saved clip,
   **Then** it plays with the right highlight.
6. **Given** a failure, **When** the service works again and the learner tries again, **Then** the
   clip is made. A failure is never saved as if it were a clip.

---

### User Story 3 - Old lessons have the same voice (Priority: P2)

The learner opens a lesson from before this change. All sentences that had a clip now have the new
voice, with exact word times.

**Why this priority**: The old clips still play after 2027-01-06, so this can wait for the first step.

**Independent Test**: Run the change on a restored backup, stop it halfway, start it again, then
compare the number of clips and listen to old lessons.

**Acceptance Scenarios**:

1. **Given** 136 sentences with an old clip, **When** the change is done, **Then** all 136 have a clip
   in the new voice with a time for every word.
2. **Given** the change stops halfway, **When** it starts again, **Then** it goes on with what is
   missing, and makes no clip twice.
3. **Given** one sentence fails, **When** the change goes on, **Then** the old clip of that sentence
   still plays, and the report names how many failed.
4. **Given** a sentence with an old clip and a new clip that cannot be made, **When** the learner opens
   it, **Then** the old clip plays. No old clip is lost before the new one exists.
5. **Given** the change is done, **When** the owner wants the old clips back, **Then** the old files
   and their word times are still there.

---

### User Story 4 - Good sentences and explanations from one model (Priority: P2)

New sentences, the difficulty check, word lookups and grammar explanations come from one current
Claude model, straight from Anthropic. The owner picked it after he compared two of them.

**Why this priority**: The old model still works today, so it is less urgent than the voice.

**Independent Test**: Give two models the same requests. The owner reads both answers without knowing
which model wrote them, and picks one. Then make a lesson and tap words with that model.

**Acceptance Scenarios**:

1. **Given** the same few requests for both models, **When** the owner compares the answers, **Then**
   he sees sentences, difficulty results, word lookups and grammar explanations of both, and the price.
2. **Given** his choice, **When** the learner makes a lesson, taps a word or asks for a grammar
   explanation, **Then** only the chosen model is used.
3. **Given** saved explanations of the old model, **When** the learner opens one again, **Then** it is
   shown at once, and is made new in the background.
4. **Given** there is no Claude key, the key is refused, the credit is used up, the owner's monthly
   limit is reached, there are too many requests, or Claude cannot be reached, **When** the learner taps
   a word or makes a lesson, **Then** the message says which of these it is.
5. **Given** the new version is live and the Claude key does not work, **When** the owner goes back to
   the version before, **Then** new lessons and lookups work as before, because the old key is still there.

---

### User Story 5 - Nothing depends on the old companies (Priority: P3)

The keys of OpenAI and OpenRouter, and everything that used them, are gone from the web app.

**Why this priority**: It is a clean-up. It is safe only when all other steps work.

**Independent Test**: Remove both old keys, search the app for both old services, and use every screen.

**Acceptance Scenarios**:

1. **Given** both old keys are removed, **When** the learner uses reading, review, new lessons and
   settings, **Then** everything works.
2. **Given** the settings screen, **When** the learner opens it, **Then** it shows the two services that
   Sona really uses, Azure for the voice and Claude for the text, and a test for each.

---

### Edge Cases

- The voice gives a number or a Latin word in several parts, or two words in one part. The highlight
  must stay on the right word and never move back.
- The voice gives no time for one word, or no times at all. The sentence still plays. A clip with
  missing word times is not saved as exact.
- A sentence that is edited gets a new clip. The old clip of the old text is not played.
- Two devices open the same new sentence at the same moment. One clip is made.
- The learner opens a lesson while the old clips are being made again. Both work, and together they
  stay under the limit of 20 calls a minute.
- A sentence has characters with a special meaning for the service, like `&` or `<`. It is read as
  normal text.
- The server stops while a clip is written. A half file is never played.
- After this version, the previous version must still open the data and play a clip.
- Claude does not want to answer a request, or its answer is cut off or has another form. Nothing is
  saved, and the learner can try again.
- A request to Claude fails for a moment. Sona does not repeat it by itself in secret, because each
  request must count for the limit.

## Data Ownership & Learning Load Impact *(mandatory)*

### Learner Data & Privacy

- New audio files and word times are added on the learner's server. The old files and their word times
  stay until the owner removes them.
- The voice service (Azure) receives the text of one sentence. Anthropic receives the topic and the new
  sentences, or the word and its sentence. Neither receives progress, cards or a name.
- Keys are only in the protected file on the server and in the Keychain of the owner's Mac. They are never
  shown, logged or put in the public repository. The same is true for real sentences of the learner.

### Source Material & Provenance

- Lessons, sentences, cards and their sources do not change. Only the audio of a sentence changes.
- Every clip keeps the name of the service, the model and the voice that made it. Every saved
  explanation keeps the name of its model.

### Review Load & Recovery

- This feature makes no new cards and does not change when a card comes back.

### Reading, Listening, and TTS

- Reading and review use the same clip for the same sentence.
- When the voice service is down, saved clips play, and all text, lookups that are saved, and review
  work.

## Requirements *(mandatory)*

### Functional Requirements

**Voice**

- **FR-001**: All new Korean audio MUST use one voice, `ko-KR-Hyunsu` HD, also in review and in the
  preview in settings.
- **FR-002**: Every new clip MUST have a time for every word of the sentence, taken from the voice
  service and not guessed. Only when the service gives one time for two words together, like a number
  with its unit, Sona divides that time by the length of the words.
- **FR-003**: The highlighted word MUST be the spoken word, also with punctuation, numbers, Latin
  letters and at every playback speed.
- **FR-004**: The same sentence MUST have one clip for reading and review, with its word times,
  no matter where it was made first.
- **FR-005**: The learner MUST be able to change the playback speed in reading, without a new clip.
- **FR-006**: Audio MUST start at 1x in a lesson without a saved speed, and always play at 1x in review.
- **FR-007**: Settings MUST show the name of the voice and a preview button, and no list of voices.

**Failures and limits**

- **FR-008**: Every request to the voice service MUST end in at most 20 seconds, with a clip or with
  a reason.
- **FR-009**: The learner MUST see a different message for: no key, key refused, too many requests in a
  minute, monthly amount used up, and service not reachable.
- **FR-010**: Word lookup, grammar explanation and new lessons MUST show a different message for: no
  Claude key, key refused, no credit left, the owner's monthly limit reached, too many requests, and
  Claude not reachable or too busy.
- **FR-011**: Saved clips and saved explanations MUST work without any key, in reading and in review.
- **FR-012**: Sona MUST NOT send more than 20 voice requests in 60 seconds, for all work together.
- **FR-013**: Sona's own limit of 100 paid requests an hour and 300 a day MUST stay, and MUST count
  every request that is really sent.
- **FR-014**: Sona MUST stay on the free tier of the voice service.

**Old clips**

- **FR-015**: Every sentence that had an old clip MUST get a new one with exact word times.
- **FR-016**: This work MUST be safe to stop and start again, and MUST NOT pay twice for one sentence.
- **FR-017**: An old clip MUST stay playable until the new one of the same sentence exists.
- **FR-018**: The old files and their word times MUST be kept, so the owner can go back.
- **FR-019**: This work MUST start on the live data only after a fresh backup, a copy of the old files,
  and the owner's own yes.

**Text model**

- **FR-020**: The owner MUST be able to compare two models on the same requests before one is chosen.
- **FR-021**: New sentences, the difficulty check, word lookups and grammar explanations MUST use the
  one model that the owner picks.
- **FR-022**: Saved explanations of the old model MUST stay readable and be replaced one by one, when
  the learner opens them.

- **FR-030**: All text work MUST go straight to the Claude API of Anthropic, with a key of the owner.
- **FR-031**: Each request to Claude MUST end in at most 60 seconds, with an answer or with a reason. A
  new lesson, which needs two or three requests, MUST end in at most 120 seconds.

**Old services and keys**

- **FR-023**: After the last step, the web app MUST NOT contain OpenAI or OpenRouter: no code, no key, no
  voices and no message that names them.
- **FR-024**: The server setup and the command that adds keys MUST accept the voice key and the Claude
  key, and never show them.
- **FR-025**: Settings MUST show whether the voice key and the Claude key are set, with a test for each.
  The test MUST cost nothing.
- **FR-032**: The old keys MUST stay on the server until a new lesson, a word lookup and a grammar
  explanation have worked there with the Claude key.
- **FR-033**: The owner MUST be able to store the Claude key on his Mac with hidden input. It MUST never
  be in the chat, in a command line or in the repository.

**Going live**

- **FR-026**: Each version MUST leave data that the version before it can open.
- **FR-027**: Sona MUST stay under 512 MB of memory.
- **FR-028**: The look of the reading and review screens MUST NOT change.
- **FR-029**: The older desktop app MUST still build, until it is removed in its own step.

### Key Entities

- **Clip**: The audio of one sentence. Has the text it was made from, service, model, voice, length,
  and a time for each word. Belongs to the text, so lessons and cards share it.
- **Word time**: Start and end of one word of the sentence in the clip.
- **Saved explanation**: Meaning, pattern and grammar of a word in one sentence, with the model that
  wrote it.
- **Service key**: One for the voice (Azure), one for the text (Claude). Sona reads them only from the
  protected file on the server.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: In 20 new clips, every word of the sentence has its own time, and the start of the words
  that are checked by sound is at most 0.2 seconds away from it, also in the middle.
- **SC-002**: A new sentence starts to play within 5 seconds in 9 of 10 tries.
- **SC-003**: All 136 sentences with an old clip have the new voice, and none is without audio at any
  moment.
- **SC-004**: Each of the five voice failures and the six Claude failures shows its own message, and in
  each case a saved lesson can be read, played and reviewed.
- **SC-005**: The owner has picked a text model after he read both answers to the same requests.
- **SC-006**: The month of the change uses less than 5% of the free characters.
- **SC-007**: With both old keys gone, every screen works, and no request goes to OpenAI or OpenRouter.
- **SC-008**: Number of lessons, sentences, cards, ratings and known words is the same before and after.

## Assumptions

- The voice was chosen by ear on 2026-12-25, so other voices are not compared again.
- Only sentences that had an old clip get a new one ahead of time. The other 157 of 293 sentences get
  theirs when they are opened, as today.
- The hidden setting "slow voice" was made for the old service. The new voice cannot speak slower
  itself, so speed comes only from the player.
- Preparing clips costs nothing on the free tier. The two models cost a small amount for each request.
- The older desktop app is put away and gets no new keys. It still builds, plays its saved clips and
  shows its saved explanations, but makes no new audio and no new text after this change.
- The owner has an account with credit in the Claude Console, and sets a monthly limit there. A
  subscription to Claude is not the same as this credit.
- The key test in settings can say that the key is good, but not that there is credit. Only a real
  request shows that.
- Saved explanations are not all made new at once, because that costs money for words that may never be
  opened again.
- The step order is: new voice live, old clips, text model, clean-up. The first step goes live only
  after the restore test of Phase 9.
- The new design and the small screens are Phase 11.
