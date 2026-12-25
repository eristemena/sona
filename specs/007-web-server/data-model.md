# Data Model

No new tables or columns. One data change.

## `block_audio_assets.audio_file_path`

| Before | After (web data) |
|---|---|
| `/Users/…/sona/audio-cache/<name>.mp3` | `<name>.mp3` |

- Migration `008_web_audio_file_name.sql`, only in web mode. Running it twice changes nothing.
- `NULL` stays `NULL`.
- A valid name has no `/`, no `\` and is not `.` or `..`.
- Full file = `<data folder>/audio/<name>`.

## Data folder

```text
sona-web/
  sona.db
  audio/
```
