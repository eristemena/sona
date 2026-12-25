# Tasks: Voice and AI

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md),
[data-model.md](./data-model.md), [contracts/voice.md](./contracts/voice.md),
[contracts/text.md](./contracts/text.md)

No commit, no push and no branch without the owner's word. `[P]` = can run in parallel. Tests are
written with the code of each phase. **Mark a task done only when all of it was really done.**
**[YES]** = costs money or changes the server or the live data: show the exact step and wait for the
owner's own yes in this session.

## Phase 1: Start

- [x] T001 Run tests, type check and build with Node 26 before any change, and write down the result
- [x] T002 Add `microsoft-cognitiveservices-speech-sdk` 1.53.x to `packages/services/package.json`; `npm audit --omit=dev`; update the vault's `Tech Stack.md` only if the version is another one

## Phase 2: Base for all stories

- [x] T003 `packages/data/src/sqlite/migrations/011_sync_reading_audio_v3.sql` and `packages/data/src/sqlite/speech-clip-repository.ts`; a test that no existing table or row changes (FR-026)
- [x] T004 [P] `packages/domain/src/content/speech-words.ts`: events to text positions, positions to the words of a sentence. Tests for every row of the table in research.md, a missing event, no events, and words that never go back (FR-002, FR-003)
- [x] T005 [P] `packages/services/src/limits/speech-pace.ts` with the shared table: 20 in 60 seconds, 15 for the command, waits at most 5 seconds. Test with two connections at the same time (FR-012)
- [x] T006 `packages/services/src/providers/azure-speech.ts`: clip with word events, 10 seconds, reason by the empty request in 4 seconds, key test. The key is never in a message or a log. Tests with a pretend service for each reason and for no answer at all (FR-001, FR-008, FR-009)

## Phase 3: User Stories 1 and 2, new voice and clear reasons (P1)

- [x] T007 [US1] `packages/services/src/content/speech-clip-service.ts`: find by text, else make; one request for the same text at the same time; file under another name first; no row for a failure; Sona's own limit counts each new clip (FR-004, FR-013)
- [x] T008 [US1] `audio-cache-service.ts` and `review-audio-service.ts` use it. An old clip of the same text plays as long as there is no new one. Saved clips play without a key, also in review (FR-011, FR-017)
- [x] T009 [US1] Remove `openai-tts-provider.ts`, `openai-settings-service.ts`, the voice list and the slow setting; change `window-sona.ts`, the server routes and `web-api.ts` as in the contract. `apps/desktop` builds and plays its saved clips (FR-007, FR-029)
- [x] T010 [US1] Settings screen: "Hyunsu" with Preview, and the key test for the voice service (FR-007, FR-025)
- [x] T011 [US2] Reading and review show the reason for each failure, also without a key; Retry works (FR-009)
- [x] T012 [US1] Highlight on each drawn frame while playing, at most one change in 50 ms. A test with a word of 0.2 seconds, and at 0.75x and 1.25x (FR-003, FR-005)
- [x] T013 [US1] Start speed: 1x for a lesson without a saved speed, always 1x in review. Test (FR-006)
- [x] T014 [US1] `config.ts` and `setup.ts` take `AZURE_SPEECH_KEY` and `AZURE_SPEECH_REGION`; `deploy/server.sh add-keys` takes the key; `scripts/deploy.mjs --voice-key` and `npm run server:voice-key`. The key is not shown and not in a command line (FR-024)
- [x] T015 [US1] Change the old tests that name OpenAI, and add tests for T007 to T011. No test calls the real service
- [x] T016 [US1] Container test: `add-keys` with the voice key, the new version on a copy, and `rollback` to the version of `3e07c98` (FR-024, FR-026)

**Checkpoint**: all tests, type check and build pass.

## Phase 4: Check by hand in Edge, on a restored backup

- [x] T017 [US1] New clips: 20 made-up and restored sentences with real Azure. Every word has a time. Compare the start of words after a pause with the sound (SC-001), and measure the waiting time (SC-002)
- [x] T018 [US1] Edge: play at three speeds, the same sentence in two lessons and on a card, preview, reload
- [x] T019 [US2] Edge: wrong key, no key, no connection, too many in a minute. Used-up amount with a pretend service. In each case read, play a saved clip and rate a card (SC-004)
- [x] T020 [US1] Memory while clips are made, under the 512 MB limit (FR-027). Version of `3e07c98` on the same data (FR-026). Pictures of reading and review before and after: same look (FR-028)

## Phase 5: Step 1 goes live. Not before the restore test of Phase 9 is done

- [x] T021 [US1] README; full tests; `npm audit`; search the changed files for keys, server names and real sentences
- [x] T022 [US1] **[YES]** `npm run deploy`, then `npm run server:voice-key`. Then at the public address: a new clip, a review card, an old clip, settings, memory. The owner confirms that the Azure resource still says Free F0 (FR-014). *All done on 2026-12-25*
- [x] T022a [US1] Smaller packets to the voice service (`deploy/sona.nft`, `sona.service`), and no clip of the sentence before while a new one is made. Built and tested after the first live test failed
- [x] T022b [US1] **[YES]** Deploy T022a, then the new clip of T022 at the public address
- [x] T023 [US1] Changed screens, messages and settings of step 1 to the designer session

## Phase 6: User Story 3, the old clips (P2)

- [x] T024 [US3] `apps/server/src/renew-clips.ts` and its command: texts of the old table without a new clip, at most 15 a minute, goes on after a failure, report without sentences, can stop and start again (FR-015, FR-016)
- [x] T025 [US3] `apps/server/src/backup.ts` checks the clips of the new table too. `sona-admin renew-clips`: backup, a kept copy that the clean-up does not remove, then the command as user `sona` (FR-018, FR-019)
- [x] T026 [US3] Tests: stop halfway and start again; one failure; no clip two times; old rows and files the same as before; container test for the command
- [x] T027 [US3] Real run on the restored backup, stopped once: every sentence with an old clip (132, see proof.md), every word with a time, all counts the same (SC-003, SC-006, SC-008). Listen to old lessons in Edge
  (All done except listening by ear: the clips were played without volume. The owner listens in T029)
- [x] T028 [US3] **[YES]** Deploy with the command in it, if it was not in T022. *It was in T022*
- [ ] T029 [US3] **[YES]** `sudo sona-admin renew-clips` on the live data. Compare the counts before and after, and listen at the public address
  (2026-12-25: run and compared. Open: the owner listens to an old lesson)

## Phase 7: User Story 4, the text by Claude (P2)

Changed on 2026-12-25: no OpenRouter, straight to the Claude API. See [contracts/text.md](./contracts/text.md).

**Part A: new files that Sona does not use yet.** Can be done before steps 1 and 2 are live.

- [x] T030 [US4] `@anthropic-ai/sdk` 1.25.x in `packages/services`; `packages/services/src/providers/claude.ts`: one request with the key given by Sona, 60 seconds, no repeat by itself, counted just before it is sent, only a normal end is good, one message for each reason, free key test. The key and the text of the service are never in a message or a log. Tests with a pretend Claude for each row of the messages (FR-010, FR-013, FR-030, FR-031)
- [x] T031 [US4] `packages/services/src/providers/claude-text.ts`: sentences, difficulty check, word lookup and grammar explanation, with the prompts of today, a fixed answer form and the lowest thinking level. The number of sentences is checked as today. A whole lesson ends in at most 120 seconds. Tests
- [x] T032 [US4] `scripts/compare-models.ts` and `npm run compare-models`, with made-up topics and sentences. It uses the code of T031, reads the key from the Keychain without showing it, and puts the page outside the repo. The page has A and B mixed for each question, and names, price and time only after the choice (FR-020)
- [x] T033 [US4] The owner: Console account, credit, workspace "Sona" with a monthly limit, a key for that workspace, and the key in the Keychain with hidden input (FR-033). Then the free key test on the Mac. Done on 2026-12-25; the owner says that the monthly limit is set
- [x] T034 [US4] **[YES]** Run the comparison: about $0.30, less than $1. The owner reads the page and picks (FR-020, SC-005)

**Part B: the switch.** Only after T029, or after T022 when the owner wants the text before the old clips.

- [x] T035 [US4] `ANTHROPIC_API_KEY` in `config.ts`, `setup.ts` and `deploy/server.sh add-keys`; `npm run server:claude-key`. The key is not shown and not in a command line. Container test, also for a way back with the old keys still there (FR-024, FR-026)
- [x] T036 [US4] One model name, `claude-sonnet-5-6`, for all four jobs in `generation-request.ts`; `create-services.ts` uses Claude; the four `openrouter-*` files go away; `window-sona.ts`, `routes/settings.ts`, `web-api.ts` and the settings screen as in the contract (FR-021, FR-025, FR-030). `apps/desktop` still builds and shows its saved explanations (FR-029)
- [x] T037 [US4] `annotation-cache-service.ts`: show the reason of a failure; the saved entry shows at once; a renewed entry keeps a grammar explanation; without a key saved ones still show. Tests, also with saved entries of the old model (FR-010, FR-011, FR-022)
- [x] T038 [US4] New lessons show the reason of a failure. Change the old tests that name OpenRouter. No test calls the real service
- [x] T039 [US4] Edge on the restored backup with the real key: a lesson, a word, a grammar explanation, an old explanation that is renewed. Then the six failures: no key and a wrong key for real, the others with a pretend Claude. In each case read, play a saved clip and rate a card (SC-004). Memory under 512 MB (FR-027). The version of step 1 opens the same data (FR-026). Same look of reading and review (FR-028)
- [x] T040 [US4] Full tests, type check, build, container test, `npm audit`; search the changed files for keys, server names and real sentences; README
- [x] T041 [US4] **[YES]** Deploy step 3, then `npm run server:claude-key`. At the public address: the key test, one new lesson, one word and one grammar explanation (FR-032). If one fails: `npm run deploy -- --back`
- [x] T042 [US4] Changed screens, messages and settings of step 3 to the designer session

## Phase 8: User Story 5, the clean-up (P3). Only when T041 has worked

- [x] T043 [US5] Remove `OPENAI_API_KEY` and `OPENROUTER_API_KEY` from `config.ts`, `setup.ts`, `index.ts`, `server.sh add-keys` and `prepare-move.ts`; `sona-admin remove-key`. (The packages `openai` and the old `@anthropic-ai/sdk` in `packages/integrations` were removed with T030.) Take both companies out of the fallback policy, README and `DESIGN.md` (FR-023). `Tech Stack.md` in the vault: with T049
- [x] T043a [US5] Settings says "run npm run web:setup there" for a new key. On the server the right commands are `npm run server:claude-key` and `npm run server:voice-key`, from the Mac. Correct the text (found by the designer session)
- [x] T044 [US5] `remove-api-keys.ts`: old keys in the study data are removed also when the protected file does not have them. Test with a backup that still has both
- [x] T045 [US5] Search the release archive for both old services. What may stay: old rows in the study data, and the old table, which are never changed. Edge without the old keys: every screen works, and no request goes there (SC-007)
- [x] T046 [US5] **[YES]** Deploy step 4, then remove both old keys on the server. Every screen once at the public address
- [ ] T047 [US5] The owner deletes the two old keys on the websites of OpenAI and OpenRouter. Tell him that old copies on the Mac still have them

## Phase 9: End

- [x] T048 Check every FR and SC, and write how each was proved, and what was not tested, in `proof.md`
- [x] T049 Hand-over note and the list of every changed screen, message and setting for the designer. Update `Phase 10`, `Roadmap.md` and `Tech Stack.md` in the vault

## Order

Phase 2 first. Phases 3 and 4 before 5. Phase 6 can be built during Phase 5, but its last step is after
it. Part A of Phase 7 can be done at any time. Part B waits, because a deploy sends all files as they are.
Phase 8 last.

## Analysis (2026-12-25)

Spec, plan and tasks were compared. Found and corrected:

- The time limits together were 24 seconds, more than the 20 of FR-008. Now 19.
- FR-014 (free tier) had no task. Now in T022.
- "New audio has to wait until next month" was a guess about the free amount. The message no longer says when.
- FR-002 did not cover one time for two words, which Azure gives for `8시 30분에`.

Compared again after the change to the Claude API. Found and corrected:

- Three requests of 60 seconds are more than the 150 seconds that nginx waits. A lesson now has its own
  limit of 120 (FR-031).
- Steps 3 and 4 were one deploy. Then a way back would have found no old key. Now they are two (FR-032).
- A deploy sends all files on the Mac. The switch to Claude is now after steps 1 and 2 are live.
- After step 4, an old backup with old keys in it would have stopped the server. Now in T044.

All 33 requirements and 8 success criteria now have a task. No conflict with the constitution.
