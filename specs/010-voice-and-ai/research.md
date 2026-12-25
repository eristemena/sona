# Research and Decisions

Checked on 2026-12-25 with real calls on the free tier, made-up sentences, and a restored backup.

## Voice call
**Decision**: `microsoft-cognitiveservices-speech-sdk` 1.53, voice `ko-KR-Hyunsu:DragonHDLatestNeural`,
region `southeastasia`, MP3 24 kHz 96 kbit/s, word events on.
**Seen**: 0.8 to 1.4 seconds for one sentence, about 26 to 52 kB. Microsoft's page does not promise word
events for this voice, but all 10 sentences tried so far have them.
**Rejected**: the plain web address of the service (no word times); the batch service (minutes of
waiting, and not for HD voices).

## Word times to words
**Decision**: find each event's text in the sentence, from left to right, and note which letters it
covers. A word of the sentence gets the time of the events that cover it.
**Seen in real answers**:

| Sentence part | Azure gives | Result |
|---|---|---|
| `8시 30분에` | one event for two words | the time is divided by the length of the words |
| `"안녕!"이라고` | two events, with marks between | each word of Sona gets its own event |
| `K-pop` | one event, Sona has two words | divided |
| `A & B` | `&amp;`, and a position of -1 | changed back to `&` first; the position is not used |
| `네, 네,` | two equal events | each one goes to its own place, because the search only goes forward |

The times are saved with positions in the text, not with word numbers. Two lessons can split the same
sentence into words in another way, and both must work.
**Rejected**: compare the number of words, as today (fails for all rows above).

## Clips belong to a text, not to a lesson
**Found**: today, when the same sentence is in a second lesson, or its clip was first made in review, the
word times are only guessed. 34 of the 293 sentences are the same as another one.
**Decision**: a new table with one row for each text and voice. Reading and review use the same service.

## The version of now must still work after a way back
**Found**: the table of now accepts only the name `openai`, and the version of now deletes the rows of
every other voice when a sentence is opened.
**Decision**: new clips go in the new table `speech_clips`. The old table is never changed again. The old
version does not see the new table, and still finds its own rows and files.

## Old clips until there is a new one
**Decision**: as long as a sentence has no new clip, Sona plays its old one, with the old word times and
without a request. So old lessons sound the same as before until `renew-clips` has run, and opening them
does not use the free amount. The text is compared through the saved hash, so an edited sentence never
plays old audio.
**Found**: 1 of the 293 sentences has an old file without a row: the clip was first made in review. It is
found by its file name.

## Reasons of a failure
**Seen**: with a wrong key the SDK answers `ConnectionFailure` after 0.5 seconds, exactly as when there
is no connection. An empty request to `/cognitiveservices/v1` gives 401 for a wrong key and 400 for a
good one. It makes no audio and uses no characters.
**Decision**: after a failure, send that empty request, at most 4 seconds. 401: key refused. 403: no free
amount left. 429: too many requests. No answer: not reachable. 400: the voice service has a problem.
The Test button in settings uses the same request.
**Time limits**: at most 5 seconds of waiting for a free place, 10 for the clip and 4 for the reason.
Together 19, under the 20 seconds of FR-008. The longest wait for a clip in the tests was 2.4 seconds.

## 20 requests in 60 seconds
**Decision**: a small table with the time of each request. Sona and the command for the old clips look in
the same table before each request, inside one database transaction. The learner may use all 20, the
command only 15. The table looks back 61 seconds, because the clock of the service is another one. Sona waits at most 5 seconds for a free place. After that the message says when to try
again.
**Rejected**: a counter in memory (two programs do not see each other's count).

## Old clips again
**Decision**: `sona-admin renew-clips` on the server. It first makes a normal backup and keeps a copy of
it under another name, so the clean-up after 14 days does not remove it. Then it runs the command as the
user `sona`. The command makes a clip for each sentence of a lesson or a card that has an old clip and no new one.
A stop loses at most one clip. Counted in the backup: 136 rows, 132 different texts, 1,857 characters.
At 15 a minute that takes about 9 minutes. All sentences of the review cards are part of it.
Nothing old is deleted.

## Files
**Decision**: written under another name first, then renamed, so half a file is never played. The table
row comes after the file. The name is the SHA-256 of the sound, so a row never gets the file of another
moment with other word times.

## Highlight on the screen
**Found**: the screen asks the player for the time about 4 times a second. Words of 0.2 seconds, which
Hyunsu has, can be missed.
**Decision**: while it plays, look at the time on each drawn frame, and change the screen only when 50 ms
have passed. The look does not change.

## Speed
**Decision**: only the browser's speed, as today: 0.75x, 1x, 1.25x. The highlight follows the time in the
clip, so it is right at every speed. The hidden "slow voice" setting has no use any more. Its saved value
stays in the data, because the version of now reads it.

## Word lookup and explanations
**Found, 1**: the reason of a failure is hidden behind a general text.
**Found, 2**: a saved entry of another model is renewed in the background, but a renewed entry loses its
grammar explanation. With a new model, 202 saved explanations would disappear one by one.
**Decision**: show the reason; renew an entry that has a grammar explanation together with a new
explanation; show the saved one until then.
**Time limit**: 60 seconds for each AI request. Today there is none.

## Text model: straight to the Claude API
Checked on 2026-12-25 in the official docs (platform.claude.com). No real call was made.

**Decided by the owner**: no OpenRouter. `claude-haiku-5-5` and `claude-sonnet-5-6` were compared.
**On 2026-12-25 he picked `claude-sonnet-5-6`** for all text.

| Fact | Haiku 5.5 | Sonnet 5.6 |
|---|---|---|
| Price for 1 million tokens, in / out | $0.10 / $0.50 | $2 / $10 |
| Requests a minute in the first tier | 4,000 | 4,000 |
| Thinking | can be turned off | always on, and it is paid as output |

Sona's own limit of 100 an hour is far below the limit of the service.

**Points for the plan**
- The official package `@anthropic-ai/sdk` (now 1.25.0). The repo has 0.39, which no code uses.
- By default the package sends a failed request again, two times. Sona's limit would not see that, and
  60 seconds could become 180. So: no repeat by itself.
- Fixed answer form (`output_config.format`) replaces the form of OpenRouter. It cannot ask for an exact
  number of sentences. The number stays in the prompt, and Sona already checks it.
- An answer counts only when it ended normally. "Refused", "cut off" and "form failed" are failures.
- Anthropic can let another model answer when Sonnet refuses. Sona does not use that, because only the
  chosen model may write (FR-021), and each explanation is saved with the name of its model.

**Failures**

| What happens | What the API gives |
|---|---|
| Key refused, also when it is past its end date | 401 or 403 |
| No credit | 402, or 400 with "credit balance is too low" |
| The owner's own monthly limit is reached | 400 with "You have reached your specified ... API usage limits" |
| The monthly limit of the account is reached | 429 with the code `enforced_spend_limit_reached` |
| Too many requests | 429 |
| Too busy or a fault | 500, 504, 529 |

The two failures with 400 have no code in the docs, so Sona looks for a part of the text. When Anthropic
changes that text, the learner sees the general message.

**Time**: nginx waits 150 seconds. A new lesson can need three requests (sentences, sentences again when the
number is wrong, difficulty check). So a whole lesson gets 120 seconds, and one request 60.

**Thinking**: `low` for all four jobs, for both models. The tasks are small, and the learner waits.

**Key test**: ask for the facts of the chosen model (`GET /v1/models/...`). It is free, and it also shows
that the key may use this model. It does not show if there is credit.

**Account and credit**: the Console account is separate from claude.ai. Max, Ultra and Team plans can
claim credit for the API each month. Free, Pro and Enterprise plans cannot. Credit can be bought from $5.
A monthly limit can be set for the whole account or for one workspace.

**Comparison**: one script sends the same 24 requests to both models, with the real prompts of the app: 4
lessons, 4 difficulty checks, 8 word lookups, 8 grammar explanations. It makes a page with the answers side
by side as "A" and "B", mixed for each question. The owner picks, and only then sees the names and the
price. The topics and sentences are made up, so nothing of the owner's lessons is in the repo.
**Result**: all 48 answers had the right form. Four mistakes were found in the answers of Haiku (two
romanizations, two endings that were not there) and none in those of Sonnet. No native speaker checked this. One
answer of Sonnet costs about $0.004 and takes 2 to 3 seconds.

**Cost**: $0.096 in all. The estimate was $0.30, nearly all for Sonnet. A cap on the length of each answer keeps it under $1.

## Desktop app
**Decision**: it stays and must build. It plays its saved clips and shows saved explanations, but makes no
new audio or text, because it gets no new keys. It is put away since Phase 9.
