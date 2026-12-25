# Data Model

Migration `011_sync_reading_audio_v3.sql`. It only adds tables. No existing table or row changes.

## speech_clips (new)

One clip for one text in one voice. Shared by all lessons and cards.

| Column | Meaning |
|---|---|
| `text_hash` | SHA-256 of the text, with single spaces. Part of the key |
| `provider` | `azure`. Part of the key |
| `voice` | `ko-KR-Hyunsu:DragonHDLatestNeural`. Part of the key |
| `audio_file` | file name in the audio folder: SHA-256 of the sound, with `.mp3` |
| `words_json` | list of `{ start, end, startMs, endMs }`. `start` and `end` are positions in the text |
| `duration_ms` | length |
| `created_at` | time |

A row exists only for a complete clip. A failure is never saved here. If the file is missing, the clip is
made again.

## speech_requests (new)

| Column | Meaning |
|---|---|
| `requested_at` | time of one request to the voice service. Rows older than 61 seconds are removed |

## block_audio_assets (old, only read)

Keeps the 136 old clips and their word times. Read as long as a sentence has no
new clip, and to know which sentences had one.

## settings (not changed)

`reading.audioMode`, `reading.audioVoice` and `study.ttsVoice` are not used any more, but stay for the
version before.

## annotations (same table)

A renewed entry keeps a grammar explanation, and gets the name of the new model. Any name is accepted
there, so the version before can read it. New lessons also save the name of the model, in the same
columns as today.

## Protected file

| Name | Step 1 | Step 3 | Step 4 |
|---|---|---|---|
| `AZURE_SPEECH_KEY` | added | stays | stays |
| `AZURE_SPEECH_REGION` | can be added; without it `southeastasia` | stays | stays |
| `ANTHROPIC_API_KEY` | | added | stays |
| `OPENAI_API_KEY` | stays, for a way back | stays | removed |
| `OPENROUTER_API_KEY` | in use | stays, for a way back | removed |

## Keychain of the Mac

| Item | Account | What |
|---|---|---|
| `sona-azure-speech` | `sona` | the voice key |
| `sona-claude-api` | `sona` | the Claude key. The owner stores it himself, with hidden input |
