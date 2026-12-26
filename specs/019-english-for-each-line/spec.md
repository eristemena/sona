# Feature Specification: English for Each Line

**Created**: 2026-12-26 | **Status**: Built on 2026-12-26, checks 1 to 6 are done. The owner read the English of the paid test and said it is good. Live since 2026-12-26, 16:10.

## Why

A learner who does not understand a line must open a word first. The English of the line stands at the bottom of the word note.

No lesson has its own English. It comes with the answer for a tapped word, and each word asks Claude again. So 54 of the 135 different
lines that were looked up have two or more different English texts.

**The result**: one tap on "English" in the audio bar, or the key E, shows the English of the current line. The voice ends the line and
waits. Play goes on, and the English goes away.

## Decided by the owner (2026-12-26)

- The English is made at the first tap in a lesson, for the whole lesson at once, and saved. Not when a lesson is added.
- On a phone, the full word "English" stands in the place of "Slow". The speed moves to the three dots at the top, between Squares and
  Edit lesson. From 641 px both stand on the bar.
- It hides again when the next line starts. There is no setting to keep it open.

## Eight more cases, decided with the yes to this spec (2026-12-26)

| | Case | Decision |
|---|---|---|
| 1 | The last line of a lesson. Play does not go on to a next line there | Show the English alone |
| 2 | The English is closed, or a word is tapped, while the voice still says the line | The voice does not wait any more. Go on works as normal |
| 3 | The voice is paused, or was not started | Show the English alone |
| 4 | The English is closed when the voice waits already | The voice stays quiet. Play goes on to the next line. Nothing starts by itself |
| 5 | The learner wants to hear the line again while the voice waits | "Previous" says this line again. A second press goes to the line before. Without this, a phone has no button for it |
| 6 | Claude gives no answer, with Go on | The voice waits too, or the reason is gone before it is read. The drawing shows it this way |
| 7 | A very long lesson. A film can have 800 lines, and Sona has no limit for that | One tap makes at most 120 lines, from the current part on. A later tap makes more. All 16 lessons of today have 61 lines or less, so there it is always the whole lesson |
| 8 | An English text is wrong | "Clear" at "Saved word answers" in Settings also clears the English of the lines. Then it is made again at the next tap, and paid again |

## Words

- **Current line**: the dark line, with the red number. The button is always for this line, also when a word of another line is open.
- **Line without Korean**: a line without any Korean letter, by the same rule as the squares (`hasKorean`).
- **Part**: the lines that go to Claude in one request.
- **To wait**: the voice said the line to its end, and stops there although Go on is chosen.

## Requirements

### The button and the note

- **FR-001**: "English" in the audio bar and the key E MUST open the English of the current line, and close it again. X and Esc close
  it too.
- **FR-002**: The English MUST stand in the place of the word note. A tap on a word replaces it, and "English" replaces the word.
- **FR-003**: It MUST close when another line becomes the current one, by the voice or by a tap.
- **FR-004**: On a phone, the speed MUST stand in the three dots. It is the same setting, and the menu stays open after a tap on it.
- **FR-005**: On a phone and a tablet, the current line MUST be visible above the sheet when the English opens.
- **FR-006**: A line without Korean MUST say "This line has no Korean." Claude is not asked, and the voice does not wait.

### The voice

- **FR-007**: A tap on "English" MUST NOT cut the line that the voice says.
- **FR-008**: With Go on, an open English note MUST make the voice wait at the end of the line. That is also so while Claude writes, and
  with a reason in the note. The next Play goes to the next line.
- **FR-009**: The voice MUST NOT wait when the note is closed before the end of the line, or replaced by a word.
- **FR-010**: Stop and Repeat MUST work as now. With Repeat, the line plays again and the English stays.
- **FR-011**: The last line MUST end as now: "finished", and Play starts at line 1.
- **FR-012**: While the voice waits, "Previous" MUST say this line again.

### Making the English

- **FR-013**: The first tap in a lesson MUST make the English of all its lines with Korean. One tap sends at most 3 requests, together
  at most 120 lines, and fewer when the lines are very long.
- **FR-014**: Only lines without a good saved English are written, and only those are paid for.
- **FR-015**: A saved line MUST show at once, without a request and without a key.
- **FR-016**: Two taps, or two open pages, MUST NOT pay twice for the same line.
- **FR-017**: Claude MUST go on when the note is closed, a word is tapped or the page is closed. The next tap shows the English.
- **FR-018**: A line with a missing, double or wrong answer MUST NOT be saved. The good lines of the same answer are saved.
- **FR-019**: Each request MUST count for the limit of 100 in an hour and 300 in a day. No request is repeated by itself.
- **FR-020**: Without a key, at the limit or without an answer, the note MUST say why. The lesson, the voice and saved English work.

### One text for each line, and safe data

- **FR-021**: The word note MUST show the saved English of the line when there is one. Else it shows the text that came with the word,
  as now.
- **FR-022**: No existing card and no due date may change.
- **FR-023**: An English text MUST NOT show for a line whose Korean changed.
- **FR-024**: The update itself MUST NOT change old rows, and the version before MUST open the data.

## What the note says

Sizes, colours and places are in the design guide: "Planned, not built: English for each line" and its pictures. The texts:

| State | Text under "English" |
|---|---|
| The voice says the line, or its audio still loads, with Go on | The English, and "The voice stops after this line." |
| The voice waits, with Go on | The English, and "The voice waits here. Play goes on to the next line." |
| Stop or Repeat, a paused or silent voice, or the last line | The English alone |
| Claude writes | Two grey lines, "Claude writes the English of this lesson." and "This takes some seconds, only the first time." |
| No answer | The reason in red, "The lesson and the voice still work." and "Try again" |
| A line without Korean | "This line has no Korean." |

- The text follows the voice. When the learner pauses, the second text goes away. After Play it comes back.
- An answer that comes in less than 500 ms shows no grey lines.
- The empty note on a computer says "Click a word to see what it means." and "Press E to see the line in English."
- Settings, the question at "Clear": "Sona asks the AI again for each word, and for the English of each lesson. Your cards and lessons
  stay."

## Data

One new table, in the migration `015_content_library_v4.sql`:

```sql
CREATE TABLE line_english (
  block_id TEXT PRIMARY KEY NOT NULL REFERENCES content_blocks(id) ON DELETE CASCADE,
  -- The text that this English was made from. After an edit it is another one, and then the English does not count.
  korean TEXT NOT NULL,
  english TEXT NOT NULL,
  model_id TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
```

A row belongs to one line of one lesson. Its Korean is saved with it, so its source is always clear.

| What happens | The English |
|---|---|
| A line is edited | The Korean is not the same any more, so the row does not count. The next tap makes only this line, and replaces the row |
| The edit is taken back before that tap | The old row counts again. Nothing is paid |
| A line is added | It has no row. The next tap on it makes it. The other lines stay |
| A line moves, or the title or level changes | No change |
| A line or the lesson is deleted | The row goes away with it |
| The line is edited or deleted while Claude writes | Just before saving, Sona compares the Korean. The answer for that line is thrown away |

- **It does not get old.** Word answers are made again after a time. This text stays until the Korean changes or the learner clears it.
- **Old data stays safe.** The migration only adds an empty table. The English behind saved words is not copied, because it is often
  not the same for one line.
- **Way back.** The version before does not know the table and opens the data. It switches on the same foreign keys, so its deletes
  also clean this table. It edits a line without a change here, and that is safe because of the saved Korean.
- A backup counts the rows of every table by itself.

**The name of the migration is important.** Sona runs only files with a known word in the name, such as `content_library`. A file
`015_line_english.sql` would be skipped without an error.

## One text for each line

- Reading gets the saved English together with the lines of the lesson. It stays hidden until a tap.
- The word note takes the saved English of its line. When there is none yet, it shows the text that came with the word.
- The text of an open word note does not change. When the English comes in that moment, the note shows it the next time.
- "Add to deck" saves the sentence text that the note shows, as now. So a new card gets the same English as the line. Cards that exist
  already keep their text, also when it is another one.

## The request

**The call** `reading/ensureLineEnglish` gets the id of the current line. It gives back the saved English of the whole lesson, each with
its line and its Korean. The page takes only lines with the same Korean as on the screen.

1. The line has a saved English: the answer comes at once.
2. The line is being written now: the call waits for that request, and sends no new one. The server keeps this list in its memory.
3. Else Sona takes all lines of the lesson that have Korean, no saved English, and are not being written now.

**Parts.** A part has at most 40 lines and at most 1,500 Korean letters. One tap starts at most 3 parts: first the part with the current
line, then the parts after it, then from the start. They run at the same time. Each part is saved when it is ready, and the call answers
when the part with the current line is ready.

- **Time**: the call waits for one request only, so at most 60 seconds. nginx waits 150.
- **Longest answer**: 6,000 tokens. A full part needs about 2,000, so there is room for thinking.
- **One very long line**: a line with more than 1,500 Korean letters goes alone in its own part. A paragraph without a full stop can be
  such a line. When its English does not fit in 6,000 tokens, about 10,000 Korean letters, the note says "Claude could not give a good
  answer. Try again." Each try is paid, so the way out is to cut the line in Edit lesson. The longest line of today has 51 letters.
- **Meaning**: Claude sees all lines of the part, so it knows who speaks and what "it" is. It also gets up to 10 lines before and after
  each line it must write, marked as "only to read". So one changed line is not written blind.
- Lines without Korean are not sent.

**The form of the answer**: `{ lines: [{ number, firstWord, english }] }`. The form cannot ask for an exact count of lines, so Sona
checks the answer. `firstWord` is the first word of the Korean line, copied by Claude. Signs such as quotes do not count. It is there
because Claude gave a wrong number now and then in [017](../017-lesson-from-cards/spec.md).

| In the answer | What Sona does |
|---|---|
| A number is missing | That line is not saved |
| A number comes twice | None of the two is saved |
| A number that was not asked | Thrown away |
| The first word is not the one of this line | Not saved. This finds an answer that moved up or down by one line |
| No English letter in the text | Not saved |
| No good line, a cut answer, or another form | Nothing is saved |

- The current line is good, others are not: the note shows the English, and says nothing about the others. A tap on such a line later
  asks for the lines that are missing.
- The current line is not good: "Claude could not give a good answer. Try again." The good lines are saved. "Try again" asks only for the
  missing ones.
- **What the check cannot find**: two lines next to each other with the same first word, changed with each other. The saved lessons
  have 4 such pairs, so the paid test has one too.

## Cost

Claude Sonnet 5.6: $2 for a million tokens in, $10 out. **This is the estimate from before the code.** The measured cost is under Results. The line lengths come from the saved
lessons: 14 Korean letters and 36 English letters for a line.

| | Tokens in | Tokens out | Cost |
|---|---|---|---|
| Each line | 25 | 35 | $0.0004 |
| Each request: the task, and up to 500 tokens of thinking | 400 | 0 to 500 | $0.001 to $0.006 |

| Lesson | Requests | Estimate |
|---|---|---|
| 10 lines | 1 | about $0.005 to $0.01 |
| 30 lines | 1 | about $0.013 to $0.018 |
| The longest of today, 61 lines | 2 | about $0.03 to $0.04 |
| All 16 lessons of today, 311 lines with Korean | 17 | about $0.15 to $0.25, once |
| The most that one request can cost | 1 | about $0.07, with an answer of 6,000 tokens |
| The most that one tap can cost | 3 | about $0.21 |

- A lesson where nobody taps costs nothing, and a saved line costs nothing again.
- **Time**: about 5 to 15 seconds for the first tap, compared with the times measured in 017. Measured: 3 to 9 seconds, see Results.
- When the server stops while Claude writes, that answer is lost and the next tap pays again.

## When it does not work

| Reason | Text of the server, as now |
|---|---|
| No key | "Sona has no key for Claude yet." |
| The limit | "You reached the limit for new AI and audio requests. Try again in 23 minutes." |
| No answer in 60 seconds, or no connection | "Claude does not answer. Try again later." |
| A bad answer | "Claude could not give a good answer. Try again." |
| Sona itself does not answer | "Sona cannot reach the server. Check that it is running." |
| Any other error | "The English could not be made." |
| The Korean of this line was changed on another page. New with the code | "This line was changed. Reload the page." |

"Try again" stands under each of them. Only a changed line has "Reload": this page keeps the old Korean, so a new
request cannot help. The page does not ask again for that line. When only a second or third part fails, the note says nothing. A tap on one of those lines asks
again.

## The voice

- **A new state in the player.** Today, Play after a stopped line says the same line again. Here it must go to the next line. So the
  player needs one more state, "waits".
- In that state the button is Play, nothing in the text is yellow, and the square of the line is full.
- When the learner changes Go on to Stop or Repeat while the voice waits, the second text goes away and Play says this line again.
- Another speed while the voice waits starts nothing.
- After a reload, the lesson opens at the same line and does not play. The English is closed.
- The audio of the next line is still made ahead with Go on, as now. So Play has no extra wait.
- A page that nobody sees waits too.

## Accessibility

- The button is an on and off button (`aria-pressed`) with the name "English of this line". The note has the same name.
- The English, the second text and the reasons are read by the screen reader, without a move of the focus (`aria-live`).
- Focus stays on the button or on the word. When the focus was in the note and the note closes, it goes to the button.
- **The key E** works also when a button or a word has the focus. It does nothing while the learner types, in a question, with Ctrl, Cmd
  or Alt, or when it is held down. With a Korean keyboard the same key gives ㄷ, and that MUST work too.
- Every touch area is at least 44 × 44 px. With `prefers-reduced-motion`, the sheet does not slide.

## What did not fit

| Found in the plan, the design or the code | Recommendation |
|---|---|
| "The whole lesson at once" has no limit for a very long lesson | Point 7: 120 lines for one tap |
| The design says "less than 4 px for each square: one normal bar". The code only counts: more than 80 squares | Measure the free width. At 641 px only about 90 px are left, so 30 squares do not fit |
| The code scrolls only a tapped word above the sheet | Do the same for the current line (FR-005) |
| `hasKorean` is only in the page. The server needs the same rule | Move it to `packages/domain` |
| `DESIGN.md` in the repo does not have this part, and says that a phone has the speed on the bar | Change it together with the code |

## Constitution

- **Data**: one new table on the learner's server. Only the lines of the lesson go to Claude, as for a word today. Nothing goes to
  another service.
- **Source**: each row belongs to its line and keeps the Korean it was made from.
- **Correction**: "Clear" makes all texts new. One single text cannot be edited. No request for that yet.
- **Review load**: none. No card, no due date and no round changes.
- **Reading and listening**: the voice ends the line, so the learner hears it before or with the English. No audio is needed for it.
- **Without outside services**: saved English shows without a key and without Claude.
- **New libraries, services or background programs**: none.
- **Desktop app**: it gets the same call and must build. It has no key, so it says so.

## Decisions

- **The Korean stands in the row, not a sign that the line changed.** The version before can edit a line and would not set that sign.
- **Parts at the same time, not one after the other.** Rejected: one after the other. The third part could then need 180 seconds, more
  than nginx waits.
- **The call waits for the answer.** Rejected: ask again every 2 seconds, as in 017. That needs a saved state. Here one request is
  enough.
- **No second try by itself.** Rejected, because each try is paid. "Try again" is one tap.
- **No new text from the words.** Rejected: use the English behind saved words. It is often different for one line, and most lines have
  none.
- **The word answer still has its own sentence text.** It is needed for a line without saved English.

## Checks

1. Tests first, and they fail: `line-english-making.test.ts` (FR-006, FR-013 to FR-020), `line-english-data.test.ts` (FR-022 to FR-024),
   `line-english-page.test.tsx` (FR-001 to FR-006, FR-021) and `line-english-voice.test.tsx` (FR-007 to FR-012), all in
   `tests/integration`. A pretend Claude leaves out a line, gives one twice, moves all by one, stops in the middle and does not answer.
   One lesson has a line of more than 1,500 letters.
2. All tests, the type check, the builds and the container test, because a server file changes.
3. By hand in the browser, with invented lessons and a pretend Claude, at 1440, 768 and 390 px, light and dark. Also 641 px with 30 lines,
   and 320 px. Go through all states of the note, with Go on, Stop and Repeat. The keys E and ㄷ, Esc, and the focus.
4. On a copy of a backup: the update adds one empty table, and all other rows stay the same. Then edit a line, delete a line and delete a
   lesson. The version before opens that copy, edits and deletes. Then delete the copy.
5. From import to review, by hand: paste a text, tap "English", save a word, and see its card in Review with the same English.
6. **[YES]** The paid test: `scripts/try-line-english.ts` with invented lessons of 10, 30 and 60 lines, and one changed line. Two neighbour
   lines start with the same word. That is 5
   requests, about $0.06 to $0.10. **It costs at most $0.30**: the script does not send a request that could go over it. The owner reads the
   English. The real cost and time go into this spec.
7. **[YES]** Commit.
8. **[YES]** Deploy. It makes a backup first, and tries the new and the old version on a copy of the data.
9. **[YES]** The first tap on the live site. It is a paid request, about $0.02.

The code itself (steps 1 to 5) also needs its own **[YES]** before it starts. The owner gave it on 2026-12-26.

## Results (2026-12-26)

| Check | Result |
|---|---|
| 1. Tests first | 58 new tests failed before the code. Now all pass |
| 2. All tests, type check, builds | 889 tests pass. The type check and the builds of the server, the page and the desktop app pass |
| 2. Container test | 94 good, 0 wrong |
| 3. Browser, invented lessons, pretend Claude and voice | 1432 px, and frames of 768, 641, 390 and 320 px. Dark, and light at 768 and 390 px. All states of the note, with Go on, Stop and Repeat. E, ㄷ, Esc and the focus. No error in the console |
| 4. Copy of a backup | Only an empty table is new, and all old rows are the same. The version before opens it, edits a line, deletes a line and a lesson. After that the new version shows no old English for the edited line. The copy is deleted |
| 4. Requests for the 16 lessons of today, with a pretend Claude | 17 requests for 311 lines, as estimated. At most 2 for one lesson |
| 5. From import to review | The card in Review has the same English as the line |

**The paid test (step 6)**: 5 requests, about $0.053 together. The cost is counted from the tokens that Claude reports.

| Invented lesson | Requests | Tokens in | Tokens out | Cost | The current line shows after |
|---|---|---|---|---|---|
| 10 lines, one without Korean | 1 | 774 | 351 | $0.005 | 2.7 s |
| 30 lines | 1 | 1,228 | 1,123 | $0.014 | 6.5 s |
| 60 lines | 2 | 3,211 | 2,562 | $0.032 | 9.1 s |
| One changed line in the lesson of 10 | 1 | 795 | 45 | $0.002 | 1.1 s |

- All 99 lines with Korean got English, and the changed line too. The check threw nothing away. The line without Korean was not sent.
- The two neighbour lines with the same first word are not mixed up.
- That is about $0.0005 for a line, so about $0.16 for the 311 lines of today.
- **Not checked**: a real phone, a real Korean keyboard and a screen reader.
- **Fixed after the first commit**: "Reload" for a changed line. And the row at the top of the page with a long lesson name: from
  641 px, "Edit" was cut. Now only the name gets shorter. Checked at 320, 390, 641, 768, 1000 and 1200 px.

## Checked before this spec

- The numbers of lessons, lines and letters come from a copy of the backup of 2026-12-26, 14:41. The copy is deleted.
- The price and the rules for the form of an answer were read on the pages of Anthropic on 2026-12-26.
- No request was paid.
