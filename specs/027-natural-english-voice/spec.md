# Feature Specification: Natural English Voice

**Created**: 2026-12-27 | **Status**: Done. Live since 2026-12-27, and the owner says that it sounds good. Part 1 is replaced by [One Voice](../030-line-voice/spec.md) on 2026-12-28: one voice speaks both languages

**Input**: the owner played an English line and wrote: "ok when play it, it sounds weird, it should just speak a natural English". Then, about lines with Korean and
English: "This also a problem, both in putting in the box and pronounce them". A small fix without a phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | Which voice speaks the English? | **Hyunsu for the Korean, Hyunsu Multilingual for the English, with a short pause.** *Chosen by ear on 2026-12-27* | |
| B | "TV" and "OK" inside a Korean line? | **The Korean way, as today.** *Chosen with the yes to this spec.* A line with both would change the voice three times, with a pause each time | The English voice |
| C | How do English words stand in the squares? | **Each English word stands whole in one box.** *Chosen from drawings on 2026-12-27* | |

No saved line has a word like "TV" or "OK" now. B is for lessons to come.

# Part 1: the voice

## The problem

Sona sends each line to `ko-KR-HyunsuNeural`. This voice knows only Korean, so it reads English words with Korean sounds.

**The numbers**, in a copy of the backup of 2026-12-27, 17:43. The copy is deleted, and no text was read out:

| | Number |
|---|---|
| Sentences in lessons and cards | 340 |
| With English | 25: 12 only in English, 13 with Korean too |
| English parts in one mixed line | never more than 1 |
| With "TV" or "OK", a number beside English, or a Korean particle on an English word | 0 |

**Measured** with 68 clips of invented lines:

- The multilingual voice works in the region `southeastasia` and gives a time for every word.
  *Later, with the real lines: 2 of the first 18 clips had one word without a time, see "After the deploy".*
- A change of voice adds a pause of about 0.6 s. Without the silence of the service it is 0.2 to 0.35 s at Normal.
- The yellow word is right with the code of today: each sound after a pause starts at the start of a word.
- **Not known**: whether this voice counts in the free 500,000 characters a month. The docs do not say it. A key of the free tier cannot make a bill.

## What counts as English

An English part starts at a word in Latin letters and goes on until the next Korean letter. These rules decide the special cases:

| Case | Voice |
|---|---|
| A word with a small letter: "coffee", "mm", "K-pop", a name like "Tom" | English |
| **One word alone with 1 to 3 capitals: "TV", "OK", "DVD"** | Korean, as today |
| The same word beside other English words: "OK, see you" | English |
| A longer word in capitals: "LOVE" | English |
| A word that has a digit at the start, or only capitals and digits: "5km", "3D", "MP3" | Korean, as today |
| A number between or after English words: "at 7 tonight" | English |
| A number that touches a Korean letter: "7시" | Korean, as today |
| An English word with a Korean particle: "coffee를" | "coffee" English, "를" Korean |
| Spaces and signs | They stay with the word before. An opening quote or bracket goes with the word after |

The same rules are used for one tapped word. A line without any English part is not touched.

## Requirements

- **FR-001**: The English parts of a line MUST be spoken by `ko-KR-HyunsuMultilingualNeural` as English, and the rest by `ko-KR-HyunsuNeural`. It is one request
  and one clip.
- **FR-002**: At a change of voice, the silence that the service adds MUST be off on both sides.
- **FR-003**: Slow MUST be the same for both voices: 0.75 of the normal speed, spoken by the service.
- **FR-004**: This MUST be the same everywhere: in a lesson, for a tapped word, in review, on Today and in "Listen and build".
- **FR-005**: For a line without English, the request to the service, the name of the clip and the saved clip MUST stay the same, letter for letter.
- **FR-006**: A line with English MUST NOT play a clip from before when the new clip can be made. This is for the clips of all three voices from before.
- **FR-007**: When the new clip cannot be made, the line MUST still play: first with a clip from before. When there is none, and only the new voice fails, Sona makes a
  clip with the voice of today.
- **FR-008**: After such a failure, Sona MUST try the new voice again, but not in the first 10 minutes. So a broken voice does not make each play slow.
- **FR-009**: Each word MUST have its time, also at a change of voice, and with signs such as `&` and `<` in the text.
- **FR-010**: No clip from before may be deleted or changed.

## Decisions

- **The name of a clip gets the text as an input.** Today `voiceAt(speed)` knows only the speed. A line with English gets its own name with both voices in it. So the
  25 lines need new clips, and all others find their clips as before.
- **The rule for English is one function in `packages/domain`.** The voice and the squares can both use it.
- **The way back is the version before.** It finds its clips by their old names. No change of the database.

## When the new clips are made

- **By itself: at the first play.** The first play of such a line waits a moment, as for a new line. A deploy makes no clips.
- **Advice: run `sona-admin renew-clips` one time after the deploy.** Then nobody waits. It makes 50 clips, slow and normal for 25 lines, with about 6,700
  characters. That is 1.3% of the free amount of a month, and takes about 4 minutes. It needs its own yes.
- Today this command looks only at lines with a clip of the two voices before Hyunsu. It MUST also find the lines with English that have a clip of the voice of today.
- A tapped English word gets its new clip at the next tap.

# Part 2: the squares

## The problem

In a line with Korean, small English letters stand two in one square, so a word is cut in pieces: "coffee" is "co | ff | ee". This is in 13 lines now.

## Requirements

- **FR-011**: A word with a small English letter MUST stand whole in one box: "coffee", "K-pop", "5km". The box has the line of the squares, and no lines inside. The
  letters have 62% of the square and stand in the middle.
- **FR-012**: A box MUST be as wide as a full number of squares: the width of the word and 24% of a square of free room, up to the next whole square. "mm" and "coffee"
  need 2, "strawberry" needs 4. The number is the same on the phone and on the computer.
- **FR-013**: A word MUST go to the next row whole. Only a word that is longer than a full row breaks, two letters in one square as today.
- **FR-014**: A sign and a Korean particle MUST have their own square: "coffee | 를", "beautiful | !". One empty square stands between two words.
- **FR-015**: Words with only capitals and digits MUST stay in squares: "T | V", "3 | D", "20 | 26". A digit that stands alone in its square is large, like a capital.
- **FR-016**: The yellow, the red circle and the line under a word from the cards MUST cover the box and the squares of the particle. A tap anywhere in the box opens
  the word. A copy gives the normal text.
- **FR-017**: The rule MUST be the same in a lesson, in review, on Today and in "Listen and build".
- **FR-018**: A line without Korean MUST stay a normal line without squares, and a line without small English letters and without a digit that stands alone MUST look
  as today.

## Decisions

- **The width of a word comes from a fixed list with the width of each letter in the font.** So the rows are right at once and do not jump when the font arrives.
  Rejected: to measure the word in the browser, because this waits for the font. A test by hand compares the list with the real font.
- **The voice and the squares do not have the same rule for each word.** "5km" stands in one box but is spoken the Korean way. "LOVE" stands in squares but is spoken
  in English.
- **"coffee를" and "K-pop" are one word each in a new lesson**, as "빵을" is. Before, the word list had "coffee" and "를". So one tap, one yellow and one circle are for
  the whole word. No saved line has such a word (0 of 382), so no saved list changes.
- **"Listen and build" takes a line with English only when its new clip is there.** So these lines are away after the deploy until `renew-clips` has run.

## After the deploy

- **`renew-clips` made 17 clips, not 50.** It takes only sentences that had a clip before. The other lines with English get their clips at the first play.
- **In 2 slow clips the service said no time for one word**: the last Korean word before the English, with a comma after it. The word is spoken: there is 0.7 s of sound
  between its neighbours. Now a word without a time gets the time between its neighbours, when both have one and there are at least 0.12 s for each letter. No new
  clip is needed, because the times of the words are read again at each play.

## Not in this fix

- A category for songs.
- The big squares for one word on a card and on Today.
- Other languages than Korean and English. A word in Latin letters is read as English.

## Tests, written first, and they must fail

1. **The rule for English**: each row of the table above. The parts together are always the same text as the line.
2. **The request**: a Korean line is the same as today, letter for letter. A mixed line has both voices in the right order, at Slow and Normal, with `&`, `<` and quotes.
3. **The clips**: a Korean line keeps its clip. A line with English does not play a clip from before, in a lesson and in review.
4. **The failures**: no connection, no free amount, and a voice that is not there. The line plays, and the new voice is tried again after 10 minutes.
5. **The yellow word**: the times over a change of voice, with a short part such as one particle at the end.
6. **`renew-clips`**: it finds the lines with English, makes no clip two times, and leaves the others.
7. **The squares**: the examples of FR-011 to FR-015, at 10 and 20 squares in a row. A Korean line is the same as today.
8. **The marks**: the yellow, the circle and the line on "coffee를", a tap in the box, and a copy, in all four places.

`DESIGN.md`, "Text squares", gets the new rule in the same change.

## Checks by hand

- Edge, on a restored backup and with invented lines: a lesson, a tapped word, a review card, Today and "Listen and build", at Slow and Normal.
- The squares at 390, 768 and 1440 px, light and dark, beside the drawings.
- All tests, the type check, the builds, and the container test, because the server changes.
- After the deploy, the owner listens on the Mac and on the phone.

## Steps with their own yes

1. **[YES]** This spec, with choice B. Then the tests and the code. *Yes on 2026-12-27: TV and OK stay Korean*
2. **[YES]** The commit. The push follows it
3. **[YES]** The deploy
4. **[YES]** `sona-admin renew-clips` on the server
