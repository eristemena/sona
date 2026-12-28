# Feature Specification: Slower Voice

**Created**: 2026-12-26 | **Status**: Live. Since 2026-12-28 with [another voice](../030-line-voice/spec.md) | A small part after [Phase 11](../011-redesign/spec.md)

## Why

The voice of Phase 10 is too fast for a beginner. When the player slows it down, it sounds fuzzy. The owner listened to
test clips and chose the voice `ko-KR-HyunsuNeural` for everything, slow at 0.75 of its normal speed, and one speed for all.

## Requirements

- **FR-001**: Sona MUST have one speed, Slow or Normal, for all lessons and for review. It is Slow at first.
- **FR-002**: The speed MUST be the same setting in the audio bar and in Settings. A change MUST start the current sentence
  again when it plays, and MUST NOT start a voice that does not play.
- **FR-003**: The voice service MUST speak slowly itself. The player slows only a clip of the HD voice from before.
- **FR-004**: A clip MUST belong to its text, its voice and its speed. Only the speed that is played is made.
- **FR-005**: No sentence with a clip may go silent: the HD clip plays until the new one is there.
- **FR-006**: In a lesson, a word MUST turn yellow when its sound starts, also after a pause (within 0.1 s, the rule of
  Phase 10). The word before stays yellow in the pause.
- **FR-007**: `sona-admin renew-clips` MUST make both clips for every sentence with an older clip, slow ones first. It can
  stop and go on.
- **FR-008**: No row and no file from before may change or get lost, and the version before MUST still open the data.
- **FR-009**: In Add a lesson at 1440 px, the number MUST stand next to the squares. In the Library below 1200 px, "All" MUST
  start on the same line as the names of the lessons.

## Data

No migration.

| What | Where |
|---|---|
| The speed | `settings`, key `study.speed`, `{ "value": "slow" }`. No row, or a strange value: slow |
| A clip | `speech_clips.voice`: `ko-KR-HyunsuNeural rate-25%` for slow, `ko-KR-HyunsuNeural` for normal |
| The speed of a lesson from before | `reading_progress.playback_rate`. Not used any more, and saved as it was |

**Way back**: the version before finds the HD clips by their own name, and reads the speed of each lesson as before.

## Calls

| Call | Before | New |
|---|---|---|
| `reading/ensureBlockAudio` | the id of a sentence | `{ blockId, speed }`. Only the id still works, for a page that was open before the deploy: normal speed |
| `review/ensureSentenceAudio`, `settings/previewVoice` | | the same, at the saved speed |
| `settings/saveReadingPreferences` | squares, keepPlaying | also `speed` |
| An audio answer | | also `playbackRate`, only for an HD clip at Slow |

## Decisions

- **The rate is fixed at -25%.** Heard by the owner at 0.70, 0.75 and 0.80.
- **The speed is sent with each request of a lesson.** Rejected: only the saved setting. A click on Slow and the request
  after it could arrive in the wrong order.
- **The yellow word is corrected in the browser.** This voice counts the silence before a word as a part of that word: 0.1 to
  0.5 s. The browser finds the silence in the clip. The answer of the server does not change, and playing never waits for it.
  When the browser cannot do it, the times of the service stay. Rejected: a fixed pause from the service, because this voice
  also pauses without a comma. Rejected: on the server, because it needs a new package to read MP3.
- **A silence inside a word moves nothing.** A hard sound has a short stop. Only a silence that begins within 0.1 s of the
  start of a word counts.
- **Text is sent as SSML**, so every sign that has a meaning in XML is escaped.

## Checks

1. All tests, type check, builds, container test, `npm audit --omit=dev`.
2. By hand in Edge on a restored backup, no keys: Slow and Normal in a lesson while it plays, waits and stands; in Settings;
   in review. A stopped server. The yellow word on real clips.
3. The audio bar at 320, 375, 768, 1200 and 1440 px. FR-009 at 1440, 1280, 768 and 390 px.
4. Count all rows. Start the version before on the same data, then the new one again.
5. **[YES]** Deploy. **[YES]** `sona-admin renew-clips`, then count the clips and listen.
