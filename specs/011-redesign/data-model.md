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

## Parts 4 and 5

Not planned yet.
