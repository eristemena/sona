# Feature Specification: Meanings in Indonesian

**Created**: 2026-12-27 | **Status**: The owner accepted this spec, the drawings, and the start of the code on 2026-12-27. The task texts for Claude and the check of the language are ready. Three paid tests ran on the same day, for about $0.232 together. The owner said that the Indonesian is good, and the screens are built. Live since 2026-12-27. The owner tested it on the same day.

**Input**: Phase 16. A switch in Settings, English or Bahasa Indonesia, for the meanings on cards, the answers for tapped words and the translation of lines.

## Why

The owner's native language is Indonesian. Today each meaning goes from Korean to English, and then in the head to Indonesian. One step less makes a card
faster to read. Indonesian can also show the difference between casual and polite speech, which English often loses.

**The result**: the owner chooses "Bahasa Indonesia" in Settings. Sona says how many cards need Indonesian and what it costs. After one tap and about a minute, the
cards are ready. A tapped word and a line are Indonesian too. Back in English, all old meanings are still there.

## Decided by the owner (2026-12-27)

| | Question | Decided |
|---|---|---|
| A | One switch or two? | One. If the app itself becomes Indonesian later, the same switch does it |
| B | When are the texts made? | All cards at once, after a tap that shows the number and the price. Lines: a lesson at the first tap, as today. Words: one by one, when tapped |
| C | A card without the chosen language | It shows the other language with a small sign, and can be rated as normal |
| D | The button "English" | "Meaning". The key E stays |
| E | How the Indonesian sounds | Everyday and polite. "kamu" with friends, "Anda" only where the Korean is formal |
| F | The app itself in Indonesian | Not in this phase. Menus, buttons and messages stay in English |

**Fixed with it**: review dates never change. No old text is replaced. A text that the owner typed is never written over. Claude works from the Korean. For a card it also
sees the meaning in the other language, only to choose the same sense.

## Decided with this spec (2026-12-27)

| | Question | Decided |
|---|---|---|
| 1 | A card still shows English with the sign, and the owner taps "Edit card". Which text is that? | **The English one**, the text on the screen. The form says so. To write Indonesian there, first let Sona make the cards, then edit |
| 2 | The explanation on a card. Some can have own notes of the owner in English | **Claude writes a new one from the Korean.** Own notes stay, but only on the English side |
| 3 | When is the paid test? | **Early**: right after the task texts for Claude, before the screens are built |

## The drawings

They are in the design guide, in the part "Planned, not built: Meanings in Indonesian", with 25 images in light and dark. The owner accepted them on 2026-12-27, without a change. **The guide decides
where things stand, how large they are, and the words. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

### Rules that the designer set alone

1. The switch is the last row of the group Study. Its name is "Language of the meanings", with "For words, cards and lines".
2. The offer is a row under it, with its own texts. On a wide screen it always has the same height, so nothing moves.
3. There is no button for "later". The row waits there. No message on Today or in Review.
4. The sign is "Still in English" or "Still in Indonesian", in soft grey under the meaning. One sign for the whole card, and no button beside it.
5. Today and "Lesson from your cards" show the other language **without** a sign.
6. The edit form says "Only the Indonesian text changes." or "Only the English text changes."
7. The new texts for lines, see [Texts](#texts-that-say-english-today).
8. When a card has no text in any language, the title is "52 cards have no Indonesian yet".
9. The row goes on with "Claude writes the Indonesian" when the owner goes back to English in the meantime.

The owner did not say if the Indonesian in the pictures is good. The paid test must still show that.

### The offer, in each state

**The numbers and prices here are only examples.** The real price of one card comes from the paid test. Now it is an estimate: $0.10 to $0.13 for 52 cards.

| State | Title | Text | Button |
|---|---|---|---|
| Before the tap | 52 cards are still in English | About $0.10, once. You can do it later. | Write Indonesian |
| Claude writes | Claude writes the Indonesian | One square for each card. "30 of 52 cards. You can leave this page." | Writing... |
| Ready, until the owner leaves Settings | All 52 cards are in Indonesian | A new card gets its Indonesian when you add it. | none |
| It stopped, and Sona knows why | 22 cards are still in English | The reason in red. "The 30 cards stay." | Write the rest |
| It stopped, and Sona does not know why | 22 cards are still in English | "Sona stopped at 30 of 52 cards." in red. "The 30 cards stay. The rest is about $0.04." | Write the rest |
| It stopped before the first card | 52 cards are still in English | The reason in red. "Your cards show English until then." | Try again |
| Some answers were not good | 2 cards are still in English | "Claude could not give a good answer." in red. "The other 50 cards stay. The rest is less than $0.01." | Write the rest |
| Back in English | 6 cards are still in Indonesian | About $0.01, once. You can do it later. | Write English |

The limit of Sona is a reason too, with its time. With one card the title is "1 card is still in English". With more than 80 cards, one normal bar stands in the place of the squares.

### Four points that the drawings need, checked in the code

| | The drawings need | Possible? | How |
|---|---|---|---|
| 1 | "30 of 52 cards", while Claude writes | **Yes, in steps of 10** | Sona asks for 10 cards in one request and saves them at once. Settings asks the server for the number every few seconds, as "Lesson from your cards" does today. So it goes 10, 20, 30, and not one by one. One step needs about 10 to 15 seconds |
| 2 | "You can leave this page." | **Yes** | The server does the work, not the page. After a restart of the server, the ready cards stay, and Settings says "Sona stopped at 30 of 52 cards." The next tap makes the rest (FR-034, FR-035) |
| 3 | On a card with the sign, "Edit card" changes the English | **Yes** | The form belongs to the text on the screen (FR-015). **The price of this rule**: when Claude gives no good Indonesian for a card, again and again, the owner cannot type it either |
| 4 | The switch counts for the next thing that opens. "Add to deck" saves what the note shows | **Yes, for the next page or round** | An open lesson, round or form keeps its language until it is opened again. On one device nobody sees this, because the owner leaves the lesson to open Settings. It matters only for a second device or a second tab. "Add to deck" sends the text of the note together with its language (FR-004, FR-014) |

## Small rules that are new in this spec

The plan does not say these. Each of them can be changed with one word.

1. **A card has a language when its meaning is there in that language.** Then the whole card is in that language: meaning, pattern, explanation and sentence. A card never mixes the two.
2. **Claude writes only where nothing stands.** That is why a typed text is safe, also in English, where Sona does not know who wrote it.
3. **All cards count**, also the waiting ones and the known ones. "Undo" can bring a known card back.
4. **A card without any meaning gets one too**, from its word and its sentence. Today no card is like this. It happens when a word is added while Claude does not answer.
5. **A card gets the same parts as it has in the other language.** Without an explanation it gets none, and with only the politeness it gets only that.
6. **Sona makes one group of cards at a time**, 10 in one request, and goes on when the page is closed.
7. **No second try by itself**, because each try is paid. The next tap makes only what is missing.
8. **An open lesson, round or form keeps its language until it is opened again**, also when the switch is changed on the other device.
9. **"aku" where the Korean is casual, "saya" everywhere else.** "kita" when the listener belongs to it, "kami" when not. When the Korean does not say who acts, the Indonesian leaves it out too, if that sounds
   natural.
10. **"Clear" does not touch cards.** It deletes the word answers and the lines, in both languages.

## Words

- **The chosen language**: the position of the switch in Settings. English at first.
- **The other language**: the one that is not chosen.
- **Card texts**: meaning, pattern, explanation, and the translation of the sentence. Not the Korean and not the Latin letters (romanization): they are the same in both languages.
- **Line text**: the translation of one line. Until now "the English of a line".
- **Word answer**: what the word note shows: meaning, pattern, politeness, sentence, and the grammar when it was asked.
- **Missing card**: a card that has no meaning in the chosen language.
- **The sign**: the small mark on a card that shows the other language.
- **The offer**: the place in Settings with the number of missing cards, the price and the tap.

## User Scenarios & Testing

### User Story 1 - Read the cards in Indonesian (Priority: P1)

The owner chooses Indonesian, sees the number and the price, taps once, and reviews with Indonesian meanings.

**Why this priority**: this is the phase. Cards are what the owner reads each day.

**Independent Test**: 25 invented cards in English and a pretend Claude. Change the switch, tap, and open Review.

**Acceptance Scenarios**:

1. **Given** the switch on English, **When** the new version is live, **Then** everything looks as before, except the names in [Texts](#texts-that-say-english-today).
2. **Given** 25 cards in English, **When** the owner chooses Indonesian, **Then** Settings says that 25 cards need Indonesian, with a price, and nothing is asked yet.
3. **Given** this offer, **When** the owner does not tap, **Then** Review shows the English with the sign, and each card can be rated.
4. **Given** the tap, **When** Claude has answered, **Then** all 25 cards show Indonesian, and the offer is gone.
5. **Given** the tap, **When** the owner closes the page, **Then** Sona goes on, and Settings shows later what is ready.
6. **Given** Claude stops after 10 cards, **When** the owner looks again, **Then** 10 cards are Indonesian, 15 show English with the sign, and the offer says 15.
7. **Given** Indonesian cards, **When** the owner rates one, **Then** its next date is the same as it would be in English, and no text changes.

---

### User Story 2 - Words and lines in Indonesian (Priority: P1)

In a lesson, the owner taps a word or "Meaning", and the answer is Indonesian.

**Why this priority**: new words come from here. Without it, new cards would be English again.

**Independent Test**: a lesson with saved English for its lines and for one word, the switch on Indonesian, and a pretend Claude.

**Acceptance Scenarios**:

1. **Given** Indonesian, **When** the owner taps a word, **Then** the whole note is Indonesian: meaning, pattern, politeness and sentence.
2. **Given** the same word again, **When** it is tapped, **Then** the saved Indonesian shows at once, and nothing is asked.
3. **Given** a line with saved English only, **When** the owner taps "Meaning", **Then** Claude writes the Indonesian for the lesson, as today for English. The English stays saved.
4. **Given** the grammar is asked, **When** the answer comes, **Then** it is Indonesian, with the Korean parts in Korean.
5. **Given** "Listen and build", **When** a line is there, **Then** its saved Indonesian shows, or the button "Meaning" when there is none.
6. **Given** Claude does not answer, **When** a word or a line is tapped, **Then** the reason and "Try again" stand there, as today. The other language does not come in its place.

---

### User Story 3 - New cards and own changes (Priority: P1)

A new card gets the text of the note. A change belongs to the language on the screen.

**Why this priority**: here a text could land on the wrong side, or a typed text could be lost.

**Independent Test**: save a word in each position of the switch, change it, change the switch, and read both sides.

**Acceptance Scenarios**:

1. **Given** Indonesian, **When** a word is added to the deck, **Then** the card has the Indonesian that the note shows, and its English side is empty.
2. **Given** an open note in English, **When** the switch changes on the other device and the word is then added, **Then** the card gets the English of the note.
3. **Given** an Indonesian card, **When** the owner edits the meaning, **Then** only the Indonesian changes, and the English stays letter for letter.
4. **Given** a typed Indonesian meaning, **When** the owner lets Sona make missing cards, **Then** the typed text stays.
5. **Given** a card with the sign, **When** the owner edits it, **Then** the text on the screen changes, and the form says its language (FR-015).

---

### User Story 4 - Back to English, also after a month (Priority: P2)

The owner goes back. Old English is there at once. For newer cards Sona offers to make it.

**Why this priority**: the way back must always work. But it is needed only now and then.

**Independent Test**: 5 old cards with both languages and 3 new ones with Indonesian only. Change to English.

**Acceptance Scenarios**:

1. **Given** cards with both languages, **When** the owner chooses English, **Then** the old English shows at once, for $0.
2. **Given** 3 cards with only Indonesian, **When** the owner chooses English, **Then** they show Indonesian with the sign, and Settings offers the English for 3 cards with its price.
3. **Given** this tap, **When** Claude has answered, **Then** the 3 cards have English in the old place, and their Indonesian did not change.
4. **Given** lines and words that were opened only in Indonesian, **When** they are tapped in English, **Then** Claude is asked, as for a new one.

---

### User Story 5 - Claude answers in the wrong language (Priority: P2)

Sona sees it, saves nothing wrong, and says so.

**Why this priority**: it should be rare, but a wrong text would stay saved for a long time.

**Independent Test**: a pretend Claude that answers in English, in half English, in Korean, and with two cards changed with each other.

**Acceptance Scenarios**:

1. **Given** a word answer in English, **When** Indonesian was asked, **Then** nothing is saved, and the note says "Claude could not give a good answer. Try again."
2. **Given** 10 cards where 2 have an English sentence, **When** the answer comes, **Then** 8 are saved, and 2 are still missing.
3. **Given** an answer for card 3 that belongs to card 4, **When** it comes, **Then** it is not saved.

---

### Edge Cases

| Case | What happens |
|---|---|
| The switch changes while Claude writes a word, a line or cards | The answer goes to the language that was asked. It is saved, because it is paid |
| The same line is asked in both languages at the same time | Two requests. One never waits for the other, or it would get the wrong language |
| Two taps on the offer, or from the phone and the Mac | The cards are made once. The second tap shows the same state, and nothing is paid twice |
| The owner goes back to English while the Indonesian cards are being made | They are made to the end, and the row says so. The offer for English comes after it |
| The server restarts in the middle, for example at a deploy | The ready cards stay. The group that was on its way is lost and was paid, normally about $0.02. Settings says "Sona stopped at 30 of 52 cards.", and the next tap makes the rest |
| Claude answered for all cards, but some answers were not good | The good ones are saved. The offer says "2 cards are still in English" |
| The limit of 100 in an hour is reached in the middle | The ready cards stay. The reason of today stands there, with the time. The next tap makes the rest |
| No key, no credit, no connection | The reason of today. The cards show the other language |
| A card is deleted, or its line is edited, while Claude writes | The answer is thrown away. As today, an edit of a line deletes its cards |
| The owner types a meaning while Claude writes the same card | The typed text stays |
| The owner deletes the whole meaning in one language and saves | The card has that language no more. It shows the other one with the sign, and it is missing again |
| A meaning in no language | "No meaning yet." and "Edit card", as today. A new text goes to the chosen language |
| A word is added while Claude does not answer | The card is saved without texts, as today. In both positions it is a missing card |
| The English of a card was edited after its Indonesian was made | The Indonesian stays. The owner can edit it too |
| A line was edited | No old text of it shows, in no language. The next tap makes the chosen language only |
| A saved word answer is too old, or is from the old AI model | It shows at once and is made again in the background, only in the language that was opened |
| A card is in the deck already, in English only, and its word is tapped in Indonesian | The note says "In your deck". The card does not change by this |
| An open page from before the deploy | It says no language, so the server answers in English and saves in English |
| An open Indonesian page after `npm run deploy -- --back` | The version before refuses the unknown language. So no Indonesian lands in the English place. A reload brings the old page |
| The sentence of a card that Sona made from the offer | It can have other words than the same line in the lesson. This is so today too, with English cards |
| A short answer such as "payung" | Nobody can see the language of one word. Sona looks at the sentence and the explanation, see FR-023 |
| The Indonesian of a card is much longer than the English | The pen gets smaller by the number of letters, as today. The drawings check it |

## Requirements

### The switch

- **FR-001**: Settings MUST have one choice with two values, English and Bahasa Indonesia. It is saved on the server, so the phone and the Mac have the same. Without a saved value it is English.
- **FR-002**: Changing it MUST NOT ask Claude, change a text or change a date.
- **FR-003**: Each answer with a text MUST say its language, and each request that asks for a text or saves one MUST say it too. A request without it comes from a page from before this version, and gets English.
- **FR-004**: An open lesson, round or form MUST keep the language with which it was opened, also for a new answer, for "Add to deck", for "Edit card", and when Sona loads the cards again in the middle of a round. The next lesson and
  the next round take the chosen language.

### Cards

- **FR-005**: A card MUST show its texts in the chosen language. When its meaning is missing there, it MUST show all its texts in the other language, with the sign.
- **FR-006**: Order, dates, ratings, rounds, study days and the number of cards MUST be the same in both positions of the switch.
- **FR-007**: To rate a card, to mark it as known, or "Undo" MUST NOT change a text in any language.
- **FR-008**: When cards are missing, Settings MUST show their number and the price for exactly this number. Without a missing card, there is no offer.
- **FR-009**: Only a tap on the offer may start the work. One tap makes all missing cards, 10 in one request, one request after the other.
- **FR-010**: The work MUST go on when the page is closed. Each group is saved when it is ready. It stops at the first request that fails, and says why.
- **FR-011**: The next tap MUST make only the cards that are still missing.
- **FR-012**: Claude gets for each card: the Korean word, its sentence, the meaning in the other language, and if an explanation is needed. It MUST be told that this meaning is there only to choose the sense.
- **FR-013**: Only an empty text may be filled. Just before saving, Sona MUST look again if the card is still there and the text is still empty.
- **FR-014**: A new card MUST get the texts that the note shows, in the language of the note. The other side stays empty.
- **FR-015**: "Edit card" MUST change only the language on the screen, and say which one that is.
- **FR-034**: Settings MUST show how many cards of this tap are ready, from the server, also when the page was closed in the meantime or is open on another device. "30 of 52" counts the cards of this tap. "All 52 cards" counts all cards.
- **FR-035**: The state of the work MUST be saved. When the server starts again in the middle, Settings MUST say "Sona stopped at 30 of 52 cards.", and not that Claude still writes. Sona does not go on by itself, because that is paid.
- **FR-036**: The reason for a stop MUST stay until the owner has seen it in Settings and leaves the page. After that the normal offer stands there. A reason that is older than one hour is replaced by "Sona stopped at 30 of 52 cards.",
  because a text such as "Try again in 23 minutes" is wrong by then.
- **FR-037**: The number of missing cards MUST always be counted from the cards themselves, and never from the saved state.

### Words and lines

- **FR-016**: The word note, its grammar and the line text MUST be in the language of the page. They are asked, saved, and made again in that language only.
- **FR-017**: Saved texts of the other language MUST stay, and MUST NOT be shown in the place of a missing word answer or line text.
- **FR-018**: All rules of [019](../019-english-for-each-line/spec.md) for making line texts stay: at most 3 requests for one tap, nothing is paid twice, a wrong answer is not saved, an edited line shows no old text.
- **FR-019**: The word note MUST show the saved line text of its line, in the same language, when there is one.
- **FR-020**: "Listen and build" MUST do the same as Reading. Lines with a saved text in the chosen language come first when there are two copies.
- **FR-021**: A text in Indonesian MUST NOT have a fixed English word in it. Today Sona itself writes "... register.", "Unknown pattern" and "Unknown register".

### The right language

- **FR-022**: Claude MUST be asked for everyday, polite Indonesian by the rules of choice E and small rule 9, as people in Indonesia say it, and not as in a schoolbook.
- **FR-023**: Sona MUST check the sentence, the explanation and each line text on its own. A text is in the wrong language when it has at least two very common small words of the other language and none of its own.
  Very common words are for example "the, is, to, and" and "yang, di, dan, tidak". Words that are in both languages do not count.
- **FR-024**: A text without any Latin letter MUST be refused too.
- **FR-025**: An answer in the wrong language MUST be treated as a missing answer. A word: nothing is saved. A line or a card: only that one is not saved. When more than half of the lines or cards of one answer are
  wrong, nothing of it is saved, because the short ones are then wrong too. The page says the same as today for a bad answer.
- **FR-026**: For a group of cards, Claude MUST copy the number and the Korean word of each card. When they do not fit together, or a number comes twice, that card is not saved.
- **FR-027**: The check works for all Indonesian answers, and for English on cards that had only Indonesian. English words and lines stay without it, as today.

### The rest

- **FR-028**: "Lesson from your cards" MUST show and send the meaning in the chosen language, or the other one when it is missing. Claude MUST be told the language.
- **FR-029**: "Clear" MUST delete the word answers and the line texts of both languages, and its question MUST say so. Card texts stay.
- **FR-030**: Each Indonesian text MUST be marked with `lang="id"`, so a screen reader speaks it right. Korean parts in it stay `lang="ko"`. The page itself stays `lang="en"`.
- **FR-031**: The button "English" MUST be "Meaning", in Reading and in "Listen and build", in both positions. The keys E and ㄷ stay.
- **FR-032**: In the position English, each request to Claude for a word, a line, a topic and a lesson from cards MUST be the same text as today.
- **FR-033**: Each request MUST count for the limit of 100 in an hour and 300 in a day.

## What is saved, and where

**The old tables hold only English. The new tables hold only Indonesian.** So the English is always complete in its old place, and the version before finds everything it knows.

| Text | English, as today | Indonesian, new |
|---|---|---|
| Card texts | `review_cards` | A new table, one row for one card. Also who wrote it: Claude or the owner |
| Line text | `line_english` | A new table with the same form: one row for one line, with the Korean that it was made from |
| Word answer | `annotations` | A new table with the same form |
| The switch, and the state of the work | | Two new values in `settings` |

- One migration adds three empty tables and changes no old row. Its name must have a known word in it, such as `016_content_library_v5.sql`. With another name Sona would skip it without an error.
- A row goes away with its card or its line. The version before does this too, because the database itself does it.
- English that is made later for a card with only Indonesian goes into the empty place in `review_cards`.
- A backup counts the rows of all tables by itself.

### What new texts get

| | Switch on English | Switch on Indonesian |
|---|---|---|
| A new card | The English of the note. Indonesian empty | The Indonesian of the note. English empty |
| A tapped word | English, saved | Indonesian, saved |
| "Meaning" on a line | English for the lesson, saved | Indonesian for the lesson, saved |
| Edit card | Changes the text on the screen, nearly always English | Changes the text on the screen, nearly always Indonesian |

### After a month in Indonesian, back to English

| | What the owner sees |
|---|---|
| Cards from before | The old English, at once, for $0 |
| Cards saved in this month | Indonesian with the sign, and one offer in Settings, about $0.002 for each |
| Lines and words from before | The saved English. An old word answer is made again in the background, as today |
| Lines and words of this month | Made at the first tap, as each new one today |

### The version before, after `npm run deploy -- --back`

- It starts, shows all English, and does not know the switch or the new tables. They stay in the database.
- **A card that was saved in Indonesian** shows the Korean word, the Latin letters and the Korean sentence with its voice. In the place of the meaning stands "No meaning yet." with "Edit card". Pattern, explanation and the
  translation of the sentence are not there. It can be rated as normal.
- When the owner types a meaning there, it is saved as English.
- With the new version again, the Indonesian is back, and the switch is where it was.
- For the user, the way back is the switch. `--back` is only for a broken version.

## Texts that say "English" today

The words are from the design guide. These texts change in both positions of the switch.

| Where | Today | New |
|---|---|---|
| Audio bar, "Listen and build" | "English" | "Meaning" |
| Title of the line note | "English" | "Meaning" |
| Screen reader, the X of the line note | "Close the English" | "Close the meaning" |
| Screen reader, the line | "English of this line" | "Meaning of this line" |
| Claude writes | "Claude writes the English of this lesson." | "Claude writes the meaning of each line." |
| No reason from the server | "The English could not be made." | "The meaning could not be made." |
| Empty word note | "Press E to see the line in English." | "Press E to see what the line means." |
| The question at "Clear" | "Sona asks the AI again for each word, and for the English of each lesson. Your cards and lessons stay." | "This deletes the answers in both languages, and the meanings of all lines. Sona asks the AI again when you need them. Your cards and lessons stay as they are." |
| Add a lesson, the topic | "English or Korean. For example: subway directions, weekend plans." | "English, Indonesian or Korean. For example: ...", only when the paid test shows that it works. If not, the text of today stays |

## The points of the plan, answered

| Point | Answer |
|---|---|
| Which word answer is right for a new card, when the note is open and the switch changes | The one that the note shows, in its language (FR-004, FR-014) |
| A request that runs while the language changes | The answer goes to the language that was asked. The request carries it (FR-003) |
| The daily limit | 52 cards are 6 requests, of 100 in an hour. Even 500 cards would be 50 |
| It stops in the middle | Each group of 10 is saved when it is ready. The next tap makes the rest (FR-010, FR-011) |
| Claude answers in the wrong language | FR-023 to FR-027. What this cannot find: a very short text alone, such as one word, and Malay in the place of Indonesian. For this there is the paid test |
| An edited English meaning | The Indonesian is not made again |
| An edited line | Only the chosen language is made, at the next tap |
| The price in the tap | Number of cards × the price of one card from the paid test, rounded up to a cent. Under one cent: "less than $0.01" |
| `lang="id"` | FR-030 |
| Long meanings on a card | At most 6 words are asked, as today. The sizes go by the number of letters. The drawings and the check at 5 widths look at it |

| What else is in English | In this phase |
|---|---|
| Topic for a new lesson | No change in the code. One Indonesian topic in the paid test |
| Titles of lessons | No change. "My words, 26 December" stays English |
| "Lesson from your cards" | FR-028, and one lesson in the paid test, because Claude also checks if a word has the same sense |
| Search in the Library | No change |
| "Clear" | FR-029 |
| Pattern and politeness in a word note | Indonesian, part of the same answer (FR-016) |
| Name of the voice, dates, login page | Not in this phase |

## What did not fit

| Found in the plan or the code | Answer |
|---|---|
| The plan says that Sona saves who wrote a text, from now on | For Indonesian, yes. For English it would need a change of the old table, and it is not needed: Claude writes only where nothing stands |
| A rating writes the whole card back into `review_cards`, with all its texts | If the shown Indonesian went that way, it would replace the English. So the shown texts and the saved card stay apart (FR-007), and a test looks at this |
| Sona builds the explanation of a card itself: "polite register." and then the grammar. All 52 cards have it | The Indonesian needs its own form of this. The owner reads it in the paid test |
| The list "Claude writes this line now" knows only the line | It must know the language too, or an Indonesian tap gets the English |
| "Remember word answers" in Settings: the number of days is saved, but nothing uses it. It is always 30 days | An old mistake. It is fixed after this phase, see [After this phase](#after-this-phase). Indonesian answers use the same 30 days |

## After this phase

The owner decided this on 2026-12-27. It is not part of this phase, and it needs its own yes.

- **"Remember word answers" does nothing.** Settings saves the number of days (1 to 90), but `AnnotationCacheService` always uses 30. The fix must work for the word answers of both languages, and that is why it comes after this phase.
  Each saved answer already has its own end date. The short spec of the fix must say what happens with these. It gets its own `spec.md` and its own commit.

## Data Ownership & Learning Load Impact

- **Learner data**: three new tables on the owner's server and two settings. No old row changes.
- **Outside services**: only Claude, as today. **New**: the tap on the offer sends all missing cards, with their word, their sentence and the meaning in the other language, also when the owner typed it. No date, no rating and no
  lesson title goes along.
- **Source**: each text belongs to its card, its line or its word in a sentence. A line text keeps the Korean that it was made from.
- **Correction**: card texts can be edited in both languages. A wrong word answer or line text: "Clear", as today.
- **Review load**: none. No new card, no date and no round changes.
- **Reading and listening**: the voice, the squares and the words with a yellow mark stay. Only the translation changes.
- **Without outside services**: saved texts show without a key, in the language that is there. Review works fully.
- **New packages, services or background programs**: none. The making of cards runs in the server, as "Lesson from your cards" does.

## Cost

Claude Sonnet 5.6, $2 for one million tokens in and $10 out, read on 2026-12-26. **All numbers here are estimates.** The paid test gives the real ones, and they come into this spec.

| | Cost |
|---|---|
| 52 cards, 6 requests, about 60 to 90 seconds | about $0.10 to $0.13, once |
| All 321 lines with Korean, only lesson by lesson after a tap | about $0.20, once |
| One tapped word | about $0.004 |
| The most that one group of cards can cost | about $0.07, with the longest answer |
| Going back to English | $0 for what is there, about $0.002 for each new card |
| All tests while it is built | $0, with a pretend Claude and a pretend voice |

## The paid test

It needs its own yes. **All runs together cost at most $0.30.** One run stops before $0.15, so there can be two. The script is like `scripts/try-line-english.ts`: without `--paid` it is free, and it uses the real
task texts and the real checks. **All texts are invented.** Nothing comes from the owner's data, and nothing is saved in Sona.

| What | Requests | Estimate |
|---|---|---|
| 12 cards into Indonesian | 2 | $0.03 |
| 2 cards with only Indonesian, into English | 1 | $0.005 |
| A lesson of 12 lines | 1 | $0.007 |
| 6 tapped words, 3 of them with grammar | 6 | $0.025 |
| A new lesson of 5 sentences from an Indonesian topic | 2 | $0.006 |
| "Lesson from your cards" with 4 Indonesian meanings | 2 to 4 | $0.02 to $0.04 |
| **One run** | **14 to 16** | **about $0.10** |

The invented texts must have these hard cases:

- a word with more than one sense: 배 as pear, as ship and as belly, and the English meaning says which one
- friends who talk casually, a shop with polite Korean, and a formal announcement: "aku", "saya", "kamu", "Anda"
- 우리 with and without the listener: "kita", "kami"
- a line without a person, a quote, a polite form for a grandmother, and an exclamation of one word
- a pattern with Korean letters in it, such as -(으)ㄹ 거예요
- a card whose English meaning was typed by a person, with other words than a dictionary has

**The owner reads all of it in one file and decides**: is the sense right, does it sound natural, is it the right "you", and does it sound like a schoolbook? If not, the task texts get better and the second run comes. No
real card is made before the owner says that it is good. The real cost, the time and the result come into this spec.

### Run 1, on 2026-12-27

**14 requests, about $0.092.** The check refused nothing, and no answer was in the wrong language. $0.208 of the $0.30 is left.

| | Real cost | Time |
|---|---|---|
| 10 cards in one request | $0.020, so $0.002 for one card | 10.4 s |
| 2 cards in one request | $0.005 to $0.008 | 3 to 4 s |
| 12 lines | $0.008 | 3.9 s |
| One word, or one word with grammar | $0.003, or $0.004 to $0.006 | 1.3 to 3.2 s |
| A lesson from an Indonesian topic | $0.005 | 3.0 s |
| A lesson from 4 Indonesian card words | $0.023 | 11.5 s |

So 52 cards are about $0.11 and one minute. A topic in Indonesian works.

**Right**: all senses of 배 and 눈, "kita" and "kami", "kamu" with a friend, the formal announcement, and the card with a typed meaning.

**Not as in small rule 9 and choice E**:

- The lesson has "aku" where the Korean is polite. It must be "saya".
- "ngapain" to a grandmother, and "gabut" and "nggak": this is too casual, or slang.
- "kebablasan" for 한 정거장 더 갔어요 says more than the Korean.

### Run 2, on 2026-12-27

The rules got clearer: the ending of each Korean sentence decides its tone, no slang, and nothing more than the Korean says. Four new lines came to the test. **14 requests, about $0.123.** The check refused nothing.
**Both runs together: about $0.215. $0.085 is left**, so a whole third run is not possible.

- **Better**: "saya" in all polite lines, "aku" only where the Korean is casual. No "ngapain" and no "kebablasan". "nggak" only between friends.
- **Still wrong**: "gabut" in the meaning of 심심해.
- **New**: some lines are a bit stiff, such as "mau melakukan apa?". 벌써 졸려요 got a "Saya" that the Korean does not have.
- **More expensive**: 10 cards are $0.029 and 15.7 s. So 52 cards are about $0.15 and 80 to 85 seconds, not $0.11 and one minute.

### Run 3, on 2026-12-27: only the 16 lines and one word

**2 requests, about $0.017. All runs together: about $0.232.** The cards were not asked again with these last rules.

- **Better**: no slang for 심심해. 벌써 졸려요 has no "Saya" any more.
- **Not changed**: "mau melakukan apa?" for 뭐 하세요? It is right and polite, but a bit stiff. "mau apa?" is shorter, and can also mean "what do you want?". So it stays.

The owner said on 2026-12-27 that the Indonesian is good (SC-010).

## Success Criteria

- **SC-001**: From Settings, all cards are Indonesian after two taps: the switch and the offer.
- **SC-002**: The making of 52 cards needs at most 6 requests and less than 2 minutes.
- **SC-003**: After the change to Indonesian, the making of all cards and the change back, each old row in `review_cards`, `line_english`, `annotations` and `review_events` is letter for letter the same.
- **SC-004**: 20 ratings in Indonesian give the same dates as the same 20 ratings in English.
- **SC-005**: With a pretend Claude that stops, mixes, or uses the wrong language, no wrong text is saved.
- **SC-006**: In the position English, no request to Claude has another text than before.
- **SC-007**: The version before opens the data after all of this, and shows all old English.
- **SC-008**: The real price of the cards is not more than the price in the offer plus one cent.
- **SC-009**: Nothing is cut at 320 px, with the longest Indonesian text of the paid test.
- **SC-010**: The owner says that the Indonesian of the paid test is natural and right.

## Who tests what

**By the session, with invented texts, a pretend Claude and a pretend voice**

1. Tests first, and they fail: the switch, both sides of a card, rating, editing, new cards, the offer and its price, the count, the stop in the middle, the restart, two taps, the language of an open page, words, lines, "Listen and build", "Clear",
   the wrong language, and the unchanged requests in English.
2. All tests with Node 26, the type check, the builds, and the container test, because the server and the data change. The tests of today stay as they are, except for the changed names.
3. The page in the browser at 1440, 768, 641, 390 and 320 px, light and dark, next to the drawings.
4. By hand from start to end: add a text, tap a word and a line in Indonesian, save the card, review it, change the switch, review again.
5. A copy of a backup: the migration adds only empty tables, SC-003 and SC-007 with a pretend Claude, and the number of missing cards. Only numbers are read out. The copy is deleted.
6. The check for the wrong language, free, against the saved English in that copy: it must refuse none of it as English. And how many of these texts does it see as wrong when Indonesian is asked? Only numbers are read out.
7. The Android emulator, not at the same time as all tests: the switch, the offer, a card, a word and a line.
8. What a screen reader gets: the language of each text. This is not the same as hearing it.

**Only the owner**

1. Before any real card: read the Indonesian of the paid test.
2. After the deploy: change the switch on the phone, and tap the offer. This is paid, about $0.10.
3. Review 5 cards on the phone. Are the meanings right and fast to read? Is the sign clear?
4. In one lesson, tap a word and "Meaning". This is paid, about $0.02.
5. Look at the Mac: it has Indonesian too. Go back to English: the old meanings are there.
6. After some days: does it help? And do the English buttons still disturb? Then comes the decision about the app itself in Indonesian.

*Result on 2026-12-27: the owner says that it all works. The real price of the 52 cards was not told, so SC-008 is open. Step 6 needs some days.*

**Nobody tests**: a real iPhone, and a real screen reader with an Indonesian voice, unless the owner asks for it.

## Steps with their own yes

1. This spec: accepted by the owner on 2026-12-27.
2. The drawings: accepted by the owner on 2026-12-27.
3. `plan.md` and `tasks.md` are written. This changes no code.
4. **[YES]** The code. It starts with the task texts for Claude and the check of the language.
5. **[YES]** The paid test, at most $0.30. It comes before the screens.
6. **[YES]** The commit. The rules of the design move into `DESIGN.md` in the same change.
7. **[YES]** The deploy. The exact change is shown first.
8. The making of the real cards is a tap of the owner in Sona. No session does it.

Only a yes that the owner types counts for the code, a payment, the commit and the deploy.

## Assumptions

- The owner is the only user, with one Mac and one Android phone with Chrome.
- Two languages are enough. A third one would need a new phase.
- 10 cards in one request is a fixed number. The paid test can change it.
- The owner can judge the Indonesian. No test and no other AI does it.

## Checked before this spec

- The code of cards, words, lines, "Listen and build", "Lesson from your cards", Settings, the limit, the migrations and the way back, on the last commit `46a164d`.
- **The numbers**, in a copy of the backup of 2026-12-27, 05:40. The copy is deleted, and no text was read out:

  | | Number |
  |---|---|
  | Cards | 52: 51 active and 1 known |
  | Cards with a meaning, a pattern, an explanation, a sentence and its translation | 52 |
  | Of these, with only the politeness as explanation | 1 |
  | Letters of a meaning | 12 on average, 40 at most |
  | Letters of an explanation | 153 on average, 252 at most |

- The 321 lines with Korean and the 390 saved word answers come from the plan. They were counted in the same backup.
- **Not checked yet**: the real price and the quality of the Indonesian (paid test), and how often the check for the wrong language is wrong (step 6 of the session).
