# Data Model

## Part 1

Migration `012_home_dashboard_v2.sql`. It adds one table and two triggers. No existing table or row changes.

### study_days (new)

| Column | Meaning |
|---|---|
| `study_date` | `YYYY-MM-DD` in the time zone of the computer. Primary key |

Filled once with the days of `study_sessions` with at least one card, and the days of `review_events`. After
that, a new row in one of these two tables adds its day. A day is never removed.

### settings (not changed)

`study.maxLlmCallsPerSession` is not used any more, but its row stays for the version before.

## Part 2

No change.

## Part 3

No migration. One new row in `settings`, written when the setting changes:

| Key | Value |
|---|---|
| `study.roundSize` | `{ "value": 1 to 50, "updatedAt": time }`. Without it: 5 |

`study.dailyGoal` is not used any more. Its row stays for the version before. Nothing of `study_sessions` is shown any
more, but a finished round still adds its row, for the version before.

## Part 4

Migration `013_sync_reading_audio_v4.sql`: one new column and three triggers.

### reading_progress.is_finished (new)

`0` or `1`, `0` at first. Finished means: the last sentence of the lesson was played or chosen.

- **During the update**: `1` for each lesson with its place at its last sentence. One real lesson is there already. So it
  counts as finished, and it opens at sentence 1.
- **After a place is saved** (two triggers, for a new row and for a changed `updated_at`): the last sentence gives `1`,
  the first one changes nothing, any other one gives `0`. A lesson with one sentence: the last one counts.
- The program never writes this column. So the version before also keeps it right.

### A sentence with the place is deleted

A trigger before the delete moves the place to the next sentence of the lesson, or to the last one that is left, at time
0. `updated_at` stays, so `is_finished` and the order of the lessons stay too. Before, the place was empty after this.

### settings

| Key | Value |
|---|---|
| `study.squares` | `{ "value": true or false, "updatedAt": time }`. Without it: true |
| `study.keepPlaying` | the same |

**Way back**: the version before does not read the column or the two rows. It opens a finished lesson at its last
sentence, as it did.

## Part 5

No migration, no new table, column or setting. The Library reads what part 4 saved:

| The Library shows | From |
|---|---|
| 7 of 30 | `reading_progress.active_block_id`, counted in the sentences of the lesson |
| finished | `reading_progress.is_finished` |
| the order "Last read" | `reading_progress.updated_at` |
| new | no row in `reading_progress` |

A title for generated sentences goes into `content_library_items.title`, like every other title.

**Way back**: nothing to do. The version before reads the same data and shows its old rows.
