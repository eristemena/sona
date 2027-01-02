# Feature Specification: Keep a Card When Only Its Ending Changes

**Created**: 2027-01-02 | **Status**: Live since 2027-01-02, tested by the owner. The owner said yes to the spec on 2027-01-02, with the advice for A, B, C and D

**Input**: choice C of [The right place of the red mark](../044-red-mark-place/spec.md), which was left out there. A small fix without a phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | The card is 우산을, the line now has 우산이. What does the card show? | **It stays 우산을**, with the new sentence. Its meaning, its way to say it, its explanation and its sound were made for 우산을 | It becomes 우산이. Then the way to say it and the explanation are wrong until a paid request makes them again, and the sound is a new paid clip |
| B | Words of one syllable: 물을, then 물이 (4 cards) | **The question stays.** 종 + 이 is also 종이 (paper), 길 + 이 is also 길이 (length), 불 + 만 is also 불만 (complaint) | They stay too. In the lessons of today this is never wrong, but a later one can be |
| C | Verbs and adjectives: 먹었어요, then 먹어요 (34 cards) | **The question stays.** There is no sure rule, and the meaning on the card would not fit: "ate" beside a sentence with "eat" | A long rule with all verb forms. In the test it was wrong 6 times in 76 |
| D | A lesson from your cards: the red word in an edited line is lost in the same way, without a question | **Not in this fix.** Only the red mark in this lesson is lost, no card and no date | In this fix too |

**With the advice, this fix helps 14 of the 63 cards.** The other numbers are below.

## The problem

A card is 우산을. The owner changes its line, and the line now has 우산이. Sona looks only for 우산을, so it asks: "1 card will be lost: 우산을." After "Save anyway" its dates and ratings are gone,
but the word is still there. A test shows it.

The basic form 우산 is saved with the card since [the kind of the word](../032-word-type/spec.md), but the move does not read it.

## The numbers

From a copy of the backup of 2027-01-02, 10:29. Only numbers are written here, and the copy is deleted.

| Cards | | When only the ending changes |
|---|---|---|
| Nouns and pronouns from two syllables, saved with an ending | **14** | Lost now. **They stay with this fix** |
| Words from two syllables that are saved without an ending | 10 | They stay now |
| Words of one syllable | 5 (4 are a noun or a pronoun) | The question, as now (choice B) |
| Verbs and adjectives | 34 | The question, as now (choice C) |
| All | 63 | All 63 have a clear basic form |

**How often the rule is wrong.** It was tried with the basic forms of all cards and of all words that were tapped, against the 1042 different words of all lessons:

| Rule | Says "the same word" | Wrong |
|---|---|---|
| Noun, from two syllables | 92 times | **0** |
| Noun, one syllable | 42 times | 0 |
| Verb or adjective, a trial rule with about 100 endings | 76 times, for the words with a saved basic form | **6** |

The rule for nouns rightly refuses longer words, as 사진첩 for 사진.

## The fix

### The same word

- **FR-001**: One function in `packages/domain` MUST say where a word stands with another ending. The move and the red mark MUST both use it.
- **FR-002**: It MUST work only for a noun, a name, a pronoun or a number with a saved basic form of two syllables or more.
- **FR-003**: A word of the line is the same word when it is the basic form alone, or the basic form with exactly one ending of this list. The ending MUST fit the sound before it.

| The basic form ends in | Endings |
|---|---|
| A consonant | 은, 이, 을, 과, 이랑, 이에요, 이었어요, 이야 |
| A consonant, but not ㄹ | 으로, 으로는, 으로도 |
| A vowel | 는, 가, 를, 와, 랑, 예요, 였어요, 야 |
| A vowel or ㄹ | 로, 로는, 로도 |
| Any sound | 의, 에, 에는, 에도, 에서, 에서는, 에서도, 에게, 에게는, 에게도, 에게서, 한테, 한테는, 한테도, 한테서, 께, 께서, 도, 만, 부터, 까지, 보다, 처럼, 마다, 밖에, 요, 이요, 입니다, 입니까, 이다, 이고, 인데, 인데요 |

- **FR-004**: These are not in the list, because they can make another word. Then the question comes: 하고 (공부하고 is a verb), 나 (언제나 is "always"), 들, and short forms such as 이건.
- **FR-005**: A few words look like a noun with an ending, but are words of their own. They MUST NOT count: 만화가, 정치가, 제주도, 경기도, 지하도, 만족도, 신뢰도, 수학과, 과학과, 고양이.

Examples: 우산이, 우산도 and 우산입니다 are 우산. 우산꽂이, 새우산이 and 우산가 are not. 나이 is not 나, and 사과 is not 사.

### Where the card goes

- **FR-006**: All steps of today MUST come first and stay as they are. Only a card that would be lost looks for its basic form. So no card goes to another line than today.
- **FR-007**: It MUST look only in the new and changed lines at the old place of its line. In all other lines the word itself must stand, as now. When no old line stays, the whole text is the old place.
- **FR-008**: When two lines have it, the one that is most like the old line gets the card, then the first, as in [spec 043](../043-edit-as-text/spec.md).
- **FR-009**: This MUST hold for the text, for the list, for a page from before, for a card that waits and for a known one. A second and a third edit MUST work too: 우산을, 우산이, 우산도.
- **FR-010**: Without a clear basic form the question MUST come, as now. Sona MUST NOT ask Claude.

### What the card shows

- **FR-011** (choice A): The word of the card stays. It gets the new sentence, and the old translation goes away, as for each card that moves. Dates, ratings, meaning, kind and sound stay.
- **FR-012**: The red mark MUST stand at the basic form in the new sentence: 우산 in 우산이, the first place only. It is the same on Today and on both sides of the card. A card that has a mark now MUST keep it
  at the same letters, because the word itself always comes first.

### The question

- **FR-013**: It MUST name only the cards that really go. Its text stays. "Its word is not in the new lines" is still true: a card comes in it only when Sona did not find its word.

## What the learner sees in Reading (choice A)

- A tap on 우산이 in the edited line offers "Add to deck", as now for each word with another ending. So 우산이 can become a second card.
- When 우산이 already has its own card, both cards stay, and nothing is joined. No rule of the database stops it. The tap shows the card 우산이.
- With the other way of choice A, the tap says "In your deck". But with a second card 우산이, two cards would have the same word.

## Limits that stay

- **The explanation on the card** can speak about the old ending. "Edit card" can change it. It is the same since spec 043.
- **Words that look the same** cannot be told apart: 사과 is an apple and an excuse. This is also so today.
- **The list of FR-005 is not complete.** A missing word joins wrongly only when it stands at the old place of the card, in the place of the noun itself.
- **After the edit in a lesson from your cards**, 우산이 is not red (choice D).
- **A page from before the fix** shows the moved card without its red mark until it is loaded again. Saving from it works as new, because the server decides.

## Data

No migration, no new column, no change of a server answer and no paid request: the basic form is already sent with each card. The review load stays the same.

**The version before** opens the data. A moved card has its dates and its new sentence there, only without the red mark. When its line changes again there, the question comes.

## Tests, written first

Only invented lines.

1. **The fault**: 우산을, then 우산이. It fails now.
2. **The rule**: each ending of the list with a fitting and a wrong sound, the words of FR-004 and FR-005, 우산꽂이, 새우산이, 나이, 사과, one syllable, verbs, signs beside the word, and letters that are saved in parts.
3. **The way**: the word itself in another line comes before the basic form at the old place. The basic form in another line does not count. Two pieces, and the word two times in a line.
4. **The card**: dates, ratings, meaning and sound stay. A waiting and a known card, three edits, Undo of a rating after the edit, and a second card 우산이 in the same line.
5. **No clear basic form**: `unclear`, no row, and "coffee를". The question comes, and no request goes out.
6. **The question** names only the lost one of two cards.
7. **The mark** on Today and on both sides, and that it jumps over 우산꽂이.

`DESIGN.md` gets the rule in the same change, under "Cards" in Edit lesson and under "The red mark of the word".

## Checks by hand

- All tests, the type check and the builds.
- The finished rule on a new copy of the backup: all marks stay at the same letters. Only numbers, and the copy is deleted.
- A real browser on a local copy with invented cards, at 1440 px and at 390 x 844 px: change an ending in the text and in the list, then remove the word.
- The version before on the new data.
- The owner, after the deploy: change the ending of a noun in a line with a card.

## Steps with their own yes

1. **[YES]** This spec, with the choices A to D.
2. **[YES]** The commit of the code, with `DESIGN.md`.
3. **[YES]** The deploy.

## Checked after the code

- The new tests failed first: 21 of them on the old code. Now all 3243 tests in 224 files pass, with the type check and the builds.
- **The finished code on a new copy of the same backup** (only numbers, the copy is deleted): all 63 cards have their mark at the same letters as before. Then the ending of each card word was
  changed in its line, one card at a time, with the real saving and then taken back:

| Cards | Stay, old code | Stay, new code |
|---|---|---|
| Nouns and pronouns from two syllables | 4 of 17 | **17 of 17** |
| Nouns and pronouns of one syllable | 3 of 4 | 3 of 4 |
| Verbs and adjectives | 11 of 34 | 11 of 34 |
| Adverbs | 7 of 8 | 7 of 8 |

  The cards that stay with the old code have their word in another line too, or it is saved without an ending. No other card was lost.
- **Edge without a window, the built app, invented lessons, at 1440 x 900 and 390 x 844 px**: an ending changed in the text and in the list comes without a question. The card has its old dates
  and the new line. The mark is at the same letters on Today and on both sides, and it jumps over 우산꽂이. When a word is really gone, the question names only its card.
- **The real code of the version before on the new data**: the card is there with its new sentence, a rating works, and the question comes again. Then the new version: the card stays.
- **The owner, on the live site on 2027-01-02**: "Good".
