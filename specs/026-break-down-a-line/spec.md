# Feature Specification: Break Down a Line

**Created**: 2026-12-27 | **Status**: The owner accepted this spec and the advice for all three choices on 2026-12-27. Built, and tested with a pretend Claude. Three paid test runs, $0.76 together. Live since 2026-12-27. The owner tried lines of a song, and the task and the list changed after that: see [The paid test](#the-paid-test). After the change, the owner tried again on the same day, and the lines work.

**Input**: Phase 17. In Reading, the note "Meaning" gets a button "Break it down". It shows how the Korean line is built: each word of the meaning, what it is in Korean, and why.

## Why

The owner finds it hard to put a Korean sentence together. Indonesian has no particles such as 은/는, 이/가 and 을/를, and no verb endings. "Meaning" says what a line means, but not how it is built.

**The result**: the owner reads 저녁 먹었어요? and taps "Meaning": "Sudah makan malam?". Then "Break it down". After some seconds the note shows this, and the next time at once:

| Meaning | Korean | Why |
|---|---|---|
| (Apakah) | not there | The voice goes up at the end |
| (kamu) | left out | Clear from the situation |
| sudah | 었 | Goes into the verb, as the past form |
| makan | 먹다 | The verb stands at the end |
| malam | 저녁 | Means "evening" and also "dinner" |

**How the verb is made**: 먹다 → 먹 → 먹었 → 먹었어요. **Note**: 을 after 저녁 is often left out in speech.

In the app the reasons and the note are Indonesian or English, as the switch says.

## Decided by the owner (2026-12-27)

| | Question | Decided |
|---|---|---|
| A | Which language? | The one of the switch from [024](../024-meanings-in-indonesian/spec.md) |
| B | Where is the button? | In the note "Meaning", not on the audio bar. The key is B |
| C | One line or the whole lesson? | One line for each tap |
| D | The name | "Break it down" |
| E | A breakdown that looks wrong | "Make it again" for this one line |
| F | When does it start? | After the owner's test of 024 and after the fix [025](../025-remember-word-answers/spec.md). Both are done |

**Not in this phase**: an exercise, other particles that are right too, wrong verb forms to choose from, and the button in "Listen and build".

## The three choices

**The owner took the advice for all three on 2026-12-27.**

| | Question | Advice, and now decided | Other way |
|---|---|---|---|
| 1 | Who writes the reason for a common particle or ending? | **Claude, for this line, but tied to the checked list of Sona.** As in the drawings: "를 menandai apa yang diminum." | Sona shows one fixed sentence from the list. It is always the checked one, but it is the same each time and says nothing about this line |
| 2 | How good must the paid test be, before a screen is built? | **In the last run: no wrong reason for a particle or an ending of the list, at most 1 of 16 lines refused by the checks, and you say that the Indonesian is good** | You decide only by reading. The session gives you the list of mistakes |
| 3 | A very long line, above 30 Korean words | **No breakdown, and a short text says so.** It would cost more than about $0.07, take about half a minute, and fill many screens. The longest line today has 51 letters, so this is rare | No limit. A line that is too long for the answer then fails, and each try is paid |

## The drawings

They are in the design guide, in the part "Planned, not built: Break Down a Line", with images in light and dark. The owner accepted them on 2026-12-27. **The guide decides where things stand, how large they are, and the
words. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

**Added by the designer on 2026-12-27, after the yes of the owner.** The first one repairs a mistake. The others came from questions of this spec, with one new image, `a-break-cases.png`.

| | Rule |
|---|---|
| A long word, such as "perpustakaan" at 320 px | It is never cut and never smaller. The left column of this one row grows, and the Korean starts 14 px after the word. When it does not fit there, it goes to the next line, at the left edge. The other rows do not move |
| A line above 30 Korean words | In the place of the button: "This line is too long to break down." and "Make two lines of it in Edit lesson." No "Make it again", and B does nothing |
| A verb before a noun, such as 먹은 in 제가 먹은 빵 | It shows its steps: 먹다 → 먹 → 먹은 |
| A form of two words, such as 할 거예요 | It is one step, with the space in it |
| A particle alone, such as 만 in "Saya hanya minum air" | One tinted square. Only when it has its own word in the meaning, away from the noun |
| The price beside "Make it again" | By the length of the line, from the paid test, to the nearest cent: from "about $0.02" for one word, over "about $0.03" for 3 to 7 words, to "about $0.07" for 30. It is the price of the first line after a pause |

## Small rules that are new in this spec

The plan does not say these. Each of them can be changed with one word.

1. **Claude also gets the two lines before and the one line after**, only to read, at most 200 letters each. So it can know who is meant with "kamu". No title, no card and no date goes along.
2. **"Make it again" asks as new.** Claude does not get the old breakdown, or it would mostly write the same again.
3. **No second try by itself**, because each try is paid.
4. **Sona makes the coloured parts itself**: which square is a particle, and what is new in each step. Claude does not say it, so it cannot be wrong there.
5. **A verb before a noun gets its steps**, such as 먹다 → 먹 → 먹은. Only an adjective there gets none, as in the drawings.
6. **A line without Korean has no button.** "This line has no Korean." stands there, as today.
7. **The log of the server gets the number of the check that failed**, and never a text of the line or of the answer.

## Words

- **Word of the line**: what stands between two spaces, without the signs around it. 저녁 and 먹었어요 are the two words of 저녁 먹었어요?
- **Piece**: a part of a word: the word itself, a particle or an ending. 커피를 has two: 커피 and 를. A piece has whole syllables only.
- **Basic form**: the form in a dictionary, with 다: 먹다.
- **Steps**: how the verb or adjective goes from its basic form to the form in the line.
- **Ending that melts**: it has no syllable of its own. In 갔 the 았 is in the syllable, and in 따뜻한 the ㄴ.
- **Row**: one word, or a few words, of the meaning, with its Korean and the reason.
- **Left out**: Korean has a word for it, but nobody says it here. **Not there**: Korean has no word for it, and something else does the work.
- **The list**: the checked facts about common particles and endings, see [The list](#the-list-of-facts).

## User Scenarios & Testing

### User Story 1 - See how a line is built (Priority: P1)

The owner opens the meaning of a line, taps "Break it down", and sees the rows, the steps of the verb and the note.

**Why this priority**: this is the phase.

**Independent Test**: a lesson with invented lines and saved meanings, and a pretend Claude with good answers.

**Acceptance Scenarios**:

1. **Given** an open meaning, **When** the owner taps "Break it down", **Then** the meaning stays, "Writing..." shows, and then the rows stand there in the order of the meaning.
2. **Given** a word of the meaning that Korean has no word for, **When** the rows show, **Then** "not there" stands in its place, and "left out" for a word that Korean leaves out.
3. **Given** a word that Claude added, such as "kamu", **When** the rows show, **Then** it has brackets. A word that stands in the meaning has none.
4. **Given** a line with two verbs, **When** the rows show, **Then** both have their steps, in the order of the line.
5. **Given** a line without a verb and without an adjective, **When** the rows show, **Then** the part with the steps is not there.
6. **Given** the switch on English, **When** a line is broken down, **Then** the words and the reasons are English.
7. **Given** an open breakdown, **When** the next line starts, **Then** it closes together with the meaning, and it is closed when the owner comes back.
8. **Given** an open breakdown, **When** the line ends, **Then** the voice waits, as it does with the meaning.

---

### User Story 2 - Each line is paid once (Priority: P1)

A saved breakdown opens at once, on each device.

**Why this priority**: each request costs one to three cents and some seconds.

**Independent Test**: tap twice, from two pages, start the server again, and count the requests to the pretend Claude.

**Acceptance Scenarios**:

1. **Given** a line that was broken down, **When** it is opened again, also on the other device, **Then** it shows at once, and nothing is asked.
2. **Given** two taps at the same time, also from the phone and the Mac, **When** the answer comes, **Then** both show it, and Claude was asked once.
3. **Given** the owner goes to the next line while Claude writes, **When** the answer comes, **Then** it is saved and does not open. On this line, the next tap shows it at once.
4. **Given** a saved breakdown, **When** its line is edited, **Then** it does not show any more, and the next tap makes a new one.
5. **Given** breakdowns in both languages, **When** the owner taps "Clear", **Then** all of them are gone, with the word answers and the meanings.

---

### User Story 3 - A wrong answer does not come in (Priority: P1)

Sona checks each answer. When a check fails, nothing is saved and the note says so.

**Why this priority**: a wrong grammar explanation teaches something wrong, and it would stay saved.

**Independent Test**: a pretend Claude with one mistake at a time, one for each check below.

**Acceptance Scenarios**:

1. **Given** the answer cuts 가을 (autumn) into 가 and 을, **When** it comes, **Then** nothing is saved, and the note says "Claude could not give a good answer. Try again." with "Try again".
2. **Given** a line with 갔어요 and 따뜻한, **When** a good answer comes, **Then** it passes, with 았 alone in a row and 따뜻한 as one piece.
3. **Given** an answer in the wrong language, **When** it comes, **Then** nothing is saved.
4. **Given** slang, a saying or only a sound, **When** Claude says that it is not good for a breakdown, **Then** this is saved, and the note says "There is nothing to break down here."
5. **Given** a line of a song that is only a part of a sentence, also without a verb or half in English, **When** the learner taps the button, **Then** it gets a breakdown.
6. **Given** a good answer with a name for 으론, which is not in the list, **When** it comes, **Then** Sona leaves the name out and keeps the answer.

---

### User Story 4 - Make it again (Priority: P2)

The owner does not trust a breakdown, and lets Claude make this one again.

**Why this priority**: it is needed only now and then. Without it, only "Clear" helps, and that deletes everything.

**Independent Test**: a saved breakdown and a pretend Claude that gives another one, a wrong one, or none.

**Acceptance Scenarios**:

1. **Given** a breakdown, **When** the owner taps "Make it again", **Then** the old one stays readable until the new one is there.
2. **Given** the new one, **When** it passes the checks, **Then** it replaces the old one, also in the data, and "Made again" shows for 4 seconds.
3. **Given** no answer, or a wrong one, **When** it comes back, **Then** the old one stays, with the reason and "This one stays."
4. **Given** "There is nothing to break down here.", **When** the owner taps "Make it again", **Then** Claude is asked again for this line.

---

### User Story 5 - The key B (Priority: P2)

On the Mac, B opens the meaning and the breakdown in one step.

**Why this priority**: the button does the same.

**Independent Test**: press B in each state of the guide, also with a Korean keyboard, and with no saved meaning.

**Acceptance Scenarios**:

1. **Given** no note, **When** the owner presses B, **Then** the meaning opens, and the breakdown under it.
2. **Given** a lesson without saved meanings, **When** the owner presses B, **Then** first the meanings are made. The meaning shows, and then the breakdown is made.
3. **Given** the first wait fails, **When** the reason shows, **Then** no breakdown is asked. "Try again" does both.
4. **Given** an open breakdown, **When** the owner presses B, **Then** only the breakdown closes. E, Esc and the X close all of it.
5. **Given** the focus in a text field, or an open question, **When** B is typed, **Then** nothing opens.

---

### Edge Cases

| Case | What happens |
|---|---|
| Lines with two sentences | One breakdown for the whole line. The rows follow the meaning, the steps follow the line |
| Three verbs or more | Each one has its steps. There is no largest number |
| A line with only one word | Claude decides. 네 has nothing to break down, 갔어요 has |
| Two verb words together, such as 할 거예요, 가고 싶어요, 오지 않아요 | One row of steps. The last step has both words: 하다 → 하 → 할 → 할 거예요 |
| A particle behind a verb form: 먹기가 힘들어요, 가서는 | The steps end before the particle: 먹다 → 먹 → 먹기 |
| 이다 on a noun: 학생이에요, 케이크예요 | The word has two pieces, 학생 and 이에요. The steps are 이다 → 이 → 이에요, and they end with the last piece, not with the whole word |
| Short forms: 전, 뭘, 난, 그걸 | One piece. The reason says what it comes from |
| A sign inside a word, such as 1,000원 | Signs do not count when Sona compares |
| A number or Latin letters before a particle: 3은, TV를 | Sona cannot see the last sound, so check 2 lets it pass |
| A line above 30 Korean words | See choice 3. Sona sees it itself, so nothing is asked and nothing is paid |
| The meaning is missing when the button is tapped, for example after "Clear" on the other device | The server first makes the meanings, as the button "Meaning" does. The answer brings the meaning that it was made from, and the note shows this one |
| The line is edited or deleted while Claude writes | The answer is thrown away. The note says "This line was changed." with "Reload" |
| The edit is taken back later | The old breakdown counts again, when the meaning is the same too |
| "Clear" while Claude writes | The page that waits shows the answer. It is not saved, because its meaning is gone |
| "Make it again" and a normal tap at the same time | The normal tap shows the saved one at once |
| "Make it again" on two devices at the same time | One request. Both get the new one |
| The switch changes while a lesson is open | The lesson keeps its language until it is opened again, as in 024. The other language makes its own breakdown at the first tap, and the first one stays |
| The same line in both languages at the same time | Two requests, one for each language |
| The server starts again while Claude writes, for example at a deploy | This one request is lost, and it was paid. Nothing half is saved. The note says the reason, and "Try again" asks once more |
| The limit of 100 in an hour or 300 in a day | The meaning stays, with the text of the limit and the time. When the meanings were made just before, they stay too |
| No key, no credit, no connection | The reason of today. Saved breakdowns still open |
| Two equal lines in a lesson | Each has its own breakdown, and each is paid. **Changed by [028](../028-songs/spec.md):** with the same meaning they share one, and it is paid once |
| An open page from before the deploy | It has no button, and works as before |
| An open new page after `npm run deploy -- --back` | The tap gives an error. Nothing is asked and nothing is saved. A reload brings the old page |

## Requirements

### The button and the note

- **FR-001**: The note "Meaning" in Reading MUST have the button "Break it down" when it shows a meaning. "Listen and build" uses the same note and MUST NOT show the button.
- **FR-002**: Only a tap, the key B or "Try again" may ask Claude for a breakdown. To open a lesson, a line or a meaning MUST NOT ask.
- **FR-003**: The rows MUST stand in the order of the meaning. The steps MUST stand in the order of the line.
- **FR-004**: A row MUST have brackets only when its word is not in the saved meaning. "left out" and "not there" are two different saved values and fixed English texts.
- **FR-005**: The particles and endings MUST get their tint from the saved kind of the piece. In the steps, the new part MUST be found by Sona: all syllables after the ones that are the same as in the step before.
- **FR-006**: The breakdown MUST close with the meaning: at the next line, with E, Esc, the X, and when a word is opened. It MUST NOT open by itself when the owner comes back.
- **FR-007**: The voice MUST wait at the end of the line while the note is open, also while Claude writes the breakdown.
- **FR-008**: An answer that comes late MUST be saved, and MUST NOT open the breakdown of a line that the owner has left or closed.
- **FR-009**: The key B MUST do what the table "The key B" of the guide says, also on a Korean keyboard (ㅠ).
- **FR-010**: The end MUST say "Claude wrote this. It can be wrong." and have "Make it again" with the price for the length of this line. This is also so for "There is nothing to break down here."
- **FR-011**: While the note waits or shows a reason for a failure, the meaning MUST stay readable.
- **FR-012**: Each Korean part MUST have `lang="ko"`, also inside a reason. Meanings, reasons and the note have the language of the page. A screen reader MUST hear only "The breakdown is there." at the end of a wait, and not
  the whole table. Today everything that comes into this note is read aloud, so the breakdown must stand outside of that part.

- **FR-028**: For a line above 30 Korean words, Sona MUST say that it is too long, and MUST NOT ask Claude. The server MUST refuse it too, not only the page.

### Making and saving

- **FR-013**: One tap MUST make one line. Sona MUST NOT make the breakdown of another line.
- **FR-014**: The breakdown MUST start from the saved meaning of the line, in the language of the page. Without a saved meaning, the meanings are made first by the rules of [019](../019-english-for-each-line/spec.md). If that fails, no
  breakdown is asked.
- **FR-015**: For the same line in the same language, only one request may run at a time. Every other tap MUST wait for it.
- **FR-016**: A breakdown MUST keep the Korean and the meaning that it was made from. It counts only when both are the same as now.
- **FR-017**: Just before saving, Sona MUST look again if the line, its Korean and its meaning are still the same.
- **FR-018**: "Not good for a breakdown" MUST be saved too, so that it is paid once.
- **FR-019**: "Make it again" MUST replace the old breakdown only when the new one passed all checks.
- **FR-020**: "Clear" MUST delete all breakdowns in both languages, and its question MUST say so, with the text of the guide.
- **FR-021**: A breakdown MUST go away with its line and with its lesson.
- **FR-029**: A breakdown has no age, as the word answers since [025](../025-remember-word-answers/spec.md). It stays until "Clear", "Make it again", or a change of its line. A newer AI model MUST NOT start a request by itself either.
- **FR-022**: Each request MUST count for the limit of 100 in an hour and 300 in a day.
- **FR-023**: No card, no review date and no study day may change.
- **FR-024**: The task texts for words, lines, cards and lessons MUST stay letter for letter as they are.

### The answer

- **FR-025**: Claude MUST be asked for the parts in [What Claude gives](#what-claude-gives), with the list of facts and the rules for the language from 024.
- **FR-026**: Sona MUST do all checks of [The checks](#the-checks-of-sona). When one fails, nothing is saved, and the note says "Claude could not give a good answer. Try again."
- **FR-027**: Sona MUST NOT repair an answer, and MUST NOT ask again by itself. One exception (the owner, 2026-12-27): the name of a fact on a form that is not in the list is left out. No screen shows this name.

## What Claude gives

One request for one line. Claude gets the Korean line, its saved meaning, the lines around it, and the task with the list. It gives:

| Part | What is in it |
|---|---|
| Good for a breakdown | Yes or no. With "no", all other parts are empty |
| Words | Each word of the line, in its order, cut into pieces. Each piece has its text and its kind: word, particle or ending. A particle or an ending of the list has the name of its fact |
| Rows | The words of the meaning; if they stand in the saved meaning; the Korean or "left out" or "not there"; the reason |
| The Korean of a row | One or more parts, each of one kind: a word of the line, the basic form of a verb, an ending alone, or a particle alone. A particle normally stands in the row of its word. It stands alone only when its own word in the meaning is away from the noun: "Saya hanya minum air" for 저는 물만 마셔요 has "hanya" with 만, and "air" with 물 |
| Steps | For each verb or adjective: which of the two it is, and its steps. Each step after the second has the ending that it adds, such as 았 for 가 → 갔 |
| Note | One short sentence, or nothing |
| Good for an exercise | Yes or no. For Phase 18, see [What is saved](#what-is-saved-and-where) |

So the answers to the points from the drawings are:

| Point | Answer |
|---|---|
| An ending that melts into a syllable | It is no piece. 갔어요 is 갔 + 어요, and 따뜻한 is one piece. The step says which ending it is, and a row may show this ending alone |
| In the meaning, yes or no | Claude says it, and Sona checks it in both directions (check 7) |
| "Left out" and "not there" | Two values. A row has one of them, or Korean, and never both |
| A particle alone in a row, found after the drawings | Allowed, as one tinted square, like an ending alone. The designer said yes. Its reason names its word, such as "Menempel pada 물: 물만.", and the row of 물 shows only 물. Claude is asked for this. The paid test shows if it does it |
| A row with more than one Korean word | The Korean of a row is a list: 학교 앞 has two words, each with its pieces |
| An answer that comes late | It is saved and stays closed (FR-008) |

## The checks of Sona

**One failed check, and nothing is saved.** All checks compare letters and numbers only: signs do not count, and for the meaning also not large and small letters.

| | Check | Finds |
|---|---|---|
| 1 | The words are all words of the saved line, in their order. The pieces of each word, put together, give exactly this word. The first piece is a word, not a particle or an ending | A lost, changed or added letter. Also a short form that was cut: 저 + 는 is not 전 |
| 2 | The particle fits the sound before it. After a final consonant: 은, 이, 을, 과, 이랑, 으로, 이에요. After a vowel: 는, 가, 를, 와, 랑, 예요. 로 after a vowel or ㄹ. Without a Korean letter before it, this check passes | 가 + 을 for 가을 |
| 3 | The Korean of a row is there: a word stands in the line, whole or as its first pieces, such as 케이크 of 케이크예요. A basic form is the first step of a verb. An ending alone is a piece of the kind ending, or the ending of a step. A particle alone is a piece of the kind particle | A Korean word that is not in this line |
| 4 | The steps of a verb: the first ends with 다. The second is the first without 다. No later step has fewer syllables than the one before. The last one is a word of the line, or two or three words that stand together there. Particles at the end may be left out: 먹기 for 먹기가 in 먹기가 힘들어요. For 이다 it is the end of a word: 이에요 in 학생이에요 | Steps to another form than the one in the line |
| 5 | The ending fits its step, see below | A wrong name for an ending that melts |
| 6 | Each word of the line stands in a row or in the steps. A particle behind a noun stands in a row too, beside its word or alone. Both is allowed too, once each: it is double, not wrong, and a refused answer is paid and shows nothing. Claude is still asked for one place (the owner, 2026-12-27) | A Korean word or a particle that nobody explains, or a particle that is there twice |
| 7 | The words of the meaning: the ones with "yes", put together in their order, give exactly the saved meaning. A word with "no" must not be one of them | A lost or changed word, another order, wrong brackets |
| 8 | Each row has a reason, and either Korean or one of "left out" and "not there" | An empty or double row |
| 9 | The name of a fact fits the piece: the fact "을/를" only for 을 or 를. The first half of a form of two words can have it too: the fact "고 싶다" for 고 when 싶 comes right after it (found in the paid test). So can the last part of a form that is one word: 예요 of 거예요 | A reason that belongs to another particle. No name is allowed too: then no fact fits. A form that the list does not have at all, such as 으론, only loses its name (the owner, 2026-12-27): a list is never complete, and a refused answer is paid. A form of the list with a name of other forms is still refused |
| 10 | The language, with the check of 024: each reason, the note, and all of them together as one text. In both languages, also in English. A meaning has at least one Latin letter or a number | The wrong language |

**Check 5, exactly.** The step ends with the ending: 먹 → 먹**었**. Or the ending melts. Then everything after its first syllable is the same, and the syllable where it melts has the same final consonant: 갔 and 았 both have ㅆ,
합니다 fits ㅂ니다, and 할 fits ㄹ. For endings with 아 or 어 there is one thing more: a melted syllable with ㅏ or ㅘ fits only 아 and 았 (갔, 봤), and one with ㅓ, ㅕ or ㅝ fits only 어 and 었 (컸, 마셨, 줬). 여 and 였 of 하다 may have ㅕ
or ㅐ. Other vowels say nothing, so they pass.

**What the checks do not find**: a wrong reason. All words, cuts and steps can be right, and the sentence about 는 can still be wrong. This is the biggest risk.

**These checks are strict, and this has a price.** A good answer can fail too, for example in check 6 or 7, and it was paid. The paid test counts this. The script saves the raw answers, so a changed check can be tried on them for $0.

## The biggest risk: a wrong explanation

The owner can judge the Indonesian, but not always the Korean grammar. Five things make the risk smaller. None of them makes it zero.

1. **The list of facts** is in the task. For a particle or ending of the list, Claude uses the fact that fits this line, and only puts it into words for this line. **When no fact fits, Claude names none and writes a free reason.** A forced fact would be
   exactly the wrong explanation that the list should stop. The same is so for everything that is not on the list.
2. **Claude names the fact**, and check 9 looks if it fits. The name is saved.
3. **The paid test**: next to each particle and ending stands what the dictionary says. The session lists every difference, also the small ones.
4. **"Make it again"**, and the text "Claude wrote this. It can be wrong."
5. **When a fact turns out to be wrong later**, Sona can find all breakdowns with this fact, because the name is saved.

### The list of facts

Each row was looked up on 2026-12-27, with at least one of its forms, in the Korean-Indonesian dictionary of the National Institute of Korean Language (`https://krdict.korean.go.kr`). The sentences are Sona's own, short and simple. The texts of the dictionary are
not copied: they have a Creative Commons licence with rules (name the source, share alike), and this repo is public.

| Particle | Fact |
|---|---|
| 은/는 | Marks what the sentence is about, or sets it against something else |
| 이/가 | Marks who or what does it or is like that. Also before 되다 and 아니다: what it becomes, or is not |
| 을/를 | Marks what the action is done to |
| 에: place | Where something is |
| 에: time | When |
| 에: goal | Where the way goes to |
| 에: per | For each: 하루에 세 번, three times a day |
| 에서 | The place where somebody does something. Also: from there |
| 에게/한테, 께, 에게서/한테서 | The person or animal that gets something. Also the one that it comes from: 친구한테 들었어요. 에게서/한테서 only this. 께 shows respect |
| (으)로 | The direction, or the thing or way that is used |
| (으)로: as | "As": the job or the role that somebody has. Added after the first run |
| 와/과, 하고, (이)랑 | "With" a person, or "and" between two nouns |
| 도 | "Also". Also "even", and with 안, 못 or 없다 "not even": 한 번도 안 갔어요 |
| 만 | "Only" |
| 의 | Belongs to |
| 까지 | Up to there or then |
| 부터 | From then on, the start |
| 보다 | "Than", when two things are compared |

| Ending | Fact |
|---|---|
| 아요/어요 | Polite. The same form says, asks, asks for something or proposes |
| ㅂ니다/습니다 | Very polite and formal |
| 았/었 | The past, or something that is finished |
| 겠 | A guess, or what the speaker wants to do |
| (으)시 | Shows respect for the person who does it |
| (으)세요 | Polite and with respect: says, asks or asks for something |
| 고 | "And", and after a verb also "and then" |
| 아서/어서, (이)라서 | "And then", or the reason. (이)라서 after a noun is only the reason |
| (으)면, 다면/ㄴ다면/는다면, (이)라면 | "If", "when" |
| 지만 | "But" |
| 는데 | First says the situation, before the main thing comes |
| (으)니까 | The reason |
| 는, (으)ㄴ before a noun | Describes the noun, as "yang". With a verb: 는 for now, (으)ㄴ for the past. With an adjective: (으)ㄴ, for how it is |
| (으)ㄹ까(요), (으)ㄹ래(요) | Asks for a guess or proposes; asks or says what somebody wants. Without 요 it is casual |
| 네(요), 구나/는구나 | The speaker just noticed it |
| 지요 | The speaker thinks that the other person knows it too |

**The next six** come from the Standard Korean Language Dictionary of the same institute (`https://stdict.korean.go.kr`), also on 2026-12-27. The Korean-Indonesian one did not answer any more after about 60 quick questions.

| Form | Fact |
|---|---|
| 께서 (particle) | Marks who does it, with respect for this person |
| 아/어/여 at the end, 야/이야 after a noun | Casual, not polite. The same form says, asks, tells somebody to do it or proposes. After a noun: "is" or "are". Added after the first run |
| 이에요/예요 | Polite, after a noun: "is" or "are". Also in 아니에요. Says or asks |
| (으)ㄹ 거예요 | What will be, as the speaker sees it: a plan, a guess, or what they are sure of. **The word "plan" is not in the dictionary**: it says an outlook, a guess or a firm view |
| 고 싶다 | What somebody wants to do |
| 지 않다 | "Not": somebody does not do it, or it is not like that |

**The casual and short forms** in these rows were added on 2026-12-27, after the owner tried lines of a song. 지, 니 and 다 have more than one sense in the dictionary, so they stay out: a form of the list can have only the names of the list.

A longer or changed list changes the task, so all lines of the paid test must run again.

## What is saved, and where

One new table with one row for each line and language. One migration, `017_content_library_v6.sql`, adds it and changes no old row. The name needs `content_library` in it, or Sona skips it without an error.

| Saved | For what |
|---|---|
| The line and the language | One breakdown for each. It goes away with the line |
| The Korean and the meaning that it was made from | It counts only when both are the same as now |
| Good for a breakdown | So that "nothing to break down" is paid once |
| The words with their pieces, kinds and facts | The squares. **Phase 18**: the parts to put together |
| The rows | The table |
| The steps, with verb or adjective, and the ending of each step | The steps. **Phase 18**: how the verb form is built |
| The note | |
| Good for an exercise | **Phase 18 only.** No screen shows it. "Yes" only for a whole sentence with a verb or an adjective, where the meaning is enough to know which Korean is asked. Not for slang, sayings and half sentences |
| A number for the form of the data | A later version can know an old form and still show it |
| The model and the date | To see which breakdowns an older model made. They stay, and are not made again by themselves |

**Not saved in this phase**: other particles that are right too, and wrong verb forms. Phase 18 needs one more small request for each line that it uses.

| What happens | The breakdown |
|---|---|
| The line is edited | It does not count any more. The next tap makes a new one and replaces the row |
| The line or the lesson is deleted | It goes away, because the database itself does it |
| The line moves, or the title or level changes | No change |
| "Clear" | All are deleted, in both languages. After that each line costs again |
| The switch changes | Nothing is deleted. The other language makes its own |
| A card of this line is edited, rated or deleted | No change |
| The backup | It counts the rows of all tables by itself |

### The version before, after `npm run deploy -- --back`

- It opens the data and does not know the new table. All else is there. No migration goes back.
- When it deletes a line, the breakdown goes too, because the database does it.
- Its "Clear" does not delete the breakdowns. It deletes the meanings, so an old breakdown counts again only when the new meaning is letter for letter the same.
- With the new version again, the breakdowns are back.

## The points of the plan, answered

| Point | Answer |
|---|---|
| No verb, or two verbs: how many steps? | One row of steps for each verb and adjective. None: this part is not there |
| A long line: scrolling and the voice | The guide has the scrolling. The voice waits as with the meaning (FR-007) |
| The meaning is missing when B is pressed | First the meanings of the lesson, then the breakdown. If the first fails, the second is not asked (FR-014). The meanings that were made stay |
| A line with one word | Claude decides |
| Two sentences | One breakdown |
| The five points from the drawings | See [What Claude gives](#what-claude-gives) |
| "About $0.01" is only for about 4 words | See [Cost](#cost). The paid test has a line of 13 words. The price beside "Make it again" comes from it |
| `lang` for each part | FR-012 |

**Found in the code, and not in the plan**

| Found | Answer |
|---|---|
| The plan says that the steps end with a word of the line. This is not so for 할 거예요 (two words), 학생이에요 (a part of a word) and 먹기가 (with a particle behind it) | Check 4 allows all three |
| The list with the facts makes each question longer. So a line costs more than in the plan | See [Cost](#cost). One run of the paid test was $0.229, not $0.16. The largest amount stays $0.50 |
| The meaning can be made again after "Clear", with other words | The breakdown keeps its meaning too (FR-016) |
| "Listen and build" shows the same note | The button must be left out there (FR-001) |
| A screen reader reads everything that comes into the note | FR-012 |

## Data Ownership & Learning Load Impact

- **Learner data**: one new table on the owner's server. No old row changes.
- **Outside services**: only Claude, as today, and only after a tap. It gets one line, its meaning and up to three lines around it. The dictionary is only for the session that builds this. Sona itself never calls it.
- **Source**: each breakdown belongs to its line, and keeps the Korean and the meaning that it was made from.
- **Correction**: "Make it again" for one line, "Clear" for all. The text cannot be edited by hand in this phase.
- **Review load**: none.
- **Reading and listening**: the voice waits while the owner reads, and Play goes on. The line stays on the screen.
- **Without outside services**: saved breakdowns open without a key. Lessons, voice and review work as before.
- **New packages, services or background programs**: none.

## Cost

Claude Sonnet 5.6, $2 for one million tokens in and $10 out, read on 2026-12-26. **The numbers are from the two runs of the paid test**, when nothing else is said.

**The task text is kept for 5 minutes** (prompt caching, added while building). It is the same for each line of one language. The first line costs about $0.003 more for it, and each line within 5 minutes after it about $0.013 less. Only this request does it. The requests for words,
lines, cards and lessons did not change.

| | Cost | Time |
|---|---|---|
| A line of 3 or 4 words | about $0.03 for the first one, about $0.01 to $0.015 for another one within 5 minutes | 5 to 9 seconds |
| A line of 5 or 6 words | about $0.03 for the first one, about $0.015 to $0.02 for another one within 5 minutes | 8 to 10 seconds |
| A line of 13 words | **$0.044 measured** for the first one, about $0.03 for another one within 5 minutes | 15 seconds |
| A line of 30 words | about $0.07. An estimate, no paid test has it | about 30 seconds |
| 5 short lines of a lesson, one after the other | about $0.08 | |
| The most that one request can cost | about $0.05 up to 6 Korean words, about $0.095 for a line of 24 words or more | at most 60 seconds |
| A saved breakdown | $0 | at once |
| All tests while it is built | $0, with a pretend Claude | |

The longest answer that Sona allows goes by the number of words in the line. With one size for all lines, the second paid run would stop before its last lines, because the script always looks at the most that a request can cost.

An answer that fails a check costs the same as a good one.

**The first estimate was too low.** The task and the list are 6,996 tokens for Indonesian and 6,327 for English, not about 3,300, because Korean text counts for more.

**This is 3 to 7 times more than in the plan.** The owner accepted the plan with "about $0.01" for a line, and accepted the higher price on 2026-12-27, after the first run. "Break it down" itself shows no price, only "Make it again" does.

## The paid test

It needs its own yes. **The first two runs together cost at most $0.50.** Both were on 2026-12-27, each with all 16 lines: $0.229 and $0.227. The third one had its own yes on the same day, at most $0.45: 22 lines, $0.308. So all three cost $0.764. **Nothing more can be paid without a new yes.**

**After the live version**, the owner tried lines of a song: two were refused by check 9, and one half-English line had "nothing to break down". So the task and the list changed, line 11 is good now, and lines 17 to 22 are new. In the third run, no line was refused, and no reason for a particle or an ending was wrong. For the forms that are not in the list, Claude gave no name by itself.

**After a change of the task or the list, all lines run again.** With other words in the task, a line that was good can become bad, and nobody would see it. Two full runs are about $0.46. The rest is too little for a third one.
When the first run costs more than about $0.24, a second full run does not fit. Then the session says so, and the owner decides, before anything more is paid.

The script is like `scripts/try-indonesian.ts`. Without `--paid` it is free. It uses the real task and the real checks, and it looks before each request if the most that this request can cost still fits. **All lines and meanings are
invented**, and the meanings stand in the script, so they cost nothing. Nothing is saved in Sona.

| | Line | What is hard in it |
|---|---|---|
| 1 | 어제 저는 작은 시장 앞에서 친구하고 따뜻한 국수를 먹고 버스로 집에 천천히 왔어요. | **13 words**, two verbs, two adjectives, two words in one row, 에서 and 에. It comes first |
| 2 | 저는 빵을 좋아하는데 동생은 밥을 좋아해요. | 은 and 는 that set two people against each other, 는데 |
| 3 | 지민이가 왔어요. 지민이는 키가 커요. | 이/가 and 은/는 for the same person, two sentences, 왔 and 커 |
| 4 | 벌써 점심 먹었어요? | A question, the past, 을 is left out |
| 5 | 저는 의사로 일해요. | 로 for "as". **No fact of the list fits**, and Claude must not force one |
| 6 | 할아버지, 이것도 드세요. | A polite verb, 도 |
| 7 | 오늘은 안 추워요. 그런데 못 나가요. | 안 and 못, 춥다 changes its form |
| 8 | 난 그걸 몰랐어. | Short forms, casual |
| 9 | 가을에 제주도로 갈 거예요. | 가을 is one word, 에 for a time, the future in two words, 로 |
| 10 | 이거 제가 만든 케이크예요. | A verb before a noun, 이다 |
| 11 | 그러니까 내가 어제... | A half sentence: it is broken down too |
| 12 | 헐, 대박! | Slang: nothing to break down |
| 13 | 저는 물만 마셔요. | "Saya hanya minum air": **만 stands alone in its row** |
| 14 | 물이 없어서 커피를 못 마셨어요. *in English* | A reason, 마셨 |
| 15 | 비가 오면 집에 있고 싶어요. *in English* | "If", two words for one verb |
| 16 | 갔어요. *in English* | One word that can be broken down |
| 17 | 오늘은 그냥 집에 있을래. | A casual ending |
| 18 | 그 길론 이제 안 갈 거야. | 론 for 로는, which is not in the list |
| 19 | 강가에 우리 둘만 | No verb |
| 20 | 촛불처럼 흔들리던 저녁 | No whole sentence; 처럼 and 던 are not in the list |
| 21 | Hello my rainbow, 어디 있니? | Half in English; 니 is not in the list |
| 22 | 울지 마, 내가 갈게. | 지 마 and ㄹ게 are not in the list |

**The result is one file**, outside of the repo. For each line it has the breakdown as the note would show it, the cost, the time, and which check failed. Next to each particle and ending stands what the dictionary says, and next to each
basic form if it is a verb or an adjective there. The session writes this part by hand and slowly: after about 60 quick questions the dictionary stopped answering.

**Who decides what**:

- The session compares the grammar with the dictionary, and lists every difference and every reason that is not in it. The file marks each reason without a fact, and each of them is looked up.
- The owner reads the file: is it clear, does the Indonesian sound natural, does it help?
- **No screen is built before the owner says that it is good.** If it is not good, the task or the list gets better, and the second run comes, with all lines. If it is still not good after it, the work stops, and the owner decides.

## Success Criteria

- **SC-001**: From an open meaning, the breakdown needs one tap. With the key B, it needs one key from the closed note.
- **SC-002**: A saved breakdown shows at once, without a request and without grey lines.
- **SC-003**: For each of the 10 checks there is a pretend answer with exactly this mistake, and nothing of it is saved. The good answers for 갔어요, 따뜻한, 할 거예요, 학생이에요, 먹기가 힘들어요, 전, 1,000원 and 만 alone in a row pass.
- **SC-004**: Two taps at the same time, from two pages, make one request.
- **SC-005**: As the first line after a pause, a line of 4 words costs at most $0.035, and a line of 13 words at most $0.05. (It was $0.02 and $0.04. The first run did not reach that, and the owner accepted the higher price on 2026-12-27.)
- **SC-006**: The last run of the paid test is as good as choice 2 says.
- **SC-007**: After making, making again, editing, deleting and "Clear", all cards, dates and ratings are letter for letter the same.
- **SC-008**: The version before opens the data after all of this, and shows all it showed before.
- **SC-009**: Nothing is cut, and nothing runs into the squares, at 320, 390, 768, 1200 and 1440 px, with the longest words of the drawings and the longest answer of the paid test.
- **SC-010**: The task texts for words, lines, cards and lessons did not change.

## Who tests what

**By the session, with invented texts and a pretend Claude**

1. Tests first, and they fail: the checks, the saving, two taps, late answers, "Make it again", an edited and a deleted line, "Clear", both languages, the limit, a missing meaning, the restart, the key B, the voice, the focus, and "Listen
   and build" without the button.
2. All tests with Node 26, the type check, the builds, and the container test, because the server and the data change.
3. The page in the browser at the five widths, light and dark, next to the drawings.
4. By hand from start to end: add a text, read a line, open the meaning and the breakdown, save a word, review it.
5. A copy of a backup: the migration adds one empty table and changes no old row, and the version before opens it. Only numbers are read out, also how many lines have more than 30 words. The copy is deleted.
6. The grammar of the paid test, next to the dictionary.
7. The Android emulator, not at the same time as all tests: a short line, a long line, scrolling, "Make it again".
8. What a screen reader gets: the language of each part and the table. This is not the same as hearing it.

**Only the owner**

1. Before any screen: read the paid test. Is it clear, natural and useful?
2. After the deploy, on the phone: break down 3 lines, one of them long. This is paid, about $0.07.
3. On the Mac: the same lines open at once. Try the key B.
4. "Make it again" on one short line, about $0.03.
5. After some days: does it help to build a sentence? This decides about Phase 18.

**Nobody tests**: a real iPhone, a real screen reader, and if each explanation is right. No person who teaches Korean reads it.

## Steps with their own yes

1. **[YES]** This spec, with the three choices. *Yes on 2026-12-27*
2. `plan.md` and `tasks.md`. They change no code. The drawings have their yes already.
3. **[YES]** The code. It starts with the task for Claude, the list and the checks. Just before, `git status` must show no work of another session.
4. **[YES]** The paid test, at most $0.50 for all runs together. It comes before the screens.
5. **[YES]** The commit. The rules of the design move into `DESIGN.md` in the same change.
6. **[YES]** The deploy. The exact change is shown first.

Only a yes that the owner types counts for the code, a payment, the commit and the deploy.

## Assumptions

- The owner is the only user, with one Mac and one Android phone with Chrome.
- The saved meaning of a line is good enough to start from. A wrong meaning gives a wrong breakdown.
- A particle or an ending without a fact that fits is rare enough for a free reason. The paid test shows how often it happens.
- The dictionary is right. The owner can judge the Indonesian.

## Checked before this spec

- The code of the note, the key E, the lines and their saving, "Clear", the limit, the migrations, the check of the language, and "Listen and build", on the commit `0123ea3`. `git status` showed no work of another session, and 025 is
  committed as `ad1050d` and live since 2026-12-27, 14:17.
- The drawings and the words of the guide, version of 2026-12-27.
- The rows of the list, in the dictionary. Six of them in another one of the same institute.
- The rules of checks 2, 4 and 5, with a small script outside of the repo: 34 right forms pass, also changed ones such as 추워요, 몰랐어 and 도와요, and 6 wrong ones are refused. For the last step also 8 right cases, such as 먹기가 and 가서는, and 4 wrong ones. The session chose these forms itself, so
  the paid test can still find others.
- **Not checked yet**: every price and time (paid test), the quality of the explanations, how often a good answer fails a check, and how many lines of the owner have more than 30 words.
