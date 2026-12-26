# Proof: After Each Line, and One Word

## On the Mac (2026-12-26)

- 631 tests, type check and builds are good. Container test: 94 good, 0 wrong. `npm audit --omit=dev`: 0 problems.
- New tests: `after-line`, `word-listen` and `word-clips`. Old tests changed for the three choices, and for the round arrow
  that is gone.
- The owner heard five words both ways. That was 5 paid requests, 167 characters. No other paid request was made.
- By hand in Edge, without sound and without keys, with three made-up sentences and their real clips:
  - Repeat played the line three times, with 1.0 s between two times, and asked only for the clip of this line.
  - Listen paused the line at 2.9 s and played only the word. Play stopped the word and went on at 2.9 s.
  - Previous started the same line again after 1.1 s. Stop stopped at the end of the line.
  - A word without a clip showed the reason under the word.
  - The bar, the word note and Settings at 320, 375 or 390, 768, 1200 and 1440 px. Nothing is wider than the page.
- The version before read the saved `"repeat"` as "go on".

## On the real server (2026-12-26, 08:31)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of the
  data, with 14 lessons.
- The number of rows in all tables is the same before and after the deploy, and after the check. No warning in the log.
  Memory: 51 MB.
- At the public address in Edge, without sound, with saves and paid requests blocked in the test tab: the three choices, the
  Listen button and its reason. Repeat played a saved line three times, with 1.0 s between two times.
- The new call answered for a word that does not exist, so no paid request was made.

## A small fix after that (live 2026-12-26, 08:53)

- On a phone and a tablet with an open word note, the 2-second text covered "Add to deck". Now it stands above the note, and a
  tap goes through it. 632 tests are good. In Edge at 320, 390 and 768 px, every button of the note is free while the text shows.
- The owner said yes in the chat. All rows are the same before and after. The page files on the server are the same as on the
  Mac. The phone size was not looked at on the live site itself.
- By then the owner had used Listen: the voice service made 12 word clips, and each has its word.

## Not tested

- A real phone, also with a locked screen, and other browsers than Edge. The desktop app was built, not opened.
