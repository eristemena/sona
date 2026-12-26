# Proof: Slower Voice

## On the Mac (2026-12-26)

- 608 tests, type check and builds are good. Container test: 94 good, 0 wrong. `npm audit --omit=dev`: 0 problems.
- New tests: `speech-speed`, `lesson-speed` and `sound-starts`. Old tests changed for the new voice name, for Slow and Normal
  in the place of 0.75×, 1× and 1.25×, and for two clips for each sentence.
- The owner heard 9 test clips of made-up sentences (504 characters) and chose 0.75. No other paid request was made.
- By hand in Edge on a restored backup, without sound and without keys. "Normal" was the test clip at 0.80 there:
  - A lesson with the real test clips plays to the end. Each word turns yellow at its sound, also at the start and after a
    comma or a dot.
  - The speed changes while it plays (the sentence starts again) and while it stands (nothing starts).
  - An HD clip plays at 0.75 when slow and at 1 when normal, in a lesson and in review.
  - Settings, the lesson and review show and use the same speed.
  - The audio bar at 320, 390, 768, 1200 and 1440 px. FR-009 at 1440, 1280, 768 and 390 px.
- `renew-clips` on a copy with a pretend voice service: 139 sentences, 278 clips. Stopped after 20, then went on with the
  other 258. A third run made no request. No old row and no old file changed.
- The version before opened the data after that, played the HD clips and used its three speeds. Then the new one again, also
  with a page of the version before still open.
- No key, server name or real sentence in the changed files.

## On the real server (2026-12-26, 06:48)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of the
  data, with 14 lessons.
- The number of rows in all tables is the same before and after the deploy. All 146 HD clips are there.
- At the public address in Edge: Today, Settings, the Library and one lesson. The speed is Slow. No error in the log.
  Memory: 50 MB. No voice was played, so no paid request was made.

### The new clips (06:53 to 07:13)

- The owner said yes in the chat. A copy of everything was kept first (`before-slow-voice.tar.gz`).
- 145 sentences, 290 new clips, none failed. Every word has a time. The 289 old files did not change.
- Slow is 1.32 times as long as normal. For four very short clips the length is the same, because the service makes no clip
  shorter than 1.87 s. The word itself is slower there too.
- Played in Edge without sound at both speeds, with the saves of the test tab blocked: every clip came from the saved ones,
  the player slowed nothing, and the word turned yellow after the silence at the start.

## Not tested

- The sound itself, by the owner's ear, in a whole lesson.
- A real phone, and other browsers than Edge. The desktop app was built, not opened.
