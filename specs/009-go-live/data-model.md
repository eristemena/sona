# Data Model

No table changes. Sona gets no new migration in this phase.

## Rows after the move (with the data of 2026-12-25)

| Table | Main | Added | After |
|---|---|---|---|
| `content_library_items` | 10 | 3 | 13 |
| `content_source_records` | 10 | 3 | 13 |
| `content_blocks` | 269 | 24 | 293 |
| `block_audio_assets` | 115 | 21 | 136 |
| `review_cards` | 41 | 11 | 52 |
| `review_events` | 28 | 11 | 39 |
| `annotations` | 317 | 0 | 317 |
| `known_words` | 16 | 0 | 16 |
| `exposure_log` | 943 | 0 | 943 |
| `reading_progress` | 10 | 0 | 10 |
| `study_sessions` | 25 | 0 | 25 |
| `generation_requests` | 5 | 0 | 5 |
| `settings` | 10 | -2 (keys) | 8 |
| `web_sessions` | - | new table | 0 |

The final copy can have more rows in the main data. The added rows stay the same.

## Folders on the server

| Folder | Owner, mode | Content |
|---|---|---|
| `/opt/sona/releases/<id>/` | root, 755 | one release. `current` and `previous` are links |
| `/opt/sona/bin/` | root, 755 | `send-backup.sh`. `sona-admin` is in `/usr/local/sbin/` |
| `/etc/sona/sona.env` | root:sona, 640 | password hash, two keys, public address |
| `/var/lib/sona/` | sona, 750 | `sona.db`, `audio/` |
| `/var/backups/sona/` | sona:sona-backup, 2750 | `sona-<date>-<time>.tar.gz` |

## Folders on the Mac

| Folder | Content |
|---|---|
| `~/Library/Application Support/sona-final-copy-<time>/` | the untouched copy. **It has the keys: never upload it** |
| `~/Library/Application Support/sona-move-<time>/` | the prepared data, the comparison report, and the keys in their own file until they are sent |
| `~/.config/sona/deploy.env` | real names and addresses |
| Google Drive, `Backups/Sona/` | the newest 14 backups |
