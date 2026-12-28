# Feature Specification: The Sound of One Word

**Created**: 2026-12-28 | **Status**: Live since 2026-12-28. The lines have this voice too since [One Voice](../030-line-voice/spec.md), which changes C, FR-008 and FR-011

**Input**: the owner listens to one word in the word note to learn how to pronounce it, and the sound is not good enough: "that really annoys me, in the part where
it is important for me to pronounce a certain word". A small fix without a phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | Which voice speaks one word? | **Hyunsu HD, 25% slower, made three times. Sona keeps the cleanest one.** *Chosen by ear on 2026-12-28* | |
| B | What if all three are rough? | **Nothing now. It is a known limit.** We add a button when it happens in real use | A small "Make it again" in the word note |
| C | An English word, such as "coffee"? | **As today**: the English voice, 25% slower | |

## The problem

- Azure makes the clip of today at normal speed and stretches it. The last sound of words such as 떠올릴 is weak at every speed of this voice.
- The HD voice is better, but it speaks differently each time. Some clips are rough, and the loudness of the same word changes by up to 5 dB.

**Measured** with real requests for invented and common words:

- Three requests at the same time are ready after 0.5 to 0.8 s. One request takes 0.4 to 0.7 s.
- The measure of the listening page, written again in TypeScript, picks the same clip for 6 of 6 words. It needs about 0.06 s for three clips.

## Requirements

- **FR-001**: Listen in the word note MUST play the word in the voice `ko-KR-Hyunsu:DragonHDLatestNeural` at -25%.
- **FR-002**: For a new word, Sona MUST ask for three clips at the same time, measure how clean each one is, and keep only the cleanest.
- **FR-003**: The kept clip MUST have the loudness of the sentences (-20 dB), without cutting the peaks, and 0.25 s of silence at the start. Bluetooth headphones can lose
  the start of a word without it.
- **FR-004**: The kept clip MUST be saved and MUST be the same at each play. A clip of a word from before MUST NOT play any more, and MUST NOT be deleted.
- **FR-005**: Lines come before words. The second and the third request MUST go out only when less than 14 of the 20 requests of this minute are used.
- **FR-006**: When only one or two clips come, the cleanest of them MUST play. Sona MUST make this word again at a later Listen, when there is room for three. When that
  does not work, the saved one plays.
- **FR-007**: When no clip comes, the word note MUST show the same reasons as today.
- **FR-008**: After the first clip, Sona MUST wait at most 3 s for the others.
- **FR-009**: One new word MUST count as one paid request, not three. The limit is there against a bill, and the free key cannot make one. With three, a lesson could reach the
  limit of 100 in an hour after 25 new words, because the meaning of a new word is one request too.
- **FR-010**: Two taps, or two devices, MUST make one group of requests for the same word.
- **FR-011**: Sentences MUST stay as they are: the voice, "Slow", the saved clips, review, Today and "Listen and build".

## Decisions

- **The three clips come as WAV, and Sona saves an MP3.** WAV can be measured directly. A saved WAV would break the nightly backup after a way back: the version before knows
  only MP3 files, and stops when a clip is missing.
- **One new package: `@breezystack/lamejs`.** It makes the MP3 (96 kbit, as today), in about 0.05 s. It has no other packages and uses no network. The license is LGPL-3.0.
  Rejected: `ffmpeg` on the server, because it is one more program to install and update.
- **A new voice name in `speech_clips`**, so no migration: `ko-KR-Hyunsu:DragonHDLatestNeural rate-25% best of 3`, and `... best of fewer` for FR-006.
- **The way back is the version before.** It finds its own clips of words by their old name.

- **To make a word again, all three places must be free at once.** Otherwise it would use requests and play the same clip as before.

## Known limits

- The measure hears noise and rough sound. It does not hear a wrong pronunciation. In the test, Azure's speech recognition understood each word.
- The first Listen of each word makes a new clip, also for words that had one.

## Not in this fix

Hyphens in the Latin letters. They are the next small fix.

## Tests, written first, and they must fail

1. **The request**: the HD voice at -25%, three times. The request for a sentence stays the same, letter for letter.
2. **The choice**: the cleanest of three made-up sounds wins. Loudness, peaks and the silence at the start are right, and the result is an MP3.
3. **The clips**: a word clip from before does not play and stays. A sentence of one word keeps its own clip. An English word stays as today.
4. **The failures**: one, two and all three fail. One never answers. The minute is almost full.
5. **Made again**: a clip from fewer than three is made again later, and plays when that fails.
6. **The limits**: one paid request for a word, one group for two taps.

## Checks by hand

- Edge, on phone and computer width, with invented lines: a new word, a saved word, an English word, and no connection.
- All tests, the type check, the builds and the container test. `DESIGN.md` and FR-006 of `specs/013-line-and-word` get the new rule.
- After the deploy, the owner listens on the Mac and on the phone.

**Done on 2026-12-28**: 1,719 tests, the type check, the builds and 95 container checks pass. In Edge, a new word plays 0.9 to 1.2 s after the tap. The very first one
after a start of Sona needed 2.8 s. A saved word plays at once.

## Steps with their own yes

1. **[YES]** This spec, with choices B and C. Then the tests and the code. *Yes on 2026-12-28*
2. **[YES]** The commit. The push follows it
3. **[YES]** The deploy
