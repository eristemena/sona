# Small fix: the red meaning says only what the word means

**Created**: 2026-12-29 | **Status**: Live since 2026-12-29, tested by the owner. The owner accepted the choices A to D as advised ("Accept all four"). A small fix without a phase number, so there is only this file.

**From the owner, 2026-12-29**, about the red meaning in the note of a word: "i meant this part, it looks gibberish".

## What the owner will see

An invented example: 사진을 in 공원에서 사진을 찍었어요, with Indonesian meanings.

| Place | Today, sometimes | New |
|---|---|---|
| The red meaning | foto (사진 찍다: memotret) | **foto** |
| "Explain grammar" | Can say it or not | Also says that 사진을 찍다 as a whole is "memotret" |
| A short bracket that helps | kamu (sopan) | No change |

Nothing else in the note changes. No wait, and no new price.

## Why it happens

- The question for Claude (`word-prompts.ts`) says "at most 6 words" and "no explanation". It does not say "no Korean", and nothing about brackets.
- The code only checks that the meaning is not empty and, for Indonesian, that it is not in English (`claude-text.ts`, `explain`). A meaning in Latin letters with some Korean in it passes. So nobody stops it, and the note shows the text as it is.

## How often

Counted on 2026-12-29 in a copy of the backup of 14:29. Only numbers were read, and the copy is deleted.

| Saved meanings | All | With Korean | With a bracket, no Korean | Of these, more than 2 words in it |
|---|---|---|---|---|
| Words, English | 394 | 2 | 102 | 24 |
| Words, Indonesian | 193 | 3 | 43 | 4 |
| Cards, English | 52 | 0 | 10 | 3 |
| Cards, Indonesian | 56 | 0 | 3 | 0 |

- All 5 are from Claude, which wrote 312 of the 587 answers. So it is about 1 in 60.
- In 4 of the 5, the Korean is only inside a bracket, and a good meaning is left without it. In 1 it stands outside.
- The word from the owner's screenshot came after this backup, so it is not in these numbers.

## Choices A to D

| | Question | Decided | Not chosen |
|---|---|---|---|
| A | Which brackets go away? | **Only the ones with Korean in them.** The others stay as they are, such as "kamu (sopan)" | All brackets. Then "you (polite)" and "you (casual)" look the same |
| B | Does Claude also get a clearer rule, for both languages? | **Yes.** The code can only see Korean. It cannot see a long explanation in Indonesian. It needs a paid test, **about $0.12** | Only the check in the code. $0, and the question stays as it is |
| C | The answers that are already saved | **Sona leaves the bracket out when it shows the answer.** Free, at once, and the saved text does not change | Ask Claude again at the next tap. About $0.005 and a wait for each, and nothing is better |
| D | Korean outside a bracket | **It shows as today.** It was 1 in 587, and the new rule asks Claude not to do it | Ask one more time. Another $0.005, and the learner waits about twice as long |

## Requirements

### In the code

- **FR-001**: The meaning of a word MUST show without each bracket that has a Korean letter in it, `( )` and `[ ]`. The space before the bracket goes too. When no bracket goes away, the text MUST stay letter for letter.
- **FR-002**: When no Latin letter is left without the bracket, the whole text MUST show, as today. The meaning is never empty.
- **FR-003**: This happens when an answer is given to the page: a new one, a saved one, and one with grammar. All three go through `toWordLookupResult`, so it is one place. The saved text MUST NOT change, so `--back` works.
- **FR-004**: There MUST be no new request to Claude, no new error and no new wait.
- **FR-005**: "Add to deck" saves the text that the note shows. So a new card gets the clean meaning by itself. Cards that are there MUST NOT change: none has the problem in the backup, and the owner can have typed the text. A card made after the backup, before this fix, can have the old text. The owner corrects it by hand with the edit form of the card in Review.

### In the question for Claude (choice B)

- **FR-006**: Only the one line about the short texts changes, in both languages. The new part about the meaning:
  > meaning is the Indonesian of the tapped word as it is used in this sentence, at most 6 words, without Korean letters. It gives only the meaning, and does not name or explain a phrase. A bracket has at most 2 words, and only says how polite the word is or who is meant, such as "kamu (sopan)".

  In English the language is "English" and the example is "you (polite)". The rule says "as it is used in this sentence" and not "itself", because "itself" pulls towards the dictionary: 들어요 in 마음에 들어요 must not become "masuk".
- **FR-007**: With grammar, one sentence more:
  > When the word belongs to a fixed phrase in this sentence, grammarExplanation also says what the whole phrase means.
- **FR-008**: 024 asks that the English task text stays letter for letter. 032 already changed it for this task. It changes here again, **only for a word and a word with grammar**. `prompts-unchanged.test.ts` gets the new text for these 5 cases (3 English, 2 Indonesian), and all other tasks MUST stay letter for letter.
- **FR-009**: The sentence "not as a dictionary gloss" stays. It makes Claude take the sense of this sentence, such as "naik" or "terbakar" for 타다.

## Other short texts

Only counted, nothing changes here.

| Text | Problem? |
|---|---|
| Basic form in brackets, "dari 바쁘다 (sibuk)" | No. A bracket is already refused, and 0 of 53 saved ones have Korean |
| Basic form on cards | No. 0 of 108 |
| Meanings that Claude writes for cards | No. 0 of 56. The question has no rule about Korean either, so it can happen |
| Rows of "Break it down" | No. 0 of 78 |
| Names of patterns | Korean is wanted there, such as "-고 싶다" |
| Politeness of a word | 3 of 394 English ones have Korean in a bracket, 0 of 193 Indonesian ones |

The last row looks the same as this problem, but small and grey. It can come later, if the owner wants it.

## Tests

All with invented lines, first against the code of today, to see them fail.

- The function: Korean in a round and in a square bracket, two brackets of which one stays, a bracket in the middle, only a bracket, Korean outside, a text without Korean that stays letter for letter
- The note: a new answer, a saved one, and one after "Explain grammar". The saved row is the same after it
- "Add to deck" saves the clean text, in both languages
- The number of requests to Claude is the same as before

**Paid test, only with choice B and the owner's own yes:** 12 words in invented sentences, each in both languages, half of them with grammar. 24 questions, about $0.005 each, so **about $0.12. It stops before $0.20.**

| Kind | Words | Good is |
|---|---|---|
| A word in a fixed phrase | 4, such as 사진을 in 사진을 찍다 | Only the word: "foto" |
| A phrase where the words alone do not help | 3, such as 들어요 in 마음에 들어요 | A meaning that fits the sentence, not "masuk" |
| A part of a pattern | 3, such as 먹고 and 싶어요 in 먹고 싶어요 | The meaning of this part |
| A word with two senses | 2, such as 타다 | The sense of this sentence |

In all 24: no Korean and no explanation in the meaning. With grammar, the first two kinds also say what the whole phrase means.

**Result, 2026-12-29:** 24 questions, $0.148 (about $0.006 each, a bit more than the guess). No Korean in any meaning, and none is longer than 6 words. 22 of 24 are good. With grammar, all 7 explanations of the first two kinds say what the whole phrase means.

| Not good | Claude wrote | Better |
|---|---|---|
| 났어요 in 화가 많이 났어요, Indonesian | (marah) muncul | marah |
| 먹었어요 in 겁을 먹었어요, Indonesian | jadi merasa (takut) | jadi takut |

Both are the kind where the words alone do not help. In English they are good: "got angry" and "got scared".

**The owner's test:** tap the word from the screenshot again. The red text has no Korean, and it comes at once. If that word is on a card, look at the card too.

## Order

It is very small: one function, one line of the question, and tests. No screen changes. It can go **before** "Today on a phone, wide breakdown". The two do not touch the same code, but they use the same folder, so they run one after the other.

## Known limits

- In a phrase such as 화가 나다, the Indonesian meaning of the verb can still sound strange. "Explain grammar" says what the whole phrase means.
- Korean outside a bracket still shows (choice D).
- A saved explanation without Korean, such as "foto (dalam arti memotret)", stays. After "Clear", the word is asked again with the new rule.
- Claude can still break the rule. The Korean in a bracket is then left out by the code.
