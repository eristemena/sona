# Data Model

All changes are for the web data only. The desktop data does not change.

## New table `web_sessions` (migration 009)

| Column | Meaning |
|---|---|
| `token_hash` | SHA-256 of the cookie value, primary key |
| `password_id` | short hash that says which password was used |
| `created_at` | time in ms |
| `last_used_at` | time in ms, written at most once per hour |

Valid when `password_id` is the current one and `last_used_at` is less than 30 days ago. Old rows are
deleted at each new login.

## Removed from `settings` (migration 010)

| Key | Before | After |
|---|---|---|
| `integrations.openRouterApiKey` | the key | no row |
| `integrations.openaiApiKey` | the key | no row |

The same step clears `block_audio_assets.failure_reason`. OpenAI's error text can hold a part of a key.

## Protected file

| Name | Needed | Meaning |
|---|---|---|
| `SONA_PASSWORD_HASH` | yes | the password hash |
| `OPENROUTER_API_KEY` | no | sentences and explanations |
| `OPENAI_API_KEY` | no | the old voice, until Phase 10 |
| `SONA_PUBLIC_URL` | no | set in Phase 9 |

## In memory only

Wrong password counts and paid call counts. They start from zero after a restart.
