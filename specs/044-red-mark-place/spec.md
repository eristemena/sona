# Feature Specification: The Right Place of the Red Mark

**Created**: 2027-01-01 | **Status**: Live since 2027-01-01, tested by the owner. The owner said yes to the spec on 2027-01-01, with the advice for A, B and C

**Input**: two faults that were found in the code in Phase 23. The owner said on 2027-01-01: "Yes, ask builder to fix the red marks". A small fix without a
phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | No card has a wrong mark today. Is the fix still wanted? | **Yes, the small one.** It is one short rule for all places, and a later card cannot get a wrong mark | No fix. This file then says why, and nothing else changes |
| B | The letters of the card stand only inside another word, such as 물 in 선물 | **No mark.** No mark is better than a wrong one. No card has this today | A mark from two syllables on |
| C | You edit a line, and only the ending of the card word changes: the card is 우산을, the new line has 우산이. Today the card is lost, after the question | **Not in this fix.** It is about losing cards, not about the mark. It can be its own small fix | In this fix too: Sona then looks for 우산, the basic form that it shows on the card |

## The problem

On a card, the word has a red mark in its sentence: a red line on Today, a red circle on both sides of a card in the round. The code takes the first place where
the same letters stand.

1. **Wrong place.** In "선물로 물을 받았어요. 물 주세요." the card 물 gets its mark in 선물.
2. **No mark.** When a line is edited, a card can move to a line that has only its basic form. The mark looks only for the word of the card, so there is none.

## The numbers

From a copy of the backup of 2027-01-01, 06:39. Only numbers were read, and the copy is deleted.

| | Cards |
|---|---|
| All cards | 63 |
| The mark is at the wrong place | **0** |
| No mark | **0** |
| The mark would move, or go away, with the new rule | 0 |
| More than one word on the card | 0 |
| One syllable | 2 |
| Saved with a basic form that is not the same as the word (the one that fault 2 needs) | 0 |

**Why it goes well**: a card is a word that the owner tapped, in its own line. So the word is always there, and mostly only once.

**How easily it can go wrong**: all lessons have 2186 words that can become a card, each counted once in its line. With **5** of them, the mark would be at the
wrong place. All 5 have one syllable. For words from two syllables it is 0 of 1905.

**Forms such as 먹다 and 먹었어요**: 34 cards are a verb or an adjective, and each has its mark. So no rule for such forms is needed.

## The fix

- **FR-001**: One function in `packages/domain` MUST give the place of a word in a sentence, or nothing. Today, both sides of a card in the round, and the moving
  of cards after an edit MUST use it.
- **FR-002**: It MUST look in this order, and take the first place that it finds:
  1. the word of the card as a whole word: 물 in "물 주세요"
  2. the start of a word, from two syllables on: 우산 in 우산을
  3. the same two steps with the basic form that is saved with the card
- **FR-003**: Without such a place there MUST be no mark (choice B). The sentence then looks like a sentence without a word, and nothing else changes.
- **FR-004**: Only the letters of the found word MUST be marked, as now: 우산 in 우산을. The card shows the same letters above the sentence.
- **FR-005**: Signs beside a word, a card with more than one word (비가 와요), and English words in a line MUST work too.
- **FR-006**: With two right places, only the first one MUST have the mark, as now.

**How a word start is found**: the letter before it is no letter. This needs no word cutter, so each browser gives the same answer, the answer of the server does not
change, and a page from before the update works as before. Checked on the same copy: for every word in all lessons it gives the same place as the word cutter.

**The rule of spec 043 stays.** For each of the 63 cards and each of the 529 lines, the new function and the rule of today agree on "this line has the word". Only
a card with more than one word would now be found too, and there is none.

## Not in this fix

- Choice C, when the owner takes the advice.
- The red words in a lesson from cards. They have their own saved list, and it is right.
- A change of how the mark looks.

## Data

No change of the database, no change of a server answer, no paid request. The way back is the version before.

## Tests, written first

Only invented lines.

1. **The function**: each step of the order, and that an earlier step wins. 물 beside 선물 and 물을, one syllable, 우산을, 비가 와요, signs and quotes beside the word,
   "K-pop" and "coffee를", numbers as in 3월, letters that are saved in another Unicode form, and no place at all.
2. **Today and both sides of a card** mark the same letters, for both faults. Without a place there is no mark, and the sentence is complete.
3. **The circle** still works when the word goes over two rows.
4. **Moving of cards**: all tests of spec 043 stay as they are.

`DESIGN.md` gets one line about which letters have the mark, in the same change.

## Checks by hand

- Today and both sides of a card in a real browser at 390, 768 and 1440 px, light and dark, with invented cards.
- All tests, the type check and the builds.
- The owner, after the deploy: a card on Today and in a round, on the Mac and on the phone.

## Steps with their own yes

1. **[YES]** This spec, with the choices A, B and C.
2. **[YES]** The code, with `DESIGN.md` in the same change.
3. **[YES]** The commit.
4. **[YES]** The deploy.

## Checked after the code

- The new tests failed first, for both faults. Now all 2920 tests in 213 files pass, with the type check and the builds.
- **The finished function on a new copy of the same backup** (only numbers, the copy is deleted): all 63 cards have their mark at the same letters as before. For
  each word of all lessons it gives the same place as the word cutter.
- **Edge at 390, 768 and 1440 px, light and dark, on a test server with three invented cards**: 물 beside 선물, 우산을 in a line with 우산이, and 비가 와요. Today, the front
  and the back have the mark at the same letters. 비가 와요 over two rows has a circle in each row. Nothing is wider than the page.
- One old test gave the word to the squares. It now gives the place.
- **The owner, on the live site on 2027-01-01**: "All good".
