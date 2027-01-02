# Feature Specification: Word Search

**Created**: 2027-01-02 | **Status**: Live since 2027-01-02, tested by the owner. Accepted on 2027-01-02, with the advice for the three choices

**Input**: Phase 26. The owner sees the same words again in different sentences, each time with another particle or ending. The owner wants to search for a word and see every line that has it.

## Why

The search of the Library finds only the names and sources of lessons. A word inside a lesson cannot be found.

**The result**: in a lesson the owner clicks 우산을. The note says "In 5 other lines". One click, and six lines from three lessons stand there, each with the word marked. A click on a line opens the lesson at that line. Back brings the six lines again, and Back once more the first lesson.

All words, lines and lessons in this file are invented.

## Decided by the owner (2027-01-02)

| | Decided |
|---|---|
| A | The search is in the search field of the Library. Lessons by name first, then the lines |
| B | The lines are plain text, with the saved translation under them |
| C | The forms of a word come from rules in the code. No paid request |
| D | Opening a line is only a look. The saved place does not change |
| E | No search by meaning ("payung") |
| F | The drawings, light and dark, with "Your place is still line 28." and with the line that the owner came from in the results |

**Not in this phase**: search by meaning, and "Hard lines come back".

## The three choices

**The owner took the advice on 2027-01-02.**

| | Question | Advice, taken | Other way |
|---|---|---|---|
| 1 | Does 공부 (study) also find 공부해요? | **Yes.** It is the same word for a learner. 8 of 91 nouns in the count have such a form. 공부하다 finds only the verb, not 공부를 | No. Then 공부 finds only 공부, 공부를 and so on |
| 2 | Sona cannot tell the basic form of a typed word. What then? | **Sona looks for the word as it is typed**, and the title says that word: "2 lines with 갑자기". So the title is always true | Sona takes its best guess. It finds more lines for some verbs, but for 갑자기 (suddenly) the title would say "갑자다", and that is not a word |
| 3 | Does the search by source stay? Today "podcast" finds a lesson when that is in its source | **Yes, as now.** Nothing is taken away. Only a name can have the red mark | Only names, as the drawing says |

## The drawing

It is in the design guide, in `planned/word-search.md`, with 14 pictures, light and dark. **The guide decides the words, the places and the sizes. This spec decides what Sona does, and when.** With the code, the rules move into the `DESIGN.md` of this repo.

### Where this spec says more than the drawing

No rule of the drawing has to go. Five points were open:

| | The drawing | This spec |
|---|---|---|
| 1 | The title says the basic form | Only when Sona is sure enough, or has two forms left. Else the typed word (choice 2) |
| 2 | The title is for one word | For two or more words it says them as typed: "3 lines with 비가 와요" |
| 3 | The number is there when the note opens | The note opens with "Looking it up". The number comes together with the meaning and the buttons, in one step. After that it never changes |
| 4 | Lessons fit by name | By source too, as now (choice 3) |
| 5 | The note goes when the owner "chooses a line" | A click on the opened line itself is a choice too. A click on a word is not, as now |

## The count

On a copy of the backup of 2027-01-02, 15:22. Only numbers are written here, and the copy is deleted. 27 lessons, 494 lines, 1050 different Korean words. 266 of them have a saved basic form.

| | The plan | The rule now |
|---|---|---|
| Forms found, verbs and adjectives | 112 of 116 | **114 of 116** |
| Forms found, all other words | 146 of 150 | **147 of 150** |
| Wrong words in the results, verbs and adjectives | about 8%, read by hand | **8 of 122 (7%)** |
| Wrong words in the results, all others | not counted | **5 of 152 (3%)** |

- **"Wrong" is counted only for words with a saved basic form**, with that saved form hidden from the rule. In Sona itself the saved form decides, so these words are never wrong there. For the other 784 words nobody can count it without reading them.
- **The name in the title**, also with the saved form hidden: right 209 of 266 times, the typed word or two names 26 times, **wrong 31 times (12%)**. With the saved form it is always right.
- One search takes about 3 ms for 1050 words.

## User Scenarios & Testing

### User Story 1 - Type a word and see its lines (Priority: P1)

**Why this priority**: this is what the owner asked for.

**Independent Test**: in the Library with invented lessons, type a noun, a noun with a particle, a basic form and a form.

1. **Given** lines with 우산이, 우산을 and 새우산, **When** the owner types 우산, **Then** the first two are there and 새우산 is not. Only 우산 has the red mark, not the particle.
2. **When** the owner types 우산이, **Then** the page is the same as for 우산, also the lessons by name.
3. **When** the owner types 먹었어요, **Then** the title says "10 lines with 먹다", and lines with 먹어요 and 먹을까요 are there too. The whole verb has the mark.
4. **When** the owner types 들어요, **Then** it says "12 lines with 듣다 or 들다".
5. **Given** a lesson with 12 lines, **Then** 3 lines and "9 more lines" are there. With exactly 4, all 4 are there.
6. **Given** the same line twice in a song, **Then** it is there once, with "2 times in this lesson", and counts as one line.

### User Story 2 - Open a lesson at a line (Priority: P1)

1. **Given** a result, **When** it is clicked, **Then** the lesson opens with that line as the current line, in the middle of the screen. Nothing plays.
2. **Given** the saved place is line 28, **Then** "Your place is still line 28." stands under the hints, and the place, "Last read" and "finished" stay as they were.
3. **When** the owner plays or chooses a line there, **Then** that line is the new place, the sentence goes away, and the address has no number any more.
4. **Given** a refresh before that, **Then** the same line opens again.
5. **Given** Back, **Then** the results are there again, at the same place, with the opened "more lines", and the focus is on the row.

### User Story 3 - Start from a word in a lesson (Priority: P1)

1. **Given** 고양이가 in 6 lines, **When** it is clicked in one of them, **Then** the note says "In 5 other lines" under the buttons.
2. **When** the button is clicked, **Then** the Library opens with 고양이 in the field, the tab All, and "6 lines with 고양이".
3. **Given** Back, **Then** the lesson opens at the line of the clicked word. **Given** Back again, **Then** it goes on as in [the ways back](../047-ways-back/spec.md).
4. **Given** a word with no other line, or lines that are not loaded yet, **Then** there is no button in this note, and it does not come later.

### User Story 4 - Type Korean in peace (Priority: P1)

1. **Given** the results of 우산, **When** ㅇ is typed after it, **Then** nothing changes.
2. **Given** a full list, **When** 우사 stands in the field, **Then** the page stays as it was, for as long as the owner needs.
3. **When** 기린 is typed and nothing begins like it, **Then** "nothing found" comes after 1 second, or at once with Enter.

### User Story 5 - Something is missing (Priority: P2)

1. **Given** no server, **Then** lessons by name still work, and the message with "Try again" stands in the place of the lines.
2. **Given** the tab Songs has no line but another tab has one, **Then** "Search all lessons" opens All with the same word.

## Requirements

### The rule: which words are the same

- **FR-001**: The rule is a pure function in `packages/domain`. The title, the marks, the lines, the lessons by name and the word note all use this one rule. The stricter rule for cards (spec 049) does not change.
- **FR-002**: **A saved basic form decides first.** It comes from a card or a looked-up word. The one for this word in this very line is stronger than one for the same letters in another line. So 종 does not find 종이 when Sona knows that it is paper. Only choice 1 goes around this.
- **FR-003**: Without a saved form:

| Typed | Finds | Does not find |
|---|---|---|
| A noun: 우산 | 우산, and 우산 with one of the known particles or with 이다. The particle must fit the sound before it | 새우산 |
| One syllable: 물 | 물, 물을, 물이 | 선물, 물론 |
| A basic form: 먹다 | All forms that the rule can build, with the irregular verbs (춥다, 듣다, 짓다, 모르다, 그렇다) and with helper verbs (먹어 봤어요) written as one word | 먹이 |
| A noun that ends in 다: 바다 | 바다, when it is a well-known noun, or when the lessons show that it is one (바다에서). Else Sona reads it as a verb | 발, 반 (they would fit a verb 바다) |
| Latin letters or a number: coffee, K-pop, 2027 | The whole word, big or small letters, also with a Korean particle: coffee를 | "pop" does not find K-pop |
| Two or more words: 비가 와요 | Lines where these words stand next to each other in this order, each in any form: 비가 왔어요 | 비 alone |

- **FR-004**: When a word fits a longer basic form that Sona knows already, the longer one wins. So 들어가요 is of 들어가다, and not of 듣다.
- **FR-005**: Signs around a word do not count: "우산!" is 우산. A field with only signs searches names, as now. Korean in the other Unicode form (a file from a Mac) is the same word.
- **FR-006**: Words that look the same cannot be told apart. 사과 is an apple and an excuse.

### The name in the title

- **FR-007**: Sona takes the first that gives an answer:

| | Sona knows | The title |
|---|---|---|
| 1 | The saved basic form of the typed word | That form. Two saved forms: "A or B" |
| 2 | Another word with the same basic form is saved | That form |
| 3 | The lessons have other forms that prove a noun or a verb | That noun, or the verb. Two verbs: "A or B" |
| 4 | A clear particle (에서, 을) or a clear verb ending (었어요, 습니다) | The noun, or the verb. Two verbs: "A or B" |
| 5 | Nothing of this, or three or more names left | The typed word, and only that word is searched |

- **FR-008**: A guess goes away when it is only a form of another guess (듣다 and 들으다), when it is not a possible Korean verb, or when it explains only lines that another guess explains too, and fewer of them.
- **FR-009**: The title always names exactly what Sona looked for.

### The limit for quality

- **FR-010**: A test with at least 130 common words (not from the lessons of the owner) holds the rule: all forms are found, except those in a short written list, and at most 1 in 10 gives two names.
- **FR-011**: Before the commit, the count above runs again on a restored backup. It must not be worse than: 112 of 116 and 146 of 150 found, 8% wrong words, 12% wrong names. Only numbers are reported, and the copy is deleted.
- **FR-012**: One search takes less than 50 ms with 10,000 invented lines on the Mac.

### The lines in the browser

- **FR-013**: One new request gives all lines at once: for each line the lesson, its number, the Korean and the saved translation in the chosen language. It also gives the saved basic forms. The name, kind and level come from the list, as now. The request sends only the language. Input and output are checked with strict schemas.
- **FR-014**: **The typed or clicked word is never in an address, a request or a log.** The search runs in the browser.

| When | What Sona does |
|---|---|
| The first letter in the field, or a Library that opens with a word | Asks for the lines. The list of lessons does not wait |
| A lesson opened, and its text stands there | Asks quietly, when there are no lines yet. The text, the sound and the note do not wait |
| A new, edited or deleted lesson, another language | The old lines are not used any more. Sona asks again when it needs them |
| A moved lesson | Nothing. Its kind comes from the list, which is new already |
| A looked-up word, a new card or a new translation | Sona adds it to what it has. No new request |
| A change on another device | The Library asks again each time it opens. Until then the old lines stand |

### The results

- **FR-015**: The lessons by name and the groups of lines have the order of the list. In a lesson, the lines stand in their own order. Each tab shows only its lessons. Songs are only in All and Songs, as now. A lesson from your cards is a lesson like the others.
- **FR-016**: The title of the page counts each lesson once, by name or by a line: "4 of 13 lessons". In a tab it counts as it does now.
- **FR-017**: Names fit as now, with the typed letters anywhere. They also fit by the rule, so 우산이 finds "빨간 우산".
- **FR-018**: After "9 more lines" the group stays open until the search changes, also after Back, Forward and a refresh.
- **FR-019**: A result and a lesson name are links (spec 047): Cmd + click opens a new tab. "9 more lines" and "In 5 other lines" are buttons. A new tab would need the word in the address.

### Typing

- **FR-020**: A single Korean letter (ㅇ) at the end of the field is not read. When nothing else stands there, the page does not change.
- **FR-021**: Lessons by name come at once, as now. The lines come half a second after the last key. Until then the old lines stay, and the title of the page changes together with the lines. Enter shows the lines at once, with the syllable as it stands. One Enter must be enough, also while the syllable is still open.
- **FR-022**: While a word with no result can still become a word of a line, a saved basic form, a name or a source, the page stays as it was. This is checked letter by letter, so 우사 can become 우산, and 춥 can become 추워요.
- **FR-023**: "Nothing found" comes only when nothing begins like this, after 1 second or with Enter. With Enter it also comes when a word could still follow.
- **FR-024**: Esc or "Clear search" brings the whole list back at once.

### The word note

- **FR-025**: The number is counted once, when the meaning and the buttons come. It uses the basic form when the answer has it, else the rule for the clicked word. When Claude gives the basic form later, the number in this note does not change. The next time, it can.
- **FR-026**: The button puts into the field: the basic form that was used, else the clicked word. The Library then searches as if the owner had typed it, so a click and typing give the same page. The number in the note is that page, less the line of the clicked word.
- **FR-027**: The button opens a new step with the tab All, the order "Last read" and the word. It goes through the history of the tab. The word is not in the address.

### Opening at a line

- **FR-028**: The address is `/lessons/123?line=24`. The number is the one beside the line in the lesson.

| | What happens |
|---|---|
| The line exists | It opens as a look. Nothing is saved, and no sound is asked before the owner plays |
| No such number, or not a number | The lesson opens at the saved place, and the number leaves the address |
| The lesson was edited in between | The number counts. It can be another line now |
| Refresh, Forward, Edit lesson and back | The same line again, as long as the number is there |
| After a new login | The same line. The login page must keep the number |
| Play, or a click on a line | That line is the new place, and the number leaves the address. This is so for the opened line too |
| A click on a word, or "In 5 other lines" | Still a look |

- **FR-029**: "Your place is still line 28." is there only when the lesson has a saved place at another line and is not finished. It is not on a phone.
- **FR-030**: "In 5 other lines" first puts the number of the clicked word's line into the address of this step. So Back opens the lesson there. It is a look too.
- **FR-031**: The arrow of a lesson from a result says "Library" and opens the results. A click on "Library" in the menu opens the Library fresh, as now.

### States

- **FR-032**: The words of all states are in the drawing. While the lines load, lessons by name are there at once, and empty rows come after 200 ms. "Nothing found" never shows while the lines load or are missing.
- **FR-033**: "Try again" asks for the lines again and keeps the word. A word note without lines shows no button and no error.
- **FR-034**: With no lessons at all, the page "No lessons yet" is as now, without a field.

### Phone, keyboard and screen reader

- **FR-035**: While the cursor is in the field on a phone, the bottom menu is away and the field is at the top. The search key or a scroll closes the keyboard. A word from the note opens no keyboard.
- **FR-036**: A screen reader hears "4 of 13 lessons, 17 lines with 우산" once, after the search stops. It reads 우산이 as one word. Korean and the translation have their own language.

### Old and new versions

- **FR-037**: An old page with the new server works as before. The new page with the old server, after `--back`: lessons by name work, the place of the lines says that the server cannot be reached, and a lesson with `?line=24` opens at its saved place. No data is lost.

## Limits that stay

- **Sometimes one line too many.** Most come from verbs with one syllable before 다, such as 달다 or 걸다. Looking a word up makes it right.
- **종 also finds 종이**, as long as 종이 was never looked up.
- **Some compound verbs** are found by their first part: 잃어버렸어요 gives 잃다.
- **Sometimes the wrong name in the title**, for a word that was never looked up. The owner can type the basic form.
- **Helper verbs written apart**: 먹어 봤어요 is found by 먹다, and only 먹어 has the mark.
- **An old link** can open another line after an edit.
- **Cmd + click** works on the results, but not on "In 5 other lines".

## Data, source and review load

- **Data**: **no migration, no paid request and no new package.** Nothing new is saved on the server. The word, the order, the place and the opened groups are in the history of the tab, on the device of the owner.
- **Size**: 20 KB of Korean today, 7 KB when packed, and about the same for the translations. With 20 times more lessons it is still less than 1 MB.
- **Source**: each line stands under the name of its lesson. Nothing new is made, so nothing needs a source.
- **Review load**: no change. A search makes no card.
- **Without Claude or the voice**: all of this works.

## Success Criteria

- **SC-001**: The flow in "The result" works with invented lessons, in tests and in a real browser, with the same number in the note and in the Library.
- **SC-002**: The limits of FR-010, FR-011 and FR-012 hold.
- **SC-003**: After ten looks at lines, no saved place, no "Last read" and no "finished" is different in the database.
- **SC-004**: In a full run, the typed word is in no request, no address and no log.
- **SC-005**: The list and the text of a lesson are there as fast as in the version before, plus or minus 50 ms.
- **SC-006**: At 1440, 768, 390 and 320 px, light and dark, the page is as in the pictures.

## Risks

| Risk | What helps |
|---|---|
| Typing Korean works differently on a Mac and on Android. A hidden browser cannot try it | The owner tries it with the real keyboards. The half second is one number, easy to change |
| A look changes the saved place by mistake | SC-003, and a test for each way to open and leave a lesson |
| The rule gets worse when an ending is added | The limits of FR-010 and FR-011 |

## Who tests what

| Who | What |
|---|---|
| Tests in the repo | All of the above, only with invented words and lessons |
| Sona session, in a hidden browser | All sizes, light and dark, against the pictures. All requests are searched for the word. The version before on the new data |
| Impeccable | A review of the built page in the local copy, before the commit |
| The owner, after the deploy | **Mac and phone:** a noun, a verb in one of its forms, "In 5 other lines", Back, and typing with the real Korean keyboard |
