# Feature Specification: One Voice for Lines and Words

**Created**: 2026-12-28 | **Status**: Live since 2026-12-28

**Input**: after [The Sound of One Word](../029-word-sound/spec.md), the owner wrote: "now we have a different voice to read the whole lines and words". Then, after
listening to four lines in both voices: "it's no contest, love B more". A small change without a phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | Which voice reads the lines? | **Hyunsu HD, the voice of the words.** *Chosen by ear on 2026-12-28* | |
| B | Who speaks the English in a line? | **Hyunsu HD speaks everything.** *Chosen by ear on 2026-12-28: "3 is way better"* | The English voice of today, with Hyunsu HD for the Korean |
| C | When are the clips of the saved lines made again? | **All at once after the deploy, with `renew-clips`** | Never by itself: a saved line keeps the voice of today |

## The problem

- Lines and words have two versions of the same speaker, and they do not sound the same.
- The lines use the normal voice since [Slower Voice](../012-slower-voice/spec.md), because the HD voice could not speak slowly then. Now it can.

**The numbers**, in a copy of the backup of 2026-12-28, 06:01. The copy is deleted, and no text was read out:

| | Number |
|---|---|
| Different lines in lessons and cards | 353 |
| Only Korean | 328 |
| Korean with English | 13 |
| Only English | 12 |

**Measured** with invented lines:

- The HD voice gives a time for each word, at Slow and at Normal.
- A slow HD line is 0 to 20% shorter than the same line today. It is about 3 dB less loud.
- One clip takes 1 to 3 s, sometimes 4 s. Today it is about 1 s.
- Azure's speech recognition understood all Korean words. It understood "Only you" at the start of a line only when it listened for English.
- "TV", "OK" and "5km" are still spoken the Korean way.
- After English and a comma, the service gives the next word its time up to 1.2 s too early: the time has the pause in it.

## Requirements

- **FR-001**: Every line and every word, Korean or English, MUST be spoken by `ko-KR-Hyunsu:DragonHDLatestNeural`, Slow at -25% and Normal at the normal speed.
- **FR-002**: This MUST be the same everywhere: in a lesson, in review, on Today, in "Listen and build" and in the test sound of Settings.
- **FR-003**: Sona MUST ask for up to three clips of a line and keep the cleanest, with the loudness and the silence of FR-003 in spec 029. The first request always goes
  out. The others go out only when fewer than 6 of the 20 requests of this minute are used, so that 16 new lines fit in one minute. For a word the number stays 14.
- **FR-004**: After the first clip, a line or a word MUST wait at most 1.5 s for the others. `renew-clips` waits for all.
- **FR-005**: A clip that is chosen from fewer than three MUST play at once at each later play. Only `renew-clips` makes it again.
- **FR-006**: The times of the words MUST move with the silence that Sona puts at the start. A word MUST turn yellow when its sound starts, within 0.1 s. A silence of 0.25 s or more inside the time of one word
  is a pause before that word. The longest stop inside a real word was 0.22 s, in 51 slow clips.
- **FR-007**: A saved line MUST play its clip of today until the new one is there. No line may go silent, and none may wait for a new clip when it has one. Only a clip that
  reads English with Korean sounds waits for a new one, as before.
- **FR-008**: "Listen and build" MUST take a line with a clip of today too. Otherwise it is empty after the deploy.
- **FR-009**: `renew-clips` MUST find the lines with a clip of today, make the slow ones first, and leave places for the learner. It can stop and go on.
- **FR-010**: No clip from before may be deleted or changed, and the version before MUST still open the data and play its own clips.
- **FR-011**: One new line MUST count as one paid request, as today.

## Decisions

- **New names in `speech_clips`**, so no migration. The way back is the version before: it finds its clips by their old names.
- **The code for one word becomes the code for each text.** Lines and words use the same tries, measure and loudness. There is no second copy.

- **One word and a line with only that word have the same clip.**
- **The English voice is gone**, and so is its place in the request. The rules for what is English stay, to know which old clips read English with Korean sounds.

## Known limits

- In a new lesson that plays without a stop, mostly the first two lines have three tries. The others have one, until `renew-clips` runs again.
- The first play of a new line can take 1 to 2 s longer than today. In a lesson, Sona makes the next line while one plays, so this is mostly the first line.
- The measure hears a rough sound. It does not hear a wrong pronunciation.

## Cost

`renew-clips` takes only the lines that have a clip. On 2026-12-28 these were 209 lines, so 418 clips. 4 were there already, and it made the other 414 in 1 hour and 24 minutes,
with three requests each and at most 15 requests a minute. None failed, and Sona kept running. The other lines get the new voice when they play for the first time.

Calculated from the length of the lines, this used about 60,000 of the 500,000 free characters of a month.

## Tests, written first, and they must fail

1. **The request**: a line with Korean, English or both at Slow and Normal, and `&`, `<` and quotes.
2. **The tries**: three, two or one clip; a full minute; a late clip; one group of requests for two devices.
3. **The times**: they move with the added silence, and each word has one.
4. **The clips of today**: they play in a lesson, in review and in "Listen and build" until the new one is there.
5. **`renew-clips`**: which lines, slow first, stop and go on, and a clip from fewer than three is made again.
6. **The words**: the tests of spec 029. Only an English word has the new voice too.

## Checks by hand

- Edge, with invented lines and real clips: a lesson with the yellow word, a review card and "Listen and build", at Slow and Normal, at phone and computer width.
- All tests, the type check, the builds, and the container test with the way back.
- After the deploy, the owner listens on the Mac and on the phone. *Done on 2026-12-28: "Both sound good"*

## Steps with their own yes

1. **[YES]** This spec, with choices B and C. Then the tests and the code. *Yes on 2026-12-28*
2. **[YES]** The commit. The push follows it
3. **[YES]** The deploy
4. **[YES]** `sona-admin renew-clips` on the server
