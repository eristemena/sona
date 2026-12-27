# Implementation Plan: Meanings in Indonesian

**Branch**: none (`main`) | **Date**: 2026-12-27 | **Spec**: [spec.md](./spec.md)

## Summary

One switch, three new tables, and one new piece of work in the server. The names of files and values here are the plan. They can change a little when the code is written.

1. **The data**: the old tables stay English. Three new tables hold the Indonesian.
2. **The server** picks the language for each card, word and line. It writes the missing card texts, 10 cards in one request, also when the page is closed.
3. **The page** says its language with each request, and shows the switch, the offer and the sign.
4. **The task texts for Claude come first**, with the check of the language. Then the paid test. The screens come only after the owner has read the Indonesian.

No new package and no new service. Five new requests. The old requests get one more field.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: SQLite, one migration with three empty tables, and two new values in `settings`
**Testing**: Vitest with jsdom, a pretend server, a pretend voice and a pretend Claude; one paid test of the Indonesian; the container test; a browser at 5 widths; the Android emulator; the owner's own phone and Mac
**Target**: Chrome on Android 16 and on the Mac. All other browsers of today work too
**Constraints**: the repo is public, so all test texts are invented; the code, the paid test, the commit and the deploy each need the owner's own yes
**Scale/Scope**: one owner, 52 cards, 321 lines with Korean

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. All texts are on the owner's server. Claude gets the word, its sentence and the meaning, only after a tap. The key stays on the server.
- **II. Learner-owned content**: pass. Each text belongs to its card, line or word. Card texts can be edited in both languages, and an edited text is never written over.
- **III. Bounded review load**: pass. No new card, no new date. A test compares the dates in both languages.
- **IV. Reading and listening**: pass. Only the translation changes. The voice and the squares stay.
- **V. Simplicity**: pass. No package. The work in the server is of the same kind as "Lesson from your cards", and only one can run.
- **Data survives**: pass. The migration changes no old row. The version before opens the data and shows all English.
- **Tests and a manual path**: tests come before the code, for each story. Import, read and review are done by hand once more at the end.

Check again when the code is written.

## Research and decisions

### D1. The language, in one file

New file `packages/domain/src/content/meaning-language.ts`.

- `MeaningLanguage` is `'en'` or `'id'`, the same letters as in `lang`.
- `AskedLanguage` is `MeaningLanguage` or `'chosen'`. A page that just opens does not know the switch, so it asks for `'chosen'`. The answer says which one it was. From then on the page says `'en'` or `'id'`.
- `isWrongLanguage(text, language)` is the check of FR-023 and FR-024.

**Without a language in the request** it is a page from before this version. The server then gives and saves only English. It does not fall back to Indonesian: such a page has no sign, and its form would save the Indonesian
as English.

- **Not chosen**: the page reads the switch first and asks with the result. That is one more request for each page, and the switch can change between the two.

### D2. Three new tables

`packages/data/src/sqlite/migrations/016_content_library_v5.sql`:

| Table | Key | Other columns |
|---|---|---|
| `card_indonesian` | `review_card_id`, goes away with the card | `meaning`, `grammar_pattern`, `grammar_details`, `sentence_translation`, `written_by` (`claude` or `owner`), `model_id`, `created_at`, `updated_at` |
| `line_indonesian` | `block_id`, goes away with the line | `korean`, `indonesian`, `model_id`, `created_at` |
| `annotations_indonesian` | `canonical_form` with `sentence_context_hash` | The same as `annotations`. The meaning is in `meaning`, not in `english_gloss` |

- `meaning` in `card_indonesian` can be empty: the owner can delete it and keep the pattern. Then the card is missing again.
- Foreign keys are on in the version before too. So it deletes the Indonesian of a card together with the card, without knowing the table.
- **Not chosen**: a column for the language in the old tables. The version before would find two rows for one line, and show Indonesian as English.

### D3. The shown texts never get into the saved card

This is the most dangerous place. A rating reads the card, changes its dates, and writes **all** of it back.

- `ReviewCardRecord` stays what it is: the row in `review_cards`, with English. `submitRating`, `markKnownWord` and "Undo" do not change at all.
- New file `packages/data/src/sqlite/card-text-repository.ts` reads and writes only texts:

| Function | What it does |
|---|---|
| `find(ids)` | Both languages of these cards |
| `listMissing(language)` | The cards without a meaning in this language, the oldest first, with what Claude needs |
| `count()` | All cards, the missing ones for each language, and the ones without any text |
| `fill(language, texts)` | Writes the texts of Claude, only where the meaning is still empty. Another text that is there stays |
| `edit(language, card, texts)` | The form. In Indonesian it does not touch `review_cards` |
| `add(card, texts)` | The Indonesian of a new card |

- One small function `pickCardTexts` chooses the language of a card (small rule 1). Review, Today and "Lesson from your cards" all use it.
- `ReviewCardBack` gets `language`: the language that its texts have. `ReviewQueueSnapshot` gets `language`: the chosen one. When the two differ, the page shows the sign.

### D4. A new card, in one step

`ReviewCardService.addToDeck` gets the language of the note. For Indonesian it saves the card without English texts, and the Indonesian in the new table, **in one transaction**. Else a stop in the middle would leave a card
without a meaning.

### D5. Names: `english` becomes `text` where it can be both

A field with the name `english` and Indonesian in it would be a trap for the next change. So these get new names, in one step of their own and without any other change: all tests must pass after it, with only the names changed.

| Today | New |
|---|---|
| `line-english.ts`, `LineEnglish.english` | `line-text.ts`, `LineText.text` |
| `line-english-repository.ts`, `line-english-service.ts` | `line-text-repository.ts`, `line-text-service.ts` |
| `use-line-english.ts`, `english-note.tsx` | `use-line-meaning.ts`, `meaning-note.tsx` |
| `english` of a line in a lesson and in "Listen and build" | `translation` |

- The table `line_english` keeps its name. It really is English.
- The files move with `git mv`, so their history stays.

### D6. The requests

| Request | Change |
|---|---|
| `reading/getReadingSession` | Also `{ contentItemId, language }`. The answer has `language` |
| `reading/ensureLineText` | **New**: `{ blockId, language }` |
| `reading/ensureLineEnglish` | Stays for pages from before. It gives English with the old names |
| `reading/lookupWord`, `reading/explainGrammar`, `reading/addToDeck` | `language` |
| `review/getQueue` | Also `{ limit, language }` |
| `review/updateCardDetails` | `language` |
| `shell/getHomeDashboard`, `content/getCardWords`, `content/startCardLesson`, `listen/getRound` | `language` |
| `settings/getStudyPreferences` | Its answer has `meaningLanguage` |
| `settings/setMeaningLanguage` | **New**: `'en'` or `'id'`. It saves the switch, and nothing else |
| `review/getCardTexts` | **New**: the numbers and the state of the work (D8) |
| `review/startCardTexts`, `review/closeCardTexts` | **New**: the tap, and "the owner has read the reason", as `startCardLesson` and `closeCardLesson` do |

- The old forms stay. `deploy/try-release.mjs` uses them for the new **and** for the old version, so it does not change.
- **An old server refuses a field that it does not know.** So after `--back`, a page that is still open cannot save Indonesian as English. It gets an error until it loads again. A test looks at this.

### D7. The page keeps its language

- **A lesson**: the language comes with the lesson and goes to the lines, the word note and "Add to deck".
- **Review**: `use-review-queue.ts` keeps the language of the round. When it loads the cards again in the middle, it asks for this one. A new round asks for `'chosen'` (FR-004).
- **"Listen and build"**: each round asks for `'chosen'`, and its lines keep that.
- **Edit card** sends `card.back.language`. So the form always saves to the language that it shows, also on a card with the sign.
- Without a meaning in any language, `card.back.language` is the chosen one. So a typed text goes there.

### D8. The making of the card texts

New file `packages/services/src/content/card-text-service.ts`. It follows `CardLessonService`: the tap gets an answer at once, and the work goes on without the page.

```text
none ──tap──▶ writing ──all good──▶ none
                 │──a request fails──▶ stopped, with its reason
                 │──some cards not good──▶ stopped, "Claude could not give a good answer."
                 └──the server stops──▶ stopped, without a reason
stopped ──tap──▶ writing        stopped ──the owner leaves Settings──▶ none
```

- **One round of work**: read the missing cards once, cut them into groups of 10, and ask one group after the other. Before each group, leave out cards that are gone or that have a text now.
- **Saving**: `fill` for each group, in one transaction. Then the state gets the new number (FR-034).
- **"30 of 52"**: 52 is the number at the tap. 30 is how many of these are not missing any more. A card that the owner typed or deleted in the meantime counts as done.
- **The state** is one value in `settings`: the language, the number at the tap, the number done, the reason, and when it stopped.
- **After a restart** (FR-035): the saved state says "writing", but this server has no work running. Then it is "stopped", without a reason. No clock is needed, because only one Sona runs.
- **Two taps** get the same state. A tap for the other language too: only one work runs.
- **An old reason** (FR-036): after one hour the server leaves it out.
- **The number of missing cards** is counted from the tables each time (FR-037).
- **Not chosen**: all groups at the same time. It would be faster, but after "no credit" 5 more requests are on their way, and the number would jump.
- **Not chosen**: one request for one card. 52 requests are half of the limit of one hour.

### D9. What Claude gets and gives for cards

New file `packages/domain/src/content/card-texts.ts`: the task text, the form of the answer, and the check.

- **In**, for each card: a number, the word, the sentence, the meaning in the other language, and which parts are needed.
- **Out**, for each card: the number, the word again, the meaning, the pattern, the politeness, the explanation and the sentence.
- **Which parts** (small rule 5): `partsOf` looks at the explanation in the other language. Nothing, only the politeness ("polite register."), or more. A card without any text gets the politeness.
- **The explanation is put together by Sona**, as today: first the politeness, then the grammar. `buildGrammarDetails` moves from `use-word-lookup.ts` into the domain, so the word note and this work use the same function. English:
  "polite register. ..." as today. Indonesian: "Sopan. ..." without a fixed word.
- **An empty pattern or politeness**: English keeps "Unknown pattern" and "Unknown register". Indonesian stays empty, and the note and the card leave the line out (FR-021).
- **Safe number and word** (FR-026): the number must come once, and the word must be the one of this number. Else the card is not saved.
- The longest answer is 6000 tokens, so one group costs at most about $0.07.

### D10. The task texts in Indonesian

- **The English ones do not change by one letter** (FR-032). Before anything else, a test saves them as they are now, with the form of the answer: a word, a word with grammar, lines, a topic, and a lesson from cards.
- The task text for words moves from `claude-text.ts` into the domain, `word-prompts.ts`, beside the others.
- One text has all rules for how the Indonesian sounds: choice E, small rule 9, and "as people in Indonesia say it, not as in a schoolbook". Words, lines and cards all use it.
- "Lesson from your cards" gets one more sentence in Indonesian: the meanings can be in Indonesian or in English. In English its text stays the same.

### D11. The check of the language

- Two lists of very common small words, about 40 each. A word that is in both languages is in no list.
- The text is wrong when it has at least two words of the other list, and none of its own (FR-023). Korean letters are taken out first.
- It looks at the sentence, the explanation and each line on its own. A meaning such as "payung" is too short to say anything.
- A word answer that is wrong is thrown away, with the message of today. For lines and cards, only the wrong ones are left out. When more than half are wrong, all are thrown away (FR-025).
- English words and lines are not checked, as today. So nothing changes for them (FR-027).
- **A free test with real texts**: the check runs over the saved English in a copy of a backup. Only numbers are read out. The check must not refuse one of them as English.
- **Not chosen**: a package that finds languages. It would be a new dependency, and it is bad with texts of three words.

### D12. Words and lines

- `AnnotationCacheService` gets the language with each question. The table, the request to Claude and the key of "is made again now" have it too.
- `LineTextService` does the same. Today its list "Claude writes this line now" knows only the line. Without the language, an Indonesian tap would wait for the English and get it.
- The two tables of a kind have the same columns except one, so there is one SQL text with the name of the table in it. The names are fixed in the code and never come from a request.
- The word note shows the line text of its line (FR-019). Both have the language of the page, so nothing new is needed.
- "Clear" empties four tables in place of two. Cards stay.

### D13. Settings

New files `components/settings/meaning-rows.tsx` and `lib/use-card-texts.ts`.

- The switch is saved at once. When that fails, it goes back and says why, as the others in "Reading".
- After the change, the page asks for the numbers. While Claude writes, it asks again every 2 seconds, as `use-card-lesson.ts` does.
- **"All 52 cards are in Indonesian"** shows when the page saw the work and now nothing is missing. The server does not save it. So it is gone when the owner leaves Settings.
- **The reason is read** when the owner leaves Settings with the reason on the screen. Then the page sends `closeCardTexts`.
- A reason that belongs to the other language is not shown. While Claude still writes for the other language, the row shows that.
- **The price**: one number for one card, in `card-texts.ts`, from the paid test. Number of cards × this, rounded up to a cent (FR-008).
- The squares are `SentenceSquares`. It has the bar for more than 80 already.

### D14. The other screens

- **`lang`** (FR-030): one small part `ui/meaning-text.tsx` puts the language on a text and keeps Korean parts in Korean. All meanings, patterns, explanations and translations use it, also `lang` on the fields of the form.
- **The sign and the form**: texts from the drawings, in `review-card-back.tsx` and `review-card-form.tsx`.
- **"Meaning"** in place of "English" in the bar, the note and "Listen and build". The keys do not change.
- **The design** moves from the design guide into `DESIGN.md` in the same change as the code.

### D15. The paid test

New file `scripts/try-indonesian.ts`, with the real task texts and the real checks of `ClaudeText`. It needs no database and saves nothing in Sona.

- Without `--paid` it is free. `--pretend` prints a pretend answer.
- **It stops before $0.15.** Before each request it adds the most that this request can cost: about $0.07 for cards, lines and sentences, and $0.03 for a word. If that is too much, it stops. So the big requests come first, and
  the words last.
- The result is one file for the owner to read, with the Korean beside the Indonesian. It is written into the folder for notes, not into the repo.
- It also gives the real price of one card, the time of one group, and how many answers the check refused.

## Project Structure

### Documentation

```text
specs/024-meanings-in-indonesian/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
packages/domain/src/
  content/meaning-language.ts          NEW  the two languages, the check
  content/card-texts.ts                NEW  task text and check for cards, the price, the state
  content/word-prompts.ts              NEW  the task text for a word, from claude-text.ts
  content/line-text.ts                 was line-english.ts
  content/card-lesson-prompts.ts       the language of the meanings
  content/review-card.ts, home-dashboard.ts, reading-session.ts, build-line.ts, annotation-cache.ts   language
  settings/study-preferences.ts        the switch
  contracts/window-sona.ts             the requests
packages/data/src/sqlite/
  migrations/016_content_library_v5.sql   NEW  three tables
  card-text-repository.ts              NEW  both languages of a card
  line-text-repository.ts              was line-english-repository.ts
  content-library-repository.ts        word answers, lines of a lesson, "Clear"
  build-line-repository.ts, settings-repository.ts
packages/integrations/src/llm/
  provider-adapter.ts                  language
packages/services/src/
  content/card-text-service.ts         NEW  makes the missing cards
  content/line-text-service.ts         was line-english-service.ts
  content/annotation-cache-service.ts, daily-review-service.ts, review-card-service.ts,
  reading-session-service.ts, card-lesson-service.ts, build-line-service.ts    language
  providers/claude-text.ts             cards, and the language
  create-services.ts                   the new service
apps/server/src/
  routes/reading.ts, review.ts, settings.ts, content.ts, listen.ts, shell.ts
apps/renderer/
  lib/use-card-texts.ts                NEW  the numbers and the state
  lib/use-line-meaning.ts              was use-line-english.ts
  lib/use-word-lookup.ts, use-review-queue.ts, use-review-session.ts, web-api.ts   language
  components/settings/meaning-rows.tsx NEW  the switch and the offer
  components/settings/theme-settings.tsx   the rows, the question at "Clear"
  components/ui/meaning-text.tsx       NEW  a text with its language
  components/reading/meaning-note.tsx  was english-note.tsx
  components/reading/, review/, listen/, library/   names, sign, form, lang
scripts/
  try-indonesian.ts                    NEW  the paid test
tests/setup/
  meanings.ts                          NEW  invented cards in both languages, a pretend Claude
tests/integration/
  prompts-unchanged.test.ts            NEW  the English task texts, letter for letter
  meaning-language.test.ts             NEW  the check of the language
  card-texts-answer.test.ts            NEW  what Claude gets and gives for cards
  meaning-data.test.ts                 NEW  the tables, both sides of a card, the version before
  card-texts-making.test.ts            NEW  the work in the server
  meaning-review.test.tsx              NEW  the sign, the form, the round
  meaning-settings.test.tsx            NEW  the switch and the offer
  meaning-words-lines.test.ts          NEW  words and lines in both languages
  meaning-pages.test.tsx               NEW  Reading, "Listen and build", Today, lang
  web-api, claude-text, today-data, card-lesson-*, settings-page   more cases
DESIGN.md, README.md, package.json     same time as the code
```

**Structure decision**: the parts that exist stay. Cards get a file of their own for texts, because `content-library-repository.ts` has nearly 2000 lines, and because the texts must stay apart from the saved card (D3).

## Risks

| Risk | What we do |
|---|---|
| A rating writes Indonesian into the English place | D3: the saved card never has the shown texts. One test compares all old rows after the switch, the making, 20 ratings and the way back (SC-003) |
| The Indonesian sounds like a schoolbook | The paid test comes before the screens, and the owner reads it. There is money for two runs |
| The check refuses a good text | Tested free with the saved English, and with the texts of the paid test. A refused card costs one more tap, about $0.002 |
| The new names (D5) hide a mistake in a big change | They are a step of their own, with nothing else in it, and all tests pass after it |
| The version before cannot open the data | It is run on a copy with all three tables filled, before the deploy (SC-007). `npm run deploy` also tries the old version |
| A deploy in the middle of the making | The ready cards stay, and Settings says so. Tested by stopping the server |
| A long Indonesian text is cut | Checked at 5 widths, with the longest texts of the paid test |
| The Mac is too busy | The emulator and all tests never run at the same time |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
