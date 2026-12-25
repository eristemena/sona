# Contract: Text by Claude

Live from step 3. Until then the text work of today does not change.

## What the screens use

| Old | New |
|---|---|
| `settings.validateOpenRouterKey` | `settings.validateTextKey` → `{ ok, checkedAt, message }` |
| `getStudyPreferences`: `openRouterKeyStatus` | `textKeyStatus` |
| make a lesson, look up a word, explain grammar | the same calls. When there is no answer, they now give the reason |

Settings shows "Claude API Key (Text)" in the place of "OpenRouter API Key (LLM)".

## One request to Claude

| Rule | Value |
|---|---|
| Key | from the protected file, given to the package by Sona. Never from the environment |
| Longest time | 60 seconds for one request, 120 seconds for a whole new lesson |
| Again after a failure | never by itself. The learner tries again |
| Sona's limit | counted just before each request. The key test is free and is not counted |
| Longest answer | 6,000 tokens for a lesson, 2,000 for the rest. Thinking is part of it |
| Good answer | ended normally, has the asked form, and has text in it. All else is a failure and is not saved |

## Messages

| Reason | How Sona knows | Message |
|---|---|---|
| no key | no value in the file | `Sona has no key for Claude yet.` |
| key refused | 401, 403 | `Claude refused the key.` |
| no credit | 402, or 400 with the text "credit balance is too low" | `There is no credit left for Claude.` |
| monthly limit | 429 with the code `enforced_spend_limit_reached`, or 400 with the text "API usage limits" | `The monthly limit for Claude is reached.` |
| too many requests | another 429 | `Claude gets too many requests. Try again in a minute.` |
| no answer | no connection, time is over, 5xx | `Claude does not answer. Try again later.` |
| no good answer | refused to write, cut off, wrong form, another error | `Claude could not give a good answer. Try again.` |
| Sona's own limit | | the message of Phase 8, not changed |
| the key test is good | | `The key for Claude works.` |

Sona never shows or logs the text of the service: it can hold a part of the key.

## Commands

| Command | What it does |
|---|---|
| `npm run server:claude-key` | sends the key from the Mac's Keychain (item `sona-claude-api`, account `sona`) to `sona-admin add-keys`. Never shows it |
| `sona-admin add-keys` | also takes `ANTHROPIC_API_KEY`. In step 4 it stops taking the two old names |
| `npm run web:setup` | asks for the Claude key, with hidden input |
| `sona-admin remove-key <name>` | step 4: takes `OPENAI_API_KEY` or `OPENROUTER_API_KEY` out of the protected file, and starts Sona again |
| `npm run compare-models` | asks both models the same and makes one page. Costs money |

The parts of a word are short, because they go on a card: meaning and pattern at most 6 words, register at most 3. Only the
grammar note is a text.
