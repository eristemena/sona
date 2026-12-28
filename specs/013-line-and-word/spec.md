# Feature Specification: After Each Line, and One Word

**Created**: 2026-12-26 | **Status**: Live | A small part after [Slower Voice](../012-slower-voice/spec.md)

## Why

The owner wants to hear one line many times, or stop after it. A whole sentence can still be too fast, so one word must play
alone. The owner heard five words, cut from the sentence and spoken alone, and chose the word spoken alone.

## Requirements

- **FR-001**: After a line, the voice MUST do one of three things: go on, stop, or repeat the line. It goes on at first.
- **FR-002**: The choice MUST be the same setting in the audio bar and in Settings. It counts at the end of the line.
- **FR-003**: Repeat MUST wait 1 second before the line starts again. Pause MUST work in that second too.
- **FR-004**: Repeat MUST NOT ask for a clip of another line, and MUST end when nobody sees the page. "Go on" still plays then.
- **FR-005**: "Previous" MUST start the same line again when it played for more than 1 second.
- **FR-006**: The word note MUST have a Listen button. It plays only the clicked word, always slow. *Since 2026-12-28 another
  voice speaks it, see [The Sound of One Word](../029-word-sound/spec.md).*
- **FR-007**: Only one voice sounds at a time. Listen MUST pause the line and MUST NOT move the saved place.
- **FR-008**: The clip of a word is made once and then saved. It counts for the limit of paid requests.
- **FR-009**: The version before MUST still open the data.

## Data

No migration.

| What | Where |
|---|---|
| After each line | `settings`, key `study.keepPlaying`: `true` goes on, `false` stops, `"repeat"` repeats. No row, or a strange value: goes on |
| The clip of a word | `speech_clips`, as a sentence with only this word, voice `ko-KR-HyunsuNeural rate-25%`. Now with its own voice name |

**Way back**: the version before reads `"repeat"` as "go on". It never looks for the clip of a word.

## Calls

| Call | New |
|---|---|
| `settings/saveReadingPreferences` | `keepPlaying` also takes `"repeat"` |
| `reading/ensureWordAudio` | `{ blockId, tokenIndex }` gives an audio answer. A text cannot be sent, so only words of a lesson get audio |

## Decisions

- **One value, not two.** Rejected: a switch for Repeat beside "Keep playing". The two could disagree.
- **The button takes the place of the round arrow.** The bar of a phone is full. "Previous" does the work of the arrow.
- **A new choice waits 1 second** before it makes a clip or ends the silence. The button goes through all three choices.
- **The word alone, not cut from the sentence.** In a cut, the voice is still loud at the start or the end of most words.

## Checks

1. All tests, type check, builds, container test, `npm audit --omit=dev`.
2. By hand in Edge, without sound and without keys, with made-up sentences and the clips the owner heard.
3. The audio bar, the word note and Settings at 320, 375, 768, 1200 and 1440 px.
4. The version before reads the setting `"repeat"`.
5. **[YES]** Deploy.
