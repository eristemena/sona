# Feature Specification: Waiting Cards Start

**Created**: 2026-12-26 | **Status**: Live since 2026-12-26, 12:56

## Why

A word that is saved while the card limit is full gets the state `deferred`, and Sona says "Saved. Its card comes later." But no
code ever starts such a card, so it never comes to review.

- **The limit counts too much.** It is a limit for new cards, but it counts all active cards. When the deck has 50 active cards,
  every new word waits for ever, also when all 50 are learned.
- **Undo has the same fault.** "Undo" of a known word in a lesson still uses the old limit of 20 active cards.

## Words

- **New card**: an active card without a review.
- **Waiting card**: a card with the state `deferred`.

## Requirements

- **FR-001**: The limit MUST count only new cards. It stays 50, and it stands in one place in the code.
- **FR-002**: A waiting card MUST start when there is a free place, the oldest saved card first. A place is free after the first
  review of a new card, or when a new card becomes known.
- **FR-003**: Sona MUST look for free places when Today or Review opens, when a word is saved, and at Undo of a known word.
- **FR-004**: A new word MUST NOT start before an older waiting card.
- **FR-005**: A card that starts is due from that moment, so it comes after the cards that are due already.
- **FR-006**: Undo of a known word MUST make a card with a review active again, whatever the limit. Undo in Review always gives the
  card back, as now. A card without a review follows FR-002.
- **FR-007**: A known card MUST NOT start by itself.
- **FR-008**: A waiting word that is saved again MUST stay one card. Before, it became a second card.
- **FR-009**: No card, rating or word may get lost. The version before MUST still open the data.

## Review load

- **New work**: only words that the learner saved. There are never more than 50 new cards at one time. Only
  Undo in Review can make it 51, because it always gives the card back.
- **After a break**: no new card gets a review, so no place gets free, and nothing more starts. The rest waits.
- **Once, after the update**: on 2026-12-26, 13 cards wait and no active card is new. All 13 start at the first visit. They come
  after the 25 cards that are due, and the size of a round does not change.

## Text

- "Saved. Its card comes later." stays. It is true now.
- `DESIGN.md`, word note: "Saved, but the day has enough new cards" becomes "Saved, but 50 new cards still wait for their first
  review".

## Data

No migration, no new call, no paid request. A card that starts changes its state, its due time and the time of its last change.
Its source and its sentence stay the same.

**Way back**: a started card is a normal active card for the version before.

## Decisions

- **Only new cards count.** Rejected: all active cards. The deck only grows, so the limit would block every new word again.
- **50 stays.** Rejected: 10. Then 3 of the 13 cards wait longer. A round is small already, so the learner does not see 50 at once.
- **Cards start by themselves.** [005](../005-daily-vocabulary-review/research.md) rejected this, because it could give surprise
  work. But it gave no other way to start a card. The limit and FR-005 keep the work small. A note in 005 will point here.
- **No timer.** Sona looks at the moments of FR-003. Rejected: a job in the background.

## Checks

1. Tests first, and they fail: `tests/integration/waiting-cards.test.ts`. They cover FR-001 to
   FR-008.
2. All tests, the type check and the builds.
3. By hand in Edge with made-up lessons: save words over the limit, see the text, review a new card, and see the waiting card come.
4. On a copy of a backup: the waiting cards start once, and the number of rows stays the same. The version before opens the data.
5. **[YES]** Commit. **[YES]** Deploy.

## Checked on the Mac (2026-12-26)

- 741 tests, the type check and the builds are good. The 9 new tests all failed before the fix.
- One old test said that a waiting card never starts. It now has no free place, so it still tests that a waiting card is not due.
- On a copy of the backup of 11:01: 13 waiting cards started, and due cards went from 25 to 38. They come last, the oldest first.
  All other cards and all row counts are the same, and a second visit changes nothing.
- The version before opened that copy after the change, and it shows the same 38 due cards.
- By hand in Edge, with made-up words and without keys: with 50 new cards, a saved word says "Saved. Its card comes later." After
  one review and a visit to Today, it says "In your deck". Undo of this word gives "In your deck" too.

## On the real server (2026-12-26, 12:56)

- The owner said yes in the chat. A backup was made first. The new version and the version before both opened a copy of the data.
- In that backup, 38 cards were active with 23 due, and 13 waited. The first visit to Today showed 36 due cards: 23 and 13.
- No error in the log.

## Not tested

- A phone, and the desktop app. On the live site only Today was opened, and the rows were not counted again after the start. The container test did not run again: no server file changed.
