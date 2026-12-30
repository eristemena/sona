# Small fix: Today fits on a phone, and a wide breakdown

**Created**: 2026-12-30 | **Status**: Live since 2026-12-30, tested by the owner. On 2026-12-29 the owner said yes to both parts ("Yes, change both") and to the drawing of Today ("Yes, it is OK"). A small fix without a phase number, so there is only this file.

Only the look changes. Nothing in the server, the database or the tasks for Claude. The price is $0.

## The problem

1. **"Break it down" in "Build from meaning", from 1200 px.** The reason stands under the word, as in the narrow note of Reading. But this sheet is wide, so the right half is empty and the rows are high.
2. **Today on a phone.** The first card and the lesson are so high that the two exercises are below the edge at 390 × 844 px.

## Part 1: the breakdown

- **FR-001**: On the page of "Build from meaning", from 641 px, a row MUST have three columns: at least 150 px, at least 200 px, and the rest, with 18 px between them. Until now this ended at 1199 px.
- **FR-002**: The note "Meaning" in Reading MUST NOT change. It is 360 to 510 px wide from 1200 px, so the page says which form it wants, not the width of the window.
- **FR-003**: A long word makes only its own row wider. A phone does not change.
- **FR-004**: Nothing may stay hidden behind the strip with "Build this line again".

## Part 2: Today, up to 640 px

From 641 px nothing changes.

- **FR-005**: A phone does not show "from (lesson)", "The other 22 can wait." and "sentence 7 of 30". A screen reader still hears the last one, because it cannot see the squares.
- **FR-006**: The distances and sizes:

| Part | Rule |
|---|---|
| Page | 20 px edge, also at the end. 16 px from the logo to the first sheet, 14 px between two sheets |
| First sheet | 18 px room at the top, 20 px at the sides, 16 px at the bottom |
| Word | Squares of at most 77 px, 14 px under the welcome line |
| Sentence | 20 px, line height 1.6, 10 px under the squares. The sound button keeps a touch area of 44 px |
| "Show the meaning" | Full width, 54 px high, 12 px under the sentence |
| Under it | "5 cards, about 2 minutes" in `--soft`, one row, no full stop, 8 px under the button |
| "Or keep reading" | 14 px room at the top, 16 px at the bottom. The label, and "Continue" on the right, 46 px high |
| Lesson name | Its own row, 20 px, bold. A longer name ends with "…". A screen reader hears all of it |
| Line of the lesson | 17 px, line height 1.55, at most two rows |
| Progress squares | Over the full width. Where they would be narrower than 4 px, there is one bar |
| Exercises | No change. They already have the right sizes |

- **FR-007**: Today without a card, or without a lesson, keeps its texts and has the same distances.
- **FR-008**: "finished" stays for a finished lesson. It stands to the right of the squares, because "Read again" has the first row.

## Special cases

| Case | What happens |
|---|---|
| A round of "Build from meaning" waits | Nothing on Today changes, as in [036](../036-round-waits/spec.md) |
| A long sentence, or 320 px | More rows, and the page scrolls |
| The sound fails | The reason stands under the sentence, as today |
| The end of Review shows a lesson too | It does not change |

## Tests

- `today-page.test.tsx`: the three texts, the full stop, "finished", the full lesson name, the bar for a long lesson.
- `exercise-after.test.tsx` and `breakdown-note.test.tsx`: three columns on one page, and the old form in Reading.
- A real browser: 390 × 844, 390 × 680, 320 × 640, and 640, 641, 1199, 1200 and 1440 px, light and dark, with invented texts.
- Reading and Today from 641 px, measured before and after: the same.

**Measured in the app**, at 390 × 844 px with the menu, with invented texts:

| Case | Before | Now |
|---|---|---|
| Sentence of one row | 1030 px | 817 px |
| Sentence of two rows, word of five syllables | 1111 px | 835 px |

Without the 20 px at the end this is 797 and 815 px. The drawing says 795 and 812 px. On 390 × 680 px the page scrolls by 137 px, and on 320 × 640 px by 308 px with the long card.

The place of each letter and each box was compared before and after on 51 pages: Today from 641 to 1440 px, the note in Reading from 390 to 1440 px, the end of Review, and "Build from meaning". Only "Build from meaning" from 1200 px is different.

## Known limits

- On a real phone the height was not measured. The address bar takes room too.
- From 641 px to about 700 px, a very long word beside two long Korean words leaves almost no room for the reason. It was so before, and this fix does not change it.

## Order of work

1. This file, the code with its tests, `DESIGN.md`, the pictures.
2. **[YES]** Commit, then the push. **[YES]** Deploy. The way back is `npm run deploy -- --back`.
3. **[YES]** The owner's test on the phone, and the last docs commit.
