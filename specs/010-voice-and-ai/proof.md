# Proof of Phase 10

State on 2026-12-25: all four steps are on the server and work. Two things are left for the owner: listen to an old
lesson, and delete the two old keys on the websites. Tests ran on the Mac with copies of a restored backup, then each
step was checked at the public address.

| Requirement | State | How it was proved |
|---|---|---|
| FR-001 one voice | proved | Real clips in reading and settings, all with `ko-KR-Hyunsu:DragonHDLatestNeural` |
| FR-002 a time for every word | proved | All new clips: no word without a time. Tests for numbers, Latin letters, punctuation |
| FR-003 right word lights up | proved | Edge, one made-up sentence with `iPhone 17`: each word lights up at most 0.07 s late at 0.75x, 1x and 1.25x |
| FR-004 one clip for one sentence | proved | Three lessons with the same sentences: the second and third made no request. The card uses the same service (test) |
| FR-005 speed without a new clip | proved | Edge: three speeds, one clip |
| FR-006 start speed | proved by test | |
| FR-007 settings | proved | Edge: "Hyunsu" with Preview, no list |
| FR-008 at most 20 seconds | proved by test | Limits 5 + 10 + 4 seconds. Real failures answered in less than 1 second |
| FR-009 own message | 4 of 5 for real | No key, wrong key, not reachable, too many in a minute. "Used up" only with a pretend service |
| FR-010 AI reasons | proved | No key and a wrong key for real. No credit, monthly limit, too many, busy, not reachable and a bad answer with a pretend Claude. In each case the same reason for a word, grammar, a new lesson and the key test |
| FR-011 works without a key | proved | Also in each failure of Claude: a lesson, a saved word, saved grammar and a saved clip opened, and a card was rated |
| FR-012 20 in 60 seconds | proved by test | Also with two programs together. Real run: no request was refused |
| FR-013 own limit | proved by test | |
| FR-014 free tier | confirmed by the owner | 2026-12-25: a picture of the Azure page, seen by the coordinator session, says pricing tier "Free". It was taken after the run for the old clips had started |
| FR-015 to FR-018 old clips | proved on the server | 132 of 132 sentences. Stopping and starting again: on a copy. See below |
| FR-019 backup first | proved on the server | A backup and a kept copy, then the owner's yes, then the run |
| FR-020 to FR-022 text model | proved | The owner picked Claude Sonnet 5.6 after 24 questions to both models. All text comes from it. Old explanations show at once and are renewed one by one, when a word is opened (tested on a copy) |
| FR-030 to FR-033 Claude API | proved | On the server: a lesson 3.4 s, a word 1.1 s, a grammar note 1.5 s. Limits: 60 seconds for a request, 120 for a lesson. The old keys were removed only after that. The owner typed the key hidden |
| FR-023 old services gone | proved on the server | The package names them only in two old database steps, which must never change. No old package, key, voice or message |
| FR-024 key on the server | proved on the server | The key was taken and not shown. The key test in Settings says it is good |
| FR-025 key tests | proved on the server for both keys | Edge: "The key for Claude works." |
| FR-026 way back | proved | At each deploy the version before opened a copy of the data, 14 of 14 lessons at the last one. It also starts without the old keys (read in its code, not started) |
| FR-027 memory | proved | Server: 51 MB after the last step. Mac: at most 107 MB, while clips were made |
| FR-028 same look | proved | Pictures of both versions side by side |
| FR-029 desktop app builds | proved | Full build. The desktop app was not opened |

## Old clips on a copy

- The command was killed after 15 clips and started again. It made the other 116 and no clip twice. The
  final version found 1 more: a sentence that was edited after its old clip.
- **132 of 132 sentences have the new voice.** The 136 old rows are 132 texts, some in two lessons.
- 490 words, each with a time. 159 words that start after a pause were compared with the sound: the
  largest difference is 0.09 seconds.
- Lessons, sentences, cards, ratings, known words, explanations, settings, old rows and old files are
  the same before and after (checksums).
- It took about 9 minutes. The learner's own clips and the command shared the limit without a refusal.
- The version of now (Phase 9) opened the same data after it and played 135 old clips. The last one belongs to
  the edited sentence, which had no clip there before either.

- Edge, without a key: an old lesson and a review card play the new voice, and each word lights up at
  most 0.06 s late.

## Success criteria

| Criterion | Result |
|---|---|
| SC-001 | **Missed by one word.** 20 sentences (19 new clips, 1 old one): 25 of 26 checked words are within 0.05 s. One lights up 0.26 s before its sound, during a pause. In the 131 clips above: 159 of 159 are within 0.09 s |
| SC-002 | New clips took 0.6 to 1.5 seconds on the Mac |
| SC-003 | Met on the server: 132 texts, which are all 136 old clips |
| SC-004 | Voice: 4 for real, 1 with a pretend service. AI: 2 for real, 6 with a pretend Claude |
| SC-005 | Met. The owner read both answers and picked Claude Sonnet 5.6 on 2026-12-25 |
| SC-007 | Met. Without the old keys the server works. On the Mac every connection was written down: only Anthropic and Azure. This was not recorded on the server |
| SC-006 | About 1,900 characters for the old clips: 0.4% of 500,000 |
| SC-008 | Met on the server for the old clips: a fingerprint of every table before and after |

## Not tested

- An old lesson by ear, by the owner. A new clip was heard, and sounds good.
- Real answers of Claude for "no credit", "monthly limit", "too many" and "busy". Only pretend ones.
- The version before, started on the server without the old keys.
- The real "monthly amount used up" answer of Azure. Only a pretend one.
- A phone, and other browsers than Edge.
- The desktop app was built, not opened.

## Step 1 on the real server (2026-12-25)

- The version runs since 16:00, with a backup from just before. The way back was tried on a copy.
- The key is on the server and was not shown. Memory: 48 MB before a new clip, 50 MB after the voice package was used.
- Good at the public address: settings, the key test, the sample, an old clip with the right word marked, a review card.
- The first tries of a new clip failed: 2 of 2 ended after 10 seconds with "The voice service does not answer".
  Cause: on some roads between this server and the voice service, full packets get lost, so the connection hangs.
  From the server 14 of 24 connections were good, with packets of at most 1,400 bytes 24 of 24. From the Mac 60 of 60.
  Six other sites had no problem.
- Fix, live since 16:31: `deploy/sona.nft` makes the packets smaller, only for the user `sona`. It comes and goes with
  the service. On the server: as `sona` 72 of 72 connections good, as another user 32 of 72.
- After the fix: the clip of the same sentence was made in 1.4 seconds. The right words were marked, at 1x and 0.75x.
- Also found: while a new clip was made, the player still played the clip of the sentence before. The old version did
  this too. Fixed in `use-reading-session.ts`, with a test, live.
- The owner listened to the new clip and says that it sounds good.

## Step 2 on the real server (2026-12-25, 16:36 to 16:45)

- The owner said yes in the chat. First a backup and a kept copy, `before-new-voice.tar.gz`.
- 132 of 132 sentences have a clip in the new voice. No failure, and no word without a time. About 8 minutes.
- A fingerprint of every table and of the 143 old files, before and after: only the tables of the new voice changed.
- At the public address: 7 lessons with an old clip and one review card played the new voice. In 4 lessons the
  marked words were compared: every word, in the right order.
- Not done: the owner listens to an old lesson.

## Step 3 on the Mac (2026-12-25)

- Real key, a copy of the backup, Edge: a new lesson, a new word, grammar, a card from a word, playing with the right
  words marked, and an old explanation that showed in 0.02 s and was renewed with its grammar note.
- Found and fixed: Claude wrote whole paragraphs as the meaning of a word (15 to 38 words). The meaning goes on a review
  card. Now the question asks for a few words, and 12 answers had 1 to 4 words, as short as the old ones.
- 365 tests, type check, build and `npm audit` are good. Container test: 91 good, 0 wrong. It ran before the line about
  short answers was added.
- Memory: up to 58 MB in the copies.
- No key, server name or real sentence in the changed files.
- Not tested: real answers for "no credit", "monthly limit", "too many" and "busy". The wrong key and five of the six
  pretend failures: rating and playing over the API, not by clicking.

## Step 3 on the real server (2026-12-25, 17:41)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of
  the data. The Claude key was sent and not shown.
- The first try of the deploy stopped before the server: a pretend Sona in one test had no `getWordStudyStatus`, and that
  gave an error after the test. The test is fixed. An earlier check on the Mac had looked only at the test counts.
- At the public address: the key test is good, a new lesson took 3.4 s, a word 1.1 s, a grammar note 1.5 s. The clip of the
  new sentence played with the right words marked.
- The old keys are still on the server until step 4.

## Step 4 on the Mac (2026-12-25)

- A copy of the backup with two pretend old keys in it: after the start both were gone from every byte of the database,
  without a question. Before, Sona did not start when the protected file did not have them.
- Edge, without the old keys: Dashboard, Library, Settings with both key tests and the sample, a new lesson, a word, grammar,
  a new card, an old lesson, playing, and a rated card. No request failed, and no screen names the old services.
- All connections of Sona were written down: 4 to Anthropic, 4 to Azure Speech, no other.
- New: `sona-admin remove-key <name>`. Settings now names the right command for a key on a server.
- 362 tests, type check and build are good. Container test: 94 good, 0 wrong. Three tests were removed with the old key code.
- Memory: 81 MB in the copy.
- Not tested: the version of step 3 on data of step 4. The deploy tries that on a copy, and refuses when it fails.

## Step 4 on the real server (2026-12-25, 17:55)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of
  the data, with 14 lessons.
- At the public address, with the old keys still there: Dashboard, Library, Settings with both key tests and the sample, the
  test lesson, a new word with grammar, playing with the right words marked, and a review card. No request failed.
- Then both old keys were removed with `sona-admin remove-key`. The protected file has four lines left, with the same
  rights. No old key is in the study data.
- After that: both key tests are good, a new word was explained, and playing marked the right words. No error in the log.
- No card was rated and no card was added, because this is the real study data.
