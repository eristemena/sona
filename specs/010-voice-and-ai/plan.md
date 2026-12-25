# Implementation Plan: Voice and AI

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

One new service makes and finds clips by their text, for reading and review together. It asks Azure for
the sound and the word times in one call, and keeps both in a new table. The old clips and their table
stay as they are, so nothing old can be lost and the version of now can always come back. A command on
the server makes the old sentences again. After that, all text work goes straight to the Claude API: two
models are compared, and one is chosen for all four text jobs. When that works on the server, the last
parts of OpenAI and OpenRouter go away.

## Technical Context

**Language/Version**: TypeScript 5 and Node 26 LTS; bash for the server script
**New dependencies**, only on the server: `microsoft-cognitiveservices-speech-sdk` 1.53.x (16 MB on disk,
plain JavaScript, no install script, `npm audit` clean), and `@anthropic-ai/sdk` 1.25.x (34 MB on disk, no
install script) in `packages/services`
**Removed dependencies**: `openai` and the old `@anthropic-ai/sdk` 0.39 in `packages/integrations`. No code
uses them
**Storage**: SQLite, two new tables, no change to an existing one; audio files in the same folder
**Testing**: Vitest with a pretend voice service and a pretend Claude; the container test for `deploy/server.sh`; real Azure
calls on the free tier; Edge on a restored backup
**Constraints**: 512 MB of memory; 20 voice requests in 60 seconds; the version before must open the
data; the repo is public; every change on the server needs the owner's own yes
**Scale/Scope**: one owner, 293 sentences, 136 old clips

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass, and better: one company less in between. Azure gets the text of one
  sentence. Anthropic gets a topic and the new sentences, or a word with its sentence. OpenAI and
  OpenRouter get nothing any more. Keys stay in the protected file.
- **Learner-owned content**: pass. Lessons and cards do not change. Each clip and each explanation
  keeps the name of what made it.
- **Bounded review load**: pass. No new cards, no change of the schedule.
- **Reading and listening**: pass, and better: one clip for reading and review, with real word times.
  Saved clips play without a key, now also in review.
- **Complexity**: two new dependencies. The word times of Azure come only over its own live connection,
  and the package of Anthropic knows the kinds of errors. Writing these ourselves would be more code to
  look after. No new background process: the command for
  the old clips runs one time.
- **Regression coverage and a manual path**: tests for each part; import, read, listen and review are
  done by hand on a restored backup.

Re-check after design: no change.

## Project Structure

```text
packages/domain/src/
  content/speech-words.ts        NEW  puts the word times of the service on the words of a sentence
  content/generation-request.ts  one model name for all text jobs
  settings/reading-audio-preference.ts   removed, with the six OpenAI voices
  contracts/window-sona.ts       voice key instead of OpenAI key; preview without a choice
packages/data/src/sqlite/
  migrations/011_sync_reading_audio_v3.sql   NEW  speech_clips, speech_requests
  speech-clip-repository.ts      NEW
packages/services/src/
  providers/azure-speech.ts      NEW  one clip with word times, own time limit, reason of a failure
  content/speech-clip-service.ts NEW  find or make a clip by its text; one at a time per text
  limits/speech-pace.ts          NEW  20 in 60 seconds, for all programs together
  content/audio-cache-service.ts, review-audio-service.ts   use the new service
  content/annotation-cache-service.ts   shows the reason; keeps a saved explanation while it is renewed
  providers/claude.ts            NEW  one request to Claude: time limit, reason of a failure, key test
  providers/claude-text.ts       NEW  the four text jobs, with the prompts of today
  providers/openai-*.ts          removed in step 1
  providers/openrouter-*.ts      removed in step 3
apps/server/src/
  config.ts, setup.ts            AZURE_SPEECH_KEY; ANTHROPIC_API_KEY
  renew-clips.ts, renew-clips-command.ts   NEW  makes the old sentences again
  backup.ts                      also checks the new table
apps/renderer/                   settings, messages, and a highlight that keeps up with short words
apps/desktop/                    only what is needed so it still builds
deploy/server.sh                 `add-keys` takes both new keys; NEW `renew-clips`, `remove-key`
scripts/deploy.mjs               sends each key from the Mac's Keychain
scripts/compare-models.ts        NEW  asks both models the same and makes one page to read
```

**Structure Decision**: no new package. The speech code lives next to the other providers.

## Design

See [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/voice.md](./contracts/voice.md), [contracts/text.md](./contracts/text.md) and
[quickstart.md](./quickstart.md).

## Order of Work

| Step | What goes live | Needs the owner's yes | Way back |
|---|---|---|---|
| 1 | New voice for new clips, all messages, settings | deploy, new key. Not before the restore test of 26 December | `npm run deploy -- --back` |
| 2 | The 136 old sentences in the new voice | start on the live data | the version before Phase 10 still finds every old clip |
| 3 | All text by Claude Sonnet 5.6, picked on 2026-12-25 | deploy and new key | `--back`: the version of step 1 or 2 uses OpenRouter again, its key is still there |
| 4 | Last code and both old keys removed | deploy, remove the two keys on the server | `--back` to step 3, which needs no old key |

The old **code** goes as soon as the new version does not call it: OpenAI in step 1, OpenRouter in step 3.
The old **keys** stay on the server until step 4, because the versions before need them after a `--back`.
Step 4 comes only after a lesson, a word and a grammar explanation have worked on the server with Claude.

A deploy sends the files as they are on the Mac, also without a commit. So until steps 1 and 2 are live,
the Claude work is only in new files that Sona does not use yet. The switch comes after that.

## Risks

| Risk | Answer |
|---|---|
| A wrong key and a service that is down look the same in the SDK | On a failure, Sona sends one empty request to the same service. It costs nothing and gives the real reason |
| The version of now deletes clip records of another voice | The new clips are in their own table, which that version does not know |
| The voice changes a little over time, because its name says "Latest" | Saved clips stay as they are. If it ever sounds different, `renew-clips` can run again |
| The free amount or its error is different from the docs | Only 1,903 characters are needed for the old clips, of 500,000. The error of a used-up amount cannot be tried for real, so it is tested with a pretend service |
| The learner studies while the old clips are made | The command takes at most 15 of the 20 requests a minute, so 5 are left |
| `Azure` changes how it splits a sentence into words | Words are found by their text in the sentence. A sentence whose words do not fit still plays, and the command names it in its report |
| A new model gives an answer in another form | The answers keep their fixed form, and the comparison uses the real requests of the app |
| nginx stops waiting after 150 seconds, and one new lesson can need three requests | A whole lesson ends in at most 120 seconds |
| An old backup still has the old keys in the study data. After step 4 the server would refuse to start with it | From step 4, Sona removes them from the study data without asking for them in the protected file |
| The key is good but there is no credit | The key test cannot see that. So the first real lesson on the server is part of the deploy |
| Words come later than today, because the model thinks first | Lowest thinking level for all jobs. The comparison also measures the time |

## Complexity Tracking

No violations.
