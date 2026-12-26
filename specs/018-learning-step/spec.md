# Feature Specification: Good Moves a New Card On

**Created**: 2026-12-26 | **Status**: The owner said yes on 2026-12-26

## Why

A new card that is rated Good comes back after 10 minutes, every time. Only Easy moves it on to days.

`ts-fsrs` gives a new card two learning steps, 1 minute and 10 minutes. It returns the step of the card after each rating. Sona does
not keep this step and always gives 0 back (`daily-review-service.ts`, `toFsrsCard`). So each Good is the first Good again.

Good five times, each at the due time:

| | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Now | 10 minutes | 10 minutes | 10 minutes | 10 minutes | 10 minutes |
| With the step | 10 minutes | 2 days | 11 days | 46 days | 163 days |

## Words

- **Learning**: the state of a card between its first rating and its first time in days.
- **Step**: the place of a card in Learning. It is 0 or 1. Good at step 0 gives 10 minutes and step 1. Good at step 1 gives days.
- **Relearning**: the state of a learned card that was rated Again.

## Requirements

- **FR-001**: Good MUST move a card in Learning on: first to 10 minutes, then to days.
- **FR-002**: The step MUST come from the saved ratings of the card. It is 1 when the last rating that is not Hard is Good. In all
  other cases it is 0.
- **FR-003**: Again and Hard MUST work as `ts-fsrs` does it. Again goes back to step 0 and gives 1 minute. Hard keeps the step and gives
  6 minutes. Easy gives days at once, as now.
- **FR-004**: Only a card in Learning gets a step. For New, Review and Relearning it stays 0.
- **FR-005**: The times MUST be the same as in `ts-fsrs` with its own step, for every order of ratings.
- **FR-006**: No card, rating or due time may change by the update itself. Only a new rating changes a card.

## Relearning does not have the fault

Relearning has only one step, 10 minutes, so the step is always 0. Good gives days at once, today too: Easy, Again, Good gives 8 days,
10 minutes, 1 day. No change is needed, but a test will guard it.

## Data

No migration. `review_events` already has each rating, and it is saved in the same transaction as the card. The rule needs one read of
the last rating that is not Hard. An index for it exists.

**Old data stays safe**: the update writes nothing.

**Way back**: the tables are the same, so the version before opens the data. A card that moved on to days is a normal card for it.

No new call, no paid request. Source, sentence, text and audio of a card stay the same, also when the voice service is down.

## Cards that are in Learning today

Checked on a copy of the backup of 2026-12-26, 14:41. 12 cards are in Learning: 11 active, 1 known.

- **8 cards are at step 1.** Their next Good gives days.
- **4 cards are at step 0.** Each needs two Goods: 10 minutes, then days. Their oldest ratings are lost, so the true step is not known.
  Until 2026-12-25, a new rating deleted the older ratings of a card (fixed in `9f06734`). Step 0 is the safe choice: it costs one
  more review and skips nothing.
- **The times can be long.** With a Good now, the 8 cards get 2 to 156 days. Most of them were remembered after a break of about 200
  days, and `ts-fsrs` counts that. Cards in Review got the same kind of times after the break.

No repair runs. Each card moves on with its next rating.

## Review load

- **New work**: none. No card starts earlier, and the limit of 50 new cards stays.
- **Less work**: a new card with one round a day and always Good needs 4 reviews in 60 days. Now it needs 60.
- **After a break**: a late card is one review, as now. The size of a round does not change.
- **Once, after the update**: nothing gets due by the update. The stuck cards leave the due list with their next Goods.

## Text

No change. "빵 comes back soon." and "빵 comes back in 2 days." exist already and will be true. A note in
[005](../005-daily-vocabulary-review/research.md) will point here, because it says that all needed fields are saved.

## Decisions

- **Read the step from the ratings.** Rejected: a new column. It needs a migration, and it has to be filled with this same rule. It would
  also get wrong when the version before rates cards for a while, because that version does not write it.
- **Not from the time between rating and due date.** Hard gives 6 minutes at both steps, so that time cannot tell the step.
- **No limit for the long times.** They come from real answers. A limit would be another rule than `ts-fsrs`. Rejected for now.
- **The rule fits the two steps of `ts-fsrs` 5.3.2.** If an update changes the steps, the test of FR-005 fails and tells us.

## Checks

1. Tests first, and they fail: `tests/integration/learning-step.test.ts`. They cover FR-001 to FR-006. One test compares Sona with
   `ts-fsrs` for every order of 5 ratings.
2. All tests, the type check and the builds.
3. By hand in Edge with made-up words: Good, wait 10 minutes, Good, and see "comes back in 2 days".
4. On a copy of a backup: rate the cards in Learning. No card or rating is lost, all other cards stay the same, and the version before
   opens the data. Then delete the copy.
5. **[YES]** Commit. **[YES]** Deploy.

## Checked before this spec

The rule of FR-002 gave the same step as `ts-fsrs` in all 21,844 cases, for every order of up to 7 ratings.

## Checked on the Mac (2026-12-26)

- 830 tests, the type check and the builds are good. Of the 12 new tests, 9 failed before the fix. The other 3 guard Easy, Relearning
  and FR-006, which already worked.
- By hand in Edge, with made-up words and without keys: Good gives "빵 comes back soon." After 10 minutes, Good gives "빵 comes back in
  2 days." Easy still gives 8 days.
- On a copy of the backup of 14:41, with one Good for each of the 11 active cards in Learning: 7 went to 2 to 100 days. The other 4 got
  10 minutes, and 3 to 54 days with the next Good. The known card was not rated.
- On that copy, opening Today and Review changed no row. All other cards and all old ratings stayed the same.
- The version before opened that copy after the change, and it could rate a card. The copy is deleted.
