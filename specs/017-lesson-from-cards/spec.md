# Feature Specification: Lesson from My Cards

**Created**: 2026-12-26 | **Status**: The owner said yes on 2026-12-26

## Why

A review card shows a word alone, or in the one sentence where it was saved. The learner should also meet the word in new sentences.
Claude writes 10 short, easy sentences with up to 6 words that were just reviewed. The learner reads and hears them.

**Decided by the owner (2026-12-26)**: the words are the ones just reviewed, not the ones due now. The mark is the red pen line.
Everything else here is a proposal. All Korean words in this file are invented examples.

## Words in this file

- **Card word**: the word on a card, as it was tapped. Cards have no dictionary form.
- **Word in the text**: the word as it stands in a new sentence, with its ending. Card word 우산, word in the text 우산을.
- **Mark**: the pen line under a word in the text that belongs to a card.

## Requirements

### Which words

- **FR-001**: Only active cards with at least one rating count. A known, waiting or never reviewed card does not.
- **FR-002**: The words of the last round come first. When there are more than 6: Again, Hard, Good, Easy, and then the newest rating.
  When there are fewer than 6, the words reviewed before that round fill the places, the newest first.
- **FR-003**: The last round is everything rated since the newest row of `study_sessions` began. So an unfinished round counts too.
- **FR-004**: The lesson MUST use the words that the page shows. A card that is gone by then is left out.
- **FR-005**: With fewer than 3 words there is no lesson. The page says "Save some words first." or "Review some words first.", and the
  button at the end of a round is hidden.

### Making the lesson

- **FR-006**: There is nothing to choose. The level is always 초급, because both levels in Settings (TOPIK 1 and 2) are 초급. Claude also
  gets the exact one of the two.
- **FR-007**: Claude gets the card words, their meanings, and at most 100 known words and 100 words seen most often. It gets no
  sentences and no titles of the learner.
- **FR-008**: Claude is asked for 10 sentences, each card word in at least 2 of them and in different forms
  (빵을, 빵이, 빵도), a card word in every sentence, and at most one new word in a sentence. When a second sentence
  would sound strange, once is enough. This is a request, not a promise. FR-009, FR-010 and FR-011 say what Sona checks.
- **FR-009**: Claude names the exact word in the text for each card word. The code MUST check that this is one whole word of that
  sentence, as Sona divides it. The second request checks the level, and that it is the same word with another particle or
  ending and the same meaning. A word that fails is not marked and counts as missing.
- **FR-010**: What is saved:

| Card words asked | At least in the text |
|---|---|
| 6 or 5 | 4 |
| 4 | 3 |
| 3 | 2 |

- **FR-011**: When a word is missing, a sentence has no card word, the number of sentences is not 9 to 11, or the level
  is refused, Sona tries once more. Claude then gets its first sentences and what was wrong with them. So a lesson needs 2 requests, and never more than 4, in at most 120 seconds together.
- **FR-012**: Which answer is saved:
  - An answer can be saved only when it has enough card words (FR-010) and its level is not refused. **A refused level is never saved**,
    also when that answer has more words. It is the same rule as for practice sentences.
  - When both can be saved, the one with more card words wins. With the same number, the one with fewer sentences without a card
    word wins, and then the first one. A sentence without a card word alone does not stop the lesson.
  - When only one can be saved, that one is saved. This also counts when the second try gets no answer.
  - When Claude says that the sentences fit another level, that is not a refusal. The lesson is saved with that level, as now. A wrong
    number of sentences alone does not stop it either.
- **FR-012a**: When no answer can be saved, nothing is saved. The reason is the one of the last answer:

| Last answer | Text |
|---|---|
| Level refused | "The sentences did not fit your level." |
| Too few words | "Only 3 of the 6 words fit in the sentences." |
| Claude did not answer | the normal reason |

  Under the first two stands: "The lesson was not saved. Try again." Under a reason of Claude or of the limit stands: "The lesson was not
  saved. Your words stay here.", as in the design, because the reason itself says when to try again.

### While it is made, and when it fails

- **FR-013**: The server MUST make the lesson by itself and remember its state. A refresh, another page, a closed tab or a locked phone
  MUST NOT stop it or lose its result.
- **FR-014**: Only one such lesson is made at a time. A second click MUST NOT cost a second request.
- **FR-015**: While the page is open, it asks for the state every 2 seconds, and opens the lesson when it is ready. A page that is
  opened later shows the same state.
- **FR-016**: When it fails and the page is not open, the Library MUST say so above the list: "The lesson from your cards was not saved.",
  the reason, "Try again" and "Close". It stays there until one of the two is clicked, also on another device. "Try again" opens the
  page with the words. It does not start by itself. An open page shows the reason above its button, and then the Library does not.
- **FR-017**: While it is made, the Library says "Sona is making a lesson from your cards.", asks for the state every 5 seconds, and
  then shows the lesson.
- **FR-018**: When the server stops in the middle, the state is older than 150 seconds. Then it MUST count as failed: "Sona stopped
  before the lesson was ready."

### Marks and the word note

- **FR-019**: Each word with a mark has the pen line, as in the design. A tapped word has the circle and no line. Yellow stays only for
  the voice. A screen reader hears "우산을, from your cards".
- **FR-020**: Above sentence 1: "Words with a red line are from your cards." When a word has no mark in the text: "5 of 6 words are in
  this lesson. Not here: 빌려주세요". This is counted when the lesson opens, so it is also true after an edit. Without any mark, there
  is no such line.
- **FR-021**: For a word with a mark, the note MUST show the state of its card, also when the ending is different: "In your deck",
  "Saved. Its card comes later." or "You know this word." So "Add to deck" MUST NOT come for 우산을 when the card is 우산. The server
  checks this again when a word is saved.
- **FR-022**: "Undo" for a known word in such a lesson MUST use the word of the card, not the word in the text.

### What changes the marks

| What happens | The line | The note |
|---|---|---|
| The sentence is edited and the word is still there | stays | the same |
| The word is edited away | goes. It comes back when the same word comes back | - |
| The sentence is deleted | goes | - |
| A new sentence is added by hand | has no line | as in every lesson |
| The card is known | stays | "You know this word." and "Undo" |
| The card is deleted (its own sentence was changed) | stays | "Add to deck", without "From your cards" |
| That word is then saved again | stays | the new card belongs to all marks of this card word in this lesson |
| The lesson is deleted | goes with it | the cards stay, with their dates and ratings |

A lesson with cards that were saved from it cannot be deleted, as now.

## Review load

- **New work**: none. The lesson makes no card and changes no date, rating or state. Only a rating does. Its button says "Your review
  dates stay the same."
- **New words in the lesson** become cards only when the learner saves them. Then the limit of 50 new cards of
  [016](../016-waiting-cards/spec.md) counts.
- **After missed days**: nothing waits. The feature only looks back at words that were reviewed.
- **A risk**: a word just rated Hard or Good can be due again after 6 or 10 minutes. When the learner reads it in the lesson first, the
  next rating can be too good. For now this is accepted, because the hard words are the ones that need the sentences.
- **A fault from before, not part of this work**: a card rated Good comes back after 10 minutes every time, also the fifth time. Sona
  does not remember the learning step. This makes the risk above bigger. Fix it first, in its own change.

## Data

One migration with two new tables. Nothing in the old tables changes. The number is the next free one, now 014.

| Table | One row for | Columns |
|---|---|---|
| `lesson_card_words` | each card word that was asked, also a missing one | lesson, position, card word, card. The card becomes empty when it is deleted |
| `lesson_card_marks` | each word in the text that belongs to a card | sentence, word in the text, lesson, position. One word in a sentence belongs to one card |

- Rows go away with their sentence or lesson. The database does this itself, also under the version before.
- The mark holds the word, not its place in the sentence. So an edit needs no extra code. When the same word stands twice in one
  sentence, both get the line.
- The state of FR-013 is one row in `settings`, key `cards.lesson`: making, ready or failed, the time, the reason, and the lesson.
- **Where it comes from**: the lesson is a normal "Generated" lesson. Its source says "from your cards" and names the card words.
- **Name**: "My words, 26 December". Two on one day show their time in the Library, as now.

**Way back**: the version before ignores the new tables and the new row. It shows the lesson without lines. There, 우산을 can get a
second card again.

**Tried on 2026-12-26**, with the build of today, the two tables, and invented words in an empty database in memory: it opened the
lesson, rated the card, edited and deleted a sentence, deleted the card, and deleted the lesson. The rows did what the table above says,
and the database check was good. Not tried yet: a copy of the real data.

## Calls

| Call | |
|---|---|
| `content/getCardWords` | new: up to 6 words with meaning and last rating, the number of reviewed words, and the number due |
| `content/startCardLesson` | new: `{ reviewCardIds }`, 3 to 6. Answers at once with the state |
| `content/getCardLesson`, `content/closeCardLesson` | new: the state, and "Close" for a failure |
| `reading/getReadingSession` | also gives the card words and marks of the lesson |
| `reading/getWordStudyStatus` | also takes the sentence, not required. The answer names the word of the card |
| `reading/addToDeck` | the same form. It looks at the marks first |

The page has the address `/library/add/cards`. The server gets it in its list too.

## Without the outside services

- **Claude does not answer, no key, no credit, or the limit**: nothing is saved, and the normal reason stands above the button. Reading,
  review and all saved lessons work.
- **No voice**: the lesson is there to read, and each sentence can get its sound later, as now.
- **Desktop app**: it gets the same calls and must build. It has no key, so it says so.

## Cost

**A lesson costs about $0.02, or $0.04 with a second try.** Measured on 2026-12-26 with five paid runs of the same 3 invented
lessons (4 in the last run), about $0.445 together.

| Run | Saved | All words marked | Second try | Paid |
|---|---|---|---|---|
| 1 | 2 of 3 | 1 of 3 | 3 of 3 | $0.117 |
| 2, the same code, to see why | 3 of 3 | 3 of 3 | 1 of 3 | $0.080 |
| 3, after the fix | 3 of 3 | 3 of 3 | 1 of 3 | $0.077 |
| 4, with a card word in every sentence | 3 of 3 | 3 of 3 | 0 of 3 | $0.063 |
| 5, with different forms | 4 of 4 | 4 of 4 | 1 of 4 | $0.108 |

Run 2 showed two causes. Claude gave a word the number of another card, so the check refused the mark. And one strange sentence refused a
whole lesson, but the second try did not hear why. Now Claude copies the card word (no numbers), and the second try gets the problems.

Run 4 came after the owner's first real lesson, which had a sentence without a marked word. In run 3, 5 of the 30 sentences had none. In
run 4, all 30 had one.

Run 5 came after the owner asked for other forms of the card word. In the same 3 lessons, 12 of the 15 card words came in more than one
form. In run 4 it was 6 of 15. The fourth lesson has cards with a particle: 저는 came back as 저도, and 우유를 as 우유도.

| | |
|---|---|
| Price of Claude Sonnet 5.6 | $2 for 1 million tokens in, $10 out (checked 2026-12-25) |
| Measured in [Phase 10](../010-voice-and-ai/research.md) | about $0.004 for one answer, but most of those were short |
| Estimate before the test | $0.01 to $0.02 for 2 requests |
| Measured for 2 requests | $0.0142 to $0.0238, in 7 to 13 seconds |
| Measured for 4 requests | $0.0312 to $0.0447, in 16 to 24 seconds |
| The most it can be | about $0.18: 4 requests that all reach their longest answer (6,000 + 2,000 + 6,000 + 2,000 tokens) |
| Voice | free: a few hundred of the 500,000 characters a month |
| Sona's own limit | 2 to 4 of the 100 paid requests in an hour, and 1 more for each sentence that is played for the first time |

## Decisions

- **The last round first, then Hard first.** The plan said Hard first. But then a round of easy words could give a lesson with other
  words, under a button that says "these words".
- **The server makes the lesson by itself.** Rejected: one long request, as for a topic. When the learner leaves, nobody hears why it
  failed. It is no new program and no new package, only work that goes on in the same server.
- **Claude's link between word and card is saved with the lesson.** Rejected: cut off endings with code, because Korean words change
  too much. Rejected: add a dictionary form to all cards, because that is a paid request for each card and a bigger change. So in all
  other lessons 우산을 can still get its own card, as now.
- **A wrong link has no button.** The learner can only edit the sentence. The second request should keep this rare.

## Drawn after the yes

The two messages in the Library (FR-016, FR-017), and the end of a round when the last lesson is finished. `DESIGN.md` describes them.

## Checks

1. Tests first, and they fail. They cover each requirement and each row of "What changes the marks", with a pretend Claude.
2. **[YES]** The prompt with the real Claude: 3 invented lessons, at most $0.50. The owner reads the sentences, and the cost is noted.
3. All tests, the type check, the builds, and the container test, because a server file changes.
4. By hand in Edge with invented lessons: from a round to the lesson, leave the page and let it fail, close the tab, tap a marked word,
   edit, delete. On both papers, at 390, 768 and 1440 px, compared with the images.
5. On a copy of a backup: the migration runs, all old rows stay the same, and the version before opens the data. Then delete the copy.
6. **[YES]** Commit. **[YES]** Deploy.
