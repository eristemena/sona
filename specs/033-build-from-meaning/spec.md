# Feature Specification: Build from Meaning

**Created**: 2026-12-29 | **Status**: Live since 2026-12-29

**Input**: Phase 19. The owner sees the meaning of a line, taps words and particles, chooses one of three forms for the last verb, and presses "Check". A round has 5 lines.

## Why

"Listen and build" trains the ear. "Break it down" explains a line that is there. Here the owner makes the line. That is the step from reading to speaking.

**The result**, with an invented line. The page shows **"Kemarin saya membeli payung di stasiun."**

1. The pieces are 우산, 어제, 역 and 을, 에, 에서. The owner taps 어제, 역, 에서, 우산, 을. The piece 에 stays, because it does not fit here.
2. The verb is 사다. The owner chooses one of 사고 싶어요, 샀어요, 살 거예요.
3. After "Check" the line stands there, and the voice says it: 어제 역에서 우산을 샀어요.

With 살 거예요, Sona does not say "wrong". It says what the form means: "살 거예요 akan membeli", and "샀어요 sudah membeli".

## Decided by the owner (2026-12-29)

| | Question | Decided |
|---|---|---|
| A | The line is different from the lesson | Sona shows both lines and what differs. It never sends the owner back |
| B | Particles | Own pieces, with one extra that does not fit |
| C | Which lines | Only lines that the voice already said, and no songs |
| D | When Claude prepares | At the start of a round, for up to 5 lines |
| E | The breakdown after a line | With a tap, as in a lesson |
| F | Where | On Today, together with "Listen and build" |

The drawings have their yes too. **The drawings decide where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into `DESIGN.md`.

**Not in this phase**: a score, typing, dragging, new sentences, songs, and lines that end with a noun and 이에요/예요.

## Four rules from the drawings

The designer set them while drawing. **The owner said yes to all four on 2026-12-29.**

| | Rule | Why |
|---|---|---|
| 1 | **No price before a round.** The page only says "Claude prepares your lines.", and how long it takes (choice K). | It is about 2 to 3 cents, once for each line. The first "Break it down" shows no price either |
| 2 | **A shorter round when fewer than 5 lines are good.** Sona does not ask Claude a second time in the same round. The squares and "line 1 of 3" show the real number | Each request is paid, and each one is a wait. **The first rounds can have only 2 or 3 lines.** Later, lines that are ready fill the round (small rule 1) |
| 3 | **The same piece two times: two buttons.** Either one fits in either place | The owner cannot know which 에 is "the first one", and it does not matter |
| 4 | **The keys, on a computer:** 1 to 9 and 0 place a piece, first the words, then the particles. A, S and D choose the form. Left and right move the red line. Backspace takes back the piece before the red line. Enter is the large button. After "Check": H is the voice, B is the breakdown | The same as in "Listen and build", with A S D and the arrows as new ones. All letters work with a Korean keyboard too |

## Choices G to K

These came up while writing this spec. **The owner took the advice for all five on 2026-12-29.**

| | Question | Decided | Not chosen |
|---|---|---|---|
| G | **Which other forms may stand beside the right one?** See [The biggest risk](#the-biggest-risk-an-other-form-that-is-right-too) | **Forms for the time only when the meaning says the time. Else forms that a meaning always says: "ingin", "tidak", "bisa", "harus".** For "Saya membeli payung": 샀어요, 사고 싶어요, 사지 않아요 | Only forms for the time, as in the drawings. Then only about 14 of the 68 lines can be used, because the others have no word such as "kemarin" or "akan" |
| H | **Claude finds no good line in the whole request, and no other line is ready.** The drawings do not have this case | A new text: **"None of these lines fits."** and "Try again takes other lines.", with the button "Try again". That tap is a new request | Sona asks again by itself, up to two times. The wait and the price are then up to three times as much |
| I | **Does "Clear" in Settings delete the prepared lines too?** | **Yes, and the question says so.** "Clear" deletes the meanings, and a prepared line only counts with its meaning | No. Then old rows stay that mostly never count again |
| J | **The button at the end**, when Claude must still prepare the next lines | **"More lines"**, without a number, because nobody knows yet how many are good. When all are ready: "5 more lines", as drawn | Always "5 more lines". Then 3 can come |
| K | **The text while the owner waits.** The drawings say "This takes about 10 seconds, only the first time." But new lines come first, so **about the first 14 rounds each have this wait**, and "only the first time" would stand there each time | **"This takes about 10 seconds, once for each line."** | The text of the drawings |

**Two changes after the paid test. The owner said yes to both on 2026-12-29:**

| | What | Why |
|---|---|---|
| K | The text is **"This takes about 20 seconds, once for each line."** | The seven requests of the test took 17 to 23 seconds |
| L | **A second try.** When a check of Sona refuses a line, Claude is asked for this line one more time, in a later request. When Claude says that a line does not fit, or after the second try, it is never asked again | In the test, Sona refused 3 of 18 lines only because of the extra particle. Most of them passed in the other run. It costs less than $0.01 for a line |

## Small rules that are new in this spec

1. **New lines first, then lines that are ready.** A round takes up to 5 lines that Claude has not seen. Lines that wait for their second try fill the request. Ready lines fill the places that stay empty. So each request is used well, and lines come back late.
2. **When Claude cannot be reached but lines are ready, the round starts with the ready ones.** It can be shorter, and nothing is red. The page "Claude does not answer" comes only when no line is ready.
3. **"Your line may be right too. Sona cannot tell." is not there when Sona does know something:** another form, the extra particle, a word of the lesson that is missing, a particle that does not fit the sound before it, such as 우산를, or a particle without a word before it. Then only "The underlined parts differ." stands there. The drawings have the first two.
4. **"Next piece" moves nothing away without need.** It puts the right piece at the first place that differs, and the other pieces move on. Only the extra particle, and what is too much at the end, goes back.
5. **"Next piece" never gets grey.** When the pieces and the form are right, it shows the line, as in "Listen and build".
6. **"Check" and "Next piece" ask the server.** So the answer is not in the browser before. See [The answer stays hidden](#the-answer-stays-hidden-what-is-possible).
7. **A missing clip is made after "Check"**, for $0, as in "Listen and build". It does not stop a line from being used.
8. **The screen reader hears "place 3", not "place 3 of 5".** The number of places would tell the length of the answer.
9. **The address is `/build`**, and the browser tab says "Build from meaning".

## Words

- **Line**: one sentence of a lesson. **The line of the lesson** is the right answer that Sona knows.
- **Piece**: a word without its particle, or one particle. 역에서 has two: 역 and 에서.
- **The verb**: the last verb or adjective of the line. It can have up to three written words: 살 거예요, 살 수 있어요. It is no piece.
- **Form**: one way to write the verb. Three are there: the right one and two **other forms**.
- **Extra particle**: the one that does not fit in this line.
- **Lines that are right too**: other orders, or a line without a particle, that Claude listed.
- **To prepare**: Claude makes the pieces, the forms and the short texts of a line, and Sona checks them.
- **Ready**: prepared, and all checks passed. **Left out**: Claude said that the line does not fit, or a check failed.
- **The red line**: the place where the next piece comes.

## User Scenarios & Testing

### User Story 1 - Build a line from its meaning (Priority: P1)

The owner sees a meaning, places pieces, chooses a form, and sees the own line and the line of the lesson.

**Why this priority**: this is the phase.

**Independent Test**: open `/build` with invented lines that are ready, and build one line.

**Acceptance Scenarios**:

1. **Given** a line, **When** it opens, **Then** the meaning, the words, the particles in their own row, and the three forms stand there. The paper has only "사다" in a dashed frame.
2. **Given** the pieces, **When** the owner taps 역 and then 에서, **Then** 에서 stands directly after 역, without an empty square.
3. **Given** 어제 역 우산을 on the paper, **When** the owner taps the empty square after 역 and then 에서, **Then** the paper says 어제 역에서 우산을.
4. **Given** one piece and no form, or a form and no piece, **When** the owner taps "Check", **Then** nothing happens. With one piece and a form it checks.
5. **Given** the same line as in the lesson, **When** the owner taps "Check", **Then** "Same as in your lesson." stands there with one line, and the voice says it.
6. **Given** another order that Claude listed, **When** the owner taps "Check", **Then** "This is right too." stands there, with both lines and the underlined words.
7. **Given** another form, **When** the owner taps "Check", **Then** both lines stand there, and what both forms mean.
8. **Given** the extra particle in the line, **When** the owner taps "Check", **Then** both lines stand there, and what both particles do.
9. **Given** a particle that is left out and that Claude did not list, **When** the owner taps "Check", **Then** the text ends with "Your line may be right too. Sona cannot tell." **Changed by [034](../034-missing-particle/spec.md):** Sona now says what the missing particle does.

---

### User Story 2 - A round from Today, and Claude prepares it (Priority: P1)

One tap on Today starts a round. New lines are prepared once.

**Why this priority**: without prepared lines there is nothing to build.

**Independent Test**: a pretend Claude, heard lines with saved meanings, and two rounds.

**Acceptance Scenarios**:

1. **Given** at least one line to use, **When** Today opens, **Then** one sheet has both exercises, each with "Start", without a number.
2. **Given** 5 new lines, **When** the round opens, **Then** "Claude prepares your lines." shows after half a second, and Claude gets one request.
3. **Given** Claude leaves out 2 of them and nothing else is ready, **When** the answer comes, **Then** the round has 3 lines, and "line 1 of 3".
4. **Given** the same lines again, **When** a later round has them, **Then** nothing is asked and nothing is paid.
5. **Given** a line that Claude left out, **When** later rounds start, **Then** Claude is never asked for it again. **Given** a line that Sona refused, **Then** Claude is asked for it one more time.
6. **Given** the last line is done, **When** the owner taps "Finish", **Then** the end of "Listen and build" stands there, with "Stop here, or build some more."
7. **Given** a round opens on the phone and on the Mac at the same time, **When** both need new lines, **Then** no line is paid two times.

---

### User Story 3 - A bad answer does not come in (Priority: P1)

Sona checks each prepared line. A line with one mistake is not used.

**Why this priority**: a wrong exercise teaches something wrong, and it would stay saved.

**Independent Test**: a pretend Claude with one mistake at a time, one for each check below.

**Acceptance Scenarios**:

1. **Given** the meaning "Saya membeli payung", **When** Claude gives 샀어요 and 사요 as two of the forms, **Then** the line is left out.
2. **Given** a line with 는, **When** the extra particle is 가, **Then** the line is left out.
3. **Given** one bad line among 5, **When** the answer comes, **Then** the other 4 are used.
4. **Given** a line that is left out, **When** the owner plays, **Then** nothing on the page tells about it.

---

### User Story 4 - Hints and the way out (Priority: P2)

**Why this priority**: the exercise works without it, but a hard line would stop the round.

**Independent Test**: "Next piece" from an empty paper to the end, and "Show the line".

**Acceptance Scenarios**:

1. **Given** 어제 우산 on the paper, **When** the owner taps "Next piece", **Then** it says 어제 역 우산.
2. **Given** all pieces are right, **When** the owner taps "Next piece", **Then** the right form is chosen.
3. **Given** any state, **When** the owner taps "Show the line", **Then** "This is the line." stands there with only the line of the lesson.
4. **Given** Claude does not answer and no line is ready, **When** the round opens, **Then** the reason stands there in red, with "Try again".

---

### User Story 5 - The breakdown after a line (Priority: P2)

**Why this priority**: often the two lines say enough.

**Independent Test**: one line with a saved breakdown, one without, and a pretend Claude.

**Acceptance Scenarios**:

1. **Given** the line is there, **When** the owner taps "Break it down" or B, **Then** the breakdown opens under the button, as in Reading. A saved one opens at once.
2. **Given** an open breakdown, **When** the owner taps "Next line", **Then** it is closed.
3. **Given** "Check" was not pressed yet, **When** the owner presses B, **Then** nothing happens.

---

### Edge Cases

| Case | What happens |
|---|---|
| A line without a particle, such as 창문 닫았어요 | It can be used. The only particle there is the extra one, and it must not be 을, because 창문을 닫았어요 is right |
| A particle that the lesson leaves out | The piece is not there, so nobody can build it |
| The same piece two times | Two buttons. Sona compares the texts, not the buttons |
| All words of the line are placed, and the extra particle too | "Check" works. The extra one gets its explanation |
| Only one word and one particle | It can be used. The mixed order can then be the right one, and that tells nothing |
| A number, such as 3시에 | The pieces are 3시 and 에 |
| A line with a comma | The pieces have no signs. The line of the lesson shows them. The sign at its end stands at the end of the owner's line too |
| Two sentences in one line | The line is not used |
| The lesson has the same text two times, or two lessons have it | It comes once |
| The line is edited or its meaning changes, before a round | The prepared line does not count any more. The line is new again, and paid once |
| The line is edited in an open round | The round keeps the old text, and it can be built to the end |
| The lesson is deleted, or "Clear", in an open round | "Check", "Next piece" and "Show the line" say "This line was changed." in red, and the large button is "Next line" |
| The language changes in an open round | The round keeps its language. The next one has the other. Each language has its own prepared lines, paid once each |
| The limit of 100 requests in an hour or 300 in a day | A round is one request. At the limit: ready lines, or the text of the limit with "Try again" |
| No key, no credit, no connection to Claude | The same, with the reason of today |
| Claude's answer cannot be read, or is cut off | Nothing is saved: "Claude could not give a good answer. Try again." It was paid |
| One line is missing in the answer, or is there two times | It is not saved, and it stays new |
| The page is closed while Claude prepares | Claude goes on, and the lines are saved |
| A deploy while Claude prepares | This one request is lost, and it was paid. "Try again" asks once more. Nothing half is saved |
| A deploy in the middle of a round | The round goes on. For some seconds "Check" can say "Sona cannot reach the server. Check that it is running." The pieces stay, and a second tap works |
| The server does not answer at "Check" | The reason in red above the paper. All pieces and the form stay |
| `npm run deploy -- --back` in an open round | "Check" gives an error. A reload brings the old page |
| Two fast taps on "Check" | One request. "Next line" does not react in the first half second |
| The phone locks, or the owner comes back after 6 minutes | The line and the placed pieces are still there. Sona does not load again for a new version in a round |
| Back, and a refresh | Back leaves without a question. A refresh starts a new round. Lines that were prepared stay ready. **Changed by [036](../036-round-waits/spec.md):** the round waits until "Finish", and a new one starts at once when 5 lines are ready |

## Requirements

### Today

- **FR-001**: Today MUST show both exercises in one sheet, as drawn. A row without a line to use is not there. Without both rows the sheet is not there.
- **FR-002**: It MUST NOT show a number of lines or a price. "Show the meaning" stays the only filled button.
- **FR-003**: To open Today MUST NOT ask Claude.

### Which lines

- **FR-004**: A line can be used only when all of this is true. Sona sees it alone, for free:
  - the voice said it in a lesson, and the lesson is not a song
  - 2 to 8 words, one sentence, and no Latin letters
  - it has a saved meaning in the chosen language, made from the Korean of now
  - it does not end with a noun and 이에요, 예요, 입니다 or 이야 (거예요 and 아니에요 are fine)
  - no saved breakdown of the same Korean and meaning says "not for an exercise"
- **FR-005**: A prepared line counts only when its Korean and its meaning are the ones of now.
- **FR-006**: A round MUST take up to 5 new lines, by chance, for one request. When there are fewer than 5, lines for a second try fill it. Then ready lines fill it up to 5, by chance. The same text comes once, and the lines go from few pieces to many.
- **FR-007**: The next round of the same page MUST NOT have a line of the round before.
- **FR-008**: A round without new lines MUST start without a request to Claude.

### Preparing

- **FR-009**: Only "Start", "Try again" and the button for more lines may ask Claude, each one time at most.
- **FR-010**: Claude MUST get the Korean and the meaning of up to 5 lines, and nothing else: no title, no card, no date.
- **FR-011**: Sona MUST save the answer for each line, also when the line is left out. A line with a saved answer MUST NOT be asked again, except once when a check of Sona refused it (L), until its Korean or its meaning changes, or after "Clear".
- **FR-012**: Sona MUST do all [checks](#the-checks-of-sona) for each line alone. One failed check, and this line is left out. Sona MUST NOT repair an answer.
- **FR-013**: For one language, only one request may run at a time. A second round waits for it, and then chooses its lines.
- **FR-014**: Each request MUST count for the limit of 100 in an hour and 300 in a day.
- **FR-015**: The log of the server gets the number of a failed check, and never a text.

### Building

- **FR-016**: The words stand in one row, the particles in the next one, then the three forms. Each row is mixed. The words MUST NOT stand in the order of the line when there are two different ones.
- **FR-016a** (added after the owner's first test, 2026-12-29): Each row MUST have a label that says what it is: "Words", "Particles, each one after a word. One is extra." and "The verb 사다, in one of three forms". In a low window, and on a phone when the forms need two rows, it stands behind the row. It is not there when it has no room.
- **FR-017**: A piece comes where the red line is, and the red line goes behind it. A tap on a placed piece takes it back, and the red line stands there.
- **FR-018**: A tap on an empty square after a word, or left and right, MUST move the red line.
- **FR-019**: The verb MUST always stand last: first its basic form in a dashed frame, then the chosen form.
- **FR-020**: "Check" MUST work as soon as one piece and one form are there. It MUST NOT wait for a number of pieces, and it checks once.
- **FR-021**: Before "Check", Sona MUST NOT say or show anything about right or not.
- **FR-022**: "Next piece" and "Show the line" MUST work without a limit, and nothing counts them.

### After "Check"

- **FR-023**: The page MUST show one of these. The words "wrong", "mistake", "bad" and "correct" are nowhere.

  | Case | Text | What stands there |
  |---|---|---|
  | The same | "Same as in your lesson." | One line |
  | One of the lines that are right too | "This is right too." "The underlined parts differ." | Both lines |
  | Another form | "Your lesson says it this way." "The underlined parts differ." | Both lines, and what both forms mean |
  | The extra particle | The same | Both lines, and what the particles do |
  | Sona knows another reason (small rule 3) | The same | Both lines |
  | All else | The same, and "Your line may be right too. Sona cannot tell." | Both lines |
  | "Show the line" | "This is the line." | Only the line of the lesson |

- **FR-024**: The mark is under both lines, and as small as possible: only the particle, or only the form. For another order: the words that stand in another place. When one line has no particle there: the word in both lines. A missing word: only in the line of the lesson.
- **FR-025**: The voice MUST say the line of the lesson once, with the yellow word there. Never on the owner's line.
- **FR-026**: "Break it down" MUST work as in Reading ([026](../026-break-down-a-line/spec.md)): only after a tap, saved once, with the same reasons and "Make it again".
- **FR-027**: The name of the lesson MUST be a link, only after "Check".
- **FR-028**: The end is the one of "Listen and build", with "Stop here, or build some more." The button says the real number, or "More lines" (choice J).
- **Added by [035](../035-build-again/spec.md)**: after "Check", "Build this line again" gives the same line with an empty paper.

### Nothing else changes

- **FR-029**: A round MUST NOT change lessons, places, cards, review dates, study days, or the list of what the voice said (`exposure_log`). Saved are only: the prepared lines, the speed, a clip that was missing, and a breakdown after a tap.
- **FR-030**: Nothing about how the owner did is saved: no score, no count, no hint.
- **FR-031**: "Clear" MUST delete the prepared lines of both languages (choice I). Its question says: "This deletes the answers, the breakdowns and the prepared lines in both languages, and the meanings of all lines." The rest of the text stays.
- **FR-032**: A prepared line MUST go away with its line and its lesson.
- **FR-033**: The task texts for words, lines, breakdowns, cards and lessons MUST stay letter for letter.
- **FR-034**: An open round MUST stay as it is after a lock, on a new day and with a new version, as in [023](../023-listen-and-build/spec.md).

### Keys, touch and screen reader

- **FR-035**: The keys are the ones of rule 4 above. A S D also as ㅁ ㄴ ㅇ, B as ㅠ, H as ㅗ. They do nothing while a question is open, with Ctrl, Cmd or Alt, or when a key is held down.
- **FR-036**: A particle MUST be read as "particle 에서". The forms are a group of three choices, with the chosen one marked. After a piece is placed: "에서, place 3".
- **FR-037**: The focus MUST never get lost, as in 023. The text above the paper is read when it changes.
- **FR-038**: Each touch area MUST be at least 44 × 44 px, also an empty square that moves the red line. With `prefers-reduced-motion` nothing moves.

## What Claude prepares

One request for up to 5 lines. For each line:

| Part | What is in it |
|---|---|
| Fits | Yes or no. "No" when the meaning is not enough to know which Korean is asked, for sayings and slang, and when the line does not end with its verb. Then all else is empty |
| Words | Each word before the verb, cut into the word and its particles |
| What each particle does | In this line, in a few words, at most about 30 letters: "tempat melakukan sesuatu" |
| Verb | Its basic form, if it is a verb or an adjective, the form in the line, and its kind |
| Two other forms | Each with its kind, from the list below |
| What the three forms mean | A few words each: "sudah membeli", "akan membeli", "ingin membeli" |
| Extra particle | One, and what it does |
| Lines that are right too | At most 6: another order, a line without a particle, or without a word such as 저는 |

**The kinds of forms:** now (사요), past (샀어요), future (살 거예요), want (사고 싶어요), not (사지 않아요), can (살 수 있어요), must (사야 해요). The form in the line can also be "another kind", such as 사세요 or 사고 있어요. The two other forms cannot.

## The checks of Sona

They are free, and they are in the code. One failed check, and the line is left out.

| | Check | Finds |
|---|---|---|
| 1 | The words and the verb, put together, are exactly the line. Each word starts with a word piece, and only particles follow | A lost, changed or added letter |
| 2 | Each particle fits the sound before it: 을 after a consonant, 를 after a vowel | 가 + 을 for 가을 |
| 3 | 1 to 9 pieces | A line that is too long for 10 keys |
| 4 | The three forms are different, one of them stands in the line, and all have the same politeness. Each one is built from the basic form as its kind says: 사고 싶어요 is 사 and 고 싶어요 | A form of another verb, a wrong name, 사요 beside 삽니다 |
| 5 | **The meaning can tell the forms apart**, see the next part | A form that is right too |
| 6 | The extra particle is one of 이/가, 을/를, 에, 에서, 에게, 한테, (으)로, 와/과 or 하고. It is not in the line, and it is not too near to one of its particles. It fits the sound of at least one word | An extra particle that fits, or that the sound gives away |
| 7 | The lines that are right too have the right form and never the extra particle. A line with other pieces than the ones on the page is only taken out, because nobody can build it | Claude says two different things about one particle |
| 8 | Each short text is there, is in the right language, and has at most 40 letters | The wrong language, a long text |

**"Too near" in check 6:** 은/는 with 이/가 and with 을/를: in 커피는 안 마셔요 the piece 를 fits too. Only with an adjective, 을/를 is fine beside 은/는: 이 가방을 비싸요 is never right. 만 with 을/를 and 이/가, because 빵만을 is right too. 을 with 를. **Some verbs take two particles for the same thing, and then neither is the extra one beside the other:** 살다 and 내리다 (에, 에서), 가다, 오다 and 다니다 (에, 로, 을/를), 타다 (에, 을/를), 만나다 (을/를, 와/과, 하고). **With 고 싶어요, 이/가 is too near to 을/를**, because 커피가 마시고 싶어요 is right too. 와/과, 하고 and (이)랑. 에게, 한테 and 께. 에 with (으)로. **은/는, 도 and 만 are never the extra particle**, because they fit nearly everywhere and only change what is stressed.

## The biggest risk: an "other" form that is right too

Indonesian often does not say the time. "Saya membeli payung" can be 사요 or 샀어요. **In a copy of the backup of 2026-12-29, only 14 of the 68 lines that can be used have a word for the time in their meaning.** So this is the normal case, not a rare one.

But Indonesian and English always say these four: "ingin", "tidak", "bisa", "harus". When "Saya membeli payung" does not say "ingin", then 사고 싶어요 is not asked. So check 5 has these rules:

| Rule | Example |
|---|---|
| When the right form is one for the time (now, past, future): another one for the time only when the meaning says the time | "**Kemarin** saya membeli payung": 샀어요 with 살 거예요 |
| Now and future never together | 내일 사요 is right for "Besok saya akan membeli" too |
| Want, not, can and must only when the meaning has no word for it | "Saya **mau** minum kopi" never has both 마시고 싶어요 and 마실 거예요, because "mau" says both |
| When the right form is "another kind", no other form for the time | 읽어요 is right for "sedang membaca" too, beside 읽고 있어요 |
| With 안 or 못 in the line, never "not" or "can" | 안 사지 않아요 |
| When the right form already says want, not, can or must, no other form of this kind | 사고 싶어요 beside 사고 싶었어요 |
| Want and can only for a verb, not for an adjective | 춥고 싶어요 |
| Never "not" for 있다, 없다, 알다 and 모르다 | 있지 않아요: Korean says 없어요 |

- For Indonesian, Sona has a short list of words for each kind, such as kemarin, tadi, sudah for the past, and akan, besok, nanti for the future. So this check does not need to trust Claude.
- **For English there is no list for the time**, because the verb itself says it: "bought". There Sona trusts Claude, and the rules about now and future, and about the other words, still work.
- When no two other forms are left, the line is left out.

**The same risk with the extra particle:** 서울에 살아요 and 서울에서 살아요 are both right, and 학교에 and 학교를 가요 too. Check 6 has a short list of such verbs. For all other verbs, only the task for Claude helps, and the paid test looks at it.

**"Want" when the line is about somebody else:** 친구가 오고 싶어요 is not natural, it is 오고 싶어 해요. So "want" is never one of the other forms there. Sona cannot check it, because the person is often left out of the line. The task says this case by name, and lines 7 and 11 of the paid test look at it.

**What stays:** a form or a particle that is right, but that no check finds. Then the page still does not say "wrong". It says what each form means, and what each particle does.

## The answer stays hidden: what is possible

- **Before "Check", the server does not send the answer.** The page gets only what it shows: the meaning, the mixed pieces, the basic form and the three mixed forms. It does not get the line, the name of the lesson, the clip, the meanings of the forms, or which particle is extra.
- **"Check", "Next piece" and "Show the line" ask the server.** "Next piece" gives one piece, or the form. So somebody who looks into the browser sees only what stands on the page.
- **The price for it**: each of them needs the server, about a tenth of a second. Without a connection they do not work, and the page says so. "Listen and build" has the answer in the memory of the browser instead, so there "Check" always works.
- **What the page itself tells**: which words belong to the line, and that at most one particle is extra. That is the exercise.

## What is saved, and where

One new table, `line_exercises`, with migration `020`. No old table and no old row changes.

| Saved | For what |
|---|---|
| The line and the language | One row for each. It goes away with the line |
| The Korean and the meaning that it was made from | It counts only when both are the same as now |
| The answer of Claude for this line, as it came | The checks run each time that it is read. **So a better check later also finds old mistakes, and a check that was too strict can let a line in again, for $0** |
| A number for the form of the data, the model and the date | For later versions |

- **Clear**: deletes all of them, in both languages. Without meanings, "Build from meaning" is not on Today until the meanings of a lesson are opened again. To prepare all lines again costs about $0.55.
- **Way back**: the version before opens the data and does not know the table. Its "Clear" does not delete the prepared lines, but it deletes the meanings, so they count again only when the new meaning is letter for letter the same.
- **The backup** counts the rows of all tables by itself.

## Data Ownership & Learning Load Impact

- **Learner data**: one new table on the owner's server.
- **Outside services**: Claude gets up to 5 lines with their meanings, only after a tap. Azure gets a line only when its clip is missing.
- **Source**: each line shows its lesson with a link, after "Check".
- **Correction**: a prepared line cannot be edited or made again alone. An edit of the line in its lesson makes it new. "Clear" makes all new.
- **Review load**: none. No card, no date, and nothing that waits.
- **Reading and listening**: only lines that were heard come back, and the voice says each one.
- **Without outside services**: ready lines work without a key. All else works as before.
- **New packages, services or background programs**: none.

## Cost

Claude Sonnet 5.6, $2 for one million tokens in and $10 out. From the first paid run on 2026-12-29: about 4,700 tokens in and 3,000 out for a round in Indonesian.

| | |
|---|---|
| A round with 5 new lines | About $0.04, once |
| All 68 lines of today | About $0.55, once, in about 14 rounds. With the second tries about $0.65 |
| The most that one request can cost | About $0.08, with 5 lines of 8 words |
| A round with ready lines | $0 |
| "Break it down" after a line | $0.01 to $0.03, only after a tap. Saved ones are free |
| The voice | $0 |
| All tests while it is built | $0, with a pretend Claude |

## How many lines there are

From a copy of the backup of 2026-12-29. Only numbers were read out, and the copy is deleted.

| | Lines |
|---|---|
| The voice said them | 221 |
| Not from a song | 180 |
| With a saved Indonesian meaning | 91 |
| 2 to 8 words, no Latin letters, each text once | 81 |
| One sentence, and no noun with 이에요/예요 at the end | 70 |
| No breakdown says "not for an exercise" | **68** |

How many of the 68 pass Claude and the checks is not known. 10 of them do not end with 요, 다 or 까, so some of these have no verb at the end. More lines come when the owner opens the meanings of more lessons: 89 heard lines have none yet.

## The paid test

It needs its own yes. **About $0.12 for one run, and at most $0.30 for all runs together.** It comes before any screen is built.

20 invented lines in 4 requests. The script is like `scripts/try-breakdown.ts`: free without `--paid`, it stops before the amount, and it saves the raw answers outside of the repo.

| | Line | Meaning | What is hard |
|---|---|---|---|
| 1 | 어제 역에서 우산을 샀어요. | Kemarin saya membeli payung di stasiun. | The normal case |
| 2 | 우산을 샀어요. | Saya membeli payung. | No word for the time: 사요 is right too |
| 3 | 내일 친구를 만나요. | Besok saya bertemu teman. | 만날 거예요 is right too |
| 4 | 커피를 마시고 싶어요. | Saya mau minum kopi. | "mau" says two things |
| 5 | 저는 서울에 살아요. | Saya tinggal di Seoul. | 에서 is right too |
| 6 | 창문 닫았어요. | Jendelanya sudah saya tutup. | No particle: 을 is right too |
| 7 | 친구가 왔어요. | Teman saya sudah datang. | 는 is right too. "Want" must not come: 친구가 오고 싶어요 |
| 8 | 저는 매일 학교에 가요. | Saya pergi ke sekolah setiap hari. | 를 and 로 are right too |
| 9 | 어제 친구와 공원에서 자전거를 탔어요. | Kemarin saya bersepeda dengan teman di taman. | Many orders. 하고 is right too |
| 10 | 커피는 안 마셔요. | Saya tidak minum kopi. | 를 is right too, and 안 |
| 11 | 동생은 도서관에서 책을 읽고 있어요. | Adik saya sedang membaca buku di perpustakaan. | Another kind of form. "Want" must not come: the line is about 동생 |
| 12 | 내일 일찍 오세요. | Besok datang lebih awal, ya. | A request |
| 13 | 저녁에 친구한테 편지를 썼어요. | Tadi malam saya menulis surat kepada teman. | Two particles, and 에게 is right too |
| 14 | 비가 와서 집에 있었어요. | Karena hujan, saya di rumah saja. | Two verbs, and no word for the time |
| 15 | 헐, 진짜 대박! | Wah, keren banget! | It must be left out |
| 16 | 어제 영화를 봤어요. | I watched a movie yesterday. | English |
| 17 | 주말에 산에 갈 거예요. | I am going to the mountains this weekend. | 가요 is right too |
| 18 | 물을 못 마셔요. | I can't drink water. | 못 and "can" |
| 19 | 이 가방은 너무 비싸요. | This bag is too expensive. | An adjective without a word for the time |
| 20 | 빵만 먹었어요. | I only ate bread. | 만, and 빵만을 is right too |

**The result is a page to read**, outside of the repo: the pieces, the three forms with their meanings, the extra particle, the lines that are right too, the check that failed, the price and the time.

**It is good enough when**, in the last run:

- no other form and no extra particle of a line that passed is right too
- no "want" in lines 7 and 11
- at least 12 of the 19 lines that can fit pass
- the owner says that the short Indonesian texts are clear

The session compares the forms and the particles with a dictionary. **After a change of the task, all lines run again.** When the result is not good after $0.30, the work stops, and the owner decides.

### The first run (2026-12-29)

It cost **$0.117**, and stopped after 3 of 4 requests: the limit of $0.15 was too small for the last one. So the 5 English lines were not asked.

- At first only 5 of 15 lines passed. Claude wrote the whole word 역에서 where only 역 was asked, and check 1 refused it. The answer now has the whole word, and Sona cuts the particle off. **With the same saved answers, all 14 lines that can fit pass, for $0.** Line 15 was left out, as it should be.
- Nothing of the list above came: no form and no particle that is right too, and no "want" in lines 7 and 11.
- The extra particle was 에게 or 한테 in 10 of 14 lines. That is right, but too easy. The task now asks for one that a beginner mixes up.
- An answer took 17 to 21 seconds, not 10.

Because the task changed, all lines ran once more.

### The second run (2026-12-29)

It cost **$0.157** for all 20 lines, so both runs together cost $0.274 of $0.30. An answer took 17 to 23 seconds.

- **15 of the 19 lines that can fit pass**, and at least 12 were needed. 14 passed at first. Line 19 came back for $0, because check 6 was too strict for an adjective.
- Left out by check 6: lines 5, 9 and 20. Left out by Claude: 15, as it should be, and 18.
- No other form and no extra particle of a line that passed is right too. No "want" in lines 7 and 11.
- The extra particle was never 에게 or 한테. It was 에, 에서, 을/를 or 가.
- The dictionary is the Korean learner dictionary of the National Institute of Korean Language. It shows both particles for 살다, 타다, 가다, 오다, 내리다 and 만나다. For 떠나다, 나가다, 나오다, 다니다 and 머무르다 it did not answer, so these rules of check 6 are not compared with it.
- Small mistakes in the texts: "beli sekarang" for 사요, "tadi berada" for 있었어요, "apa yang dikenai" for 를.

**The owner read the page and said yes on 2026-12-29.**

## The points of the plan and of the drawings, answered

| Point | Answer |
|---|---|
| "Clear" | Choice I |
| A line or its meaning is edited | FR-005, and Edge Cases |
| A line without a particle | Edge Cases. 을 is not a piece there |
| The same piece two times | Rule 3 |
| Fewer than 5 good lines | Rule 2, small rule 1, choice H |
| Lines that were left out are not asked again | FR-011 |
| The keys, and what a screen reader says | Rule 4, FR-035, FR-036 |
| The answer does not stand in the page | [The answer stays hidden](#the-answer-stays-hidden-what-is-possible) |
| The three forms show from the start | FR-016 |
| A tap on an empty square | FR-018 |
| The verb always stands last | FR-019, FR-004 and the task of Claude |
| Particles have their own row and tint, the line that marks a difference | The drawings, FR-024 |
| "Your line may be right too." | Small rule 3 |
| One sheet on Today, 2 saved words at 1440 × 900 | FR-001, and the drawings |
| No price before a round | Rule 1 |
| The extra particle fits the sound of at least one word | Check 6 |
| What the particles do | [What Claude prepares](#what-claude-prepares), check 8 |
| At most 9 pieces and the verb | Check 3 |
| 이에요/예요 | FR-004 |

## Known limits

- Another right line that Claude did not list gets "Your line may be right too", or no sentence at all when a word is missing.
- A bad exercise that passes all checks stays, until its line is edited or "Clear".
- Claude can cut a word at a wrong place, such as 포도 (grape) into 포 and 도. The sound fits there, so no check finds it.
- "Want" can stand beside a line about somebody else, when Claude does not follow the task. No check finds it.
- "Break it down" and the exercise are two answers of Claude. They can explain the same particle with other words.

## Success Criteria

- **SC-001**: From Today, a round with ready lines shows its first line after one tap, within one second.
- **SC-002**: A round with 5 new lines makes one request, and the same lines never make a second one.
- **SC-003**: Before "Check", a search through the whole page and through all that the server sent finds no line, no lesson name and no clip.
- **SC-004**: For each of the 8 checks there is a pretend answer with exactly this mistake, and the line is not used.
- **SC-005**: After a round, the tables of lessons, cards, reviews, study days, places and heard words are the same as before.
- **SC-006**: 10 pieces and "Check" fit on 390 × 680 px without scrolling. Nothing is cut at 320 px. Known limit: with three very long forms, such as 이야기하고 싶어요, 9 pieces fit. 10 pieces scroll there by 43 to 72 px, and only the last form is below the edge.
- **SC-007**: A round can be played from start to end with only the keys.
- **SC-008**: The version before opens the data after migration `020`, with prepared lines in it.
- **SC-009**: "Listen and build", Reading and Review look and work as before.

## Who tests what

**By the session, with invented lines, a pretend Claude and a pretend voice**

1. Tests first, and they fail: the checks, the forms, the cases after "Check", the saving, the rounds, the hidden answer, the keys, the voice and the breakdown.
2. All tests with Node 26, the type check, the builds, and the container test with the way back.
3. The pages in Edge at 320, 390, 768, 1200 and 1440 px, light and dark, next to the drawings.
4. By hand: add a text, read and hear it, open its meanings, a round from Today, review a card.
5. A copy of a backup: the migration, and no old row changes. Only numbers are read out, and the copy is deleted.
6. The Android emulator: a round, the voice after "Check", and a lock in the middle.

**Only the owner**

1. Before any screen: read the paid test. Are the texts clear, and is no other form right too?
2. After the deploy, on the phone: one round with new lines, about $0.04.
3. On the Mac: a round with the keys only.

**Nobody tests**: a real iPhone, a real screen reader, and if each prepared line is right. No person who teaches Korean reads them.

## Steps with their own yes

1. **[YES]** Done on 2026-12-29. This spec, with the four rules and the choices G to K, and the plan and the tasks.
2. **[YES]** The paid test, about $0.12, at most $0.30 for all runs. It comes after the task and the checks, and before the screens.
3. **[YES]** The owner read the result, and it is good enough for the screens.
4. **[YES]** The commit. The push follows it.
5. **[YES]** The deploy.
6. **[YES]** The owner's test and the last docs commit, asked in one question. The push follows it.

Only a yes that the owner types in the chat of this phase counts.
