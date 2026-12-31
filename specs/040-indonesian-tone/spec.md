# Small fix: the Indonesian keeps the tone, and 11 px between the rows

**Created**: 2026-12-30 | **Status**: Live since 2026-12-31, tested by the owner. The longer list of casual words (FR-005) came later on that day, and is live and tested too. The owner accepted this spec on 2026-12-30. A small fix without a phase number, so there is only this file.

**From the owner, 2026-12-30**: a polite question had a meaning with "ngapain", and 여러분 was "kakak-kakak" in it. For the choices A to D below, and for the rows in Reading: "yes to all, and the 11 px too".

All examples here are invented.

## What the owner will see

| | Today, sometimes | New |
|---|---|---|
| 여러분, 지금 뭐 하세요? | Kakak-kakak lagi ngapain? | **Teman-teman sedang apa?** |
| 저는 아직 안 먹었어요. | Aku belum makan. | **Saya belum makan.** |
| 야, 너 뭐 해? | Eh, kamu lagi ngapain? | No change. It is casual in Korean too |
| Rows of squares in Reading, on a computer | 8 or 11 px apart, by the width of the window | **Always 11 px** |

# Part 1: the tone

## Why it happens

- The rules for Claude already forbid "ngapain" and "aku" with 요. Claude still breaks them sometimes, and nothing in Sona looks at it.
- The rules say nothing about a group such as 여러분. But they say: to a stranger, use a word such as Kak, Bu or Pak.
- The rules name "mau apa" as the short, usual words. For 뭐 하세요? that does not fit, because it asks what somebody does now. If this pushes Claude to "ngapain", the code cannot tell. The paid test can.

**How often**, in a copy of the backup of 2026-12-30, 19:53 (only numbers were read, and the copy is deleted): 4 of 143 polite lines have a casual word, 3 of them in songs. 0 of 137 answers for words, and 0 of 52 cards. The line of the owner is newer.

## Decided by the owner (2026-12-30)

| | Question | Decided |
|---|---|---|
| A | Does Claude get two new rules? | Yes. It needs the paid test |
| B | Does Sona check each line? | Yes, songs too. Only the meanings of lines |
| C | What happens with a refused line? | Claude is asked once more. Then Sona shows what it has |
| D | The wrong lines that are saved? | Only these are made again, after a yes to the number and the price |

## Requirements

### A. The rules for Claude

- **FR-001**: `INDONESIAN_STYLE` gets one rule for a group, directly after the rule about an older person or a stranger:
  > A group, such as 여러분, is teman-teman or kalian, and hadirin only in a formal speech. When a word says who they are, as in 승객 여러분, use that word: para penumpang. Never write kakak, bapak or ibu for a group, unless the Korean says so.

  The sentence about 승객 여러분 is new. Without it, an announcement could become "teman-teman".
- **FR-002**: It gets one more rule, directly after "mau apa", which stays:
  > A polite question with 뭐 해요 is never "ngapain". For now it is "sedang apa", and for a habit "biasanya melakukan apa".

  Changed by the owner after the first paid test. The first text spoke only about "now", and a question about a habit still got "ngapain".
- **FR-003**: All else in the questions stays letter for letter, in both languages. In `prompts-unchanged.test.ts`, the new text is typed by hand in the 4 Indonesian cases that have these rules.

### B. The check

- **FR-004**: The check looks only at the Indonesian meanings of lines, songs too. English, words, cards, exercises and breakdowns get none.
- **FR-005**: When **each** sentence of the Korean is polite or formal, a meaning with one of these whole words is refused: nggak, banget, ngapain, ngantuk, aku, gimana, gitu, gini, gak, ga, enggak, udah, aja, pengen, kalo, emang, kayak, makasih, ngomong, deh, dong. Capitals do not matter.
  - The words from "gimana" on came on 2026-12-31. The owner saw "Gimana" in the meaning of a polite question, after the first deploy. "Gimana" is now an example in the rules for Claude too.
  - Words such as kenapa, cuma and lagi are not on the list. A polite person says them too, or they have a second meaning.
  - The end of a name after a hyphen, such as Insa-dong, does not count.
  - Polite: the sentence ends with 요 or 죠. Formal: with ㅂ니다, 습니다, ㅂ니까, 습니까, 십시오 or ㅂ시다. (으)니까 is "because", and is not formal.
  - After this ending, a word to call somebody can stand: "뭐 하세요, 여러분?" Calls and sounds alone, such as "여러분!", "네!" and "와!", are no sentence.
  - One casual or unfinished sentence is enough, and the casual words are not checked.
- **FR-006**: In a line of **any** tone, kakak-kakak, bapak-bapak and ibu-ibu are refused when the Korean has 여러분 and no word for such a person. These words are 언니, 오빠, 누나, 형, 선배, 어머니, 아버지, 엄마, 아빠, 부모, 아주머니, 아저씨, 할머니, 할아버지, 이모, 삼촌, 어르신, 선생님, 사장님, 신사 and 숙녀, also with another ending.
- **FR-007**: Words in quotation marks do not count, in both languages.
  - When the Korean has them and the Indonesian does not, or when one mark is missing, the check cannot see who says what. Then it refuses nothing.
  - **New here:** a line that is one quotation as a whole, such as "지금 뭐 하세요?", is checked as if the marks were not there. A lesson with a talk has many of these.
- **FR-008**: `politenessOf` does not change, because the exercises use it.

### C. A refused line

- **FR-009**: The good lines of an answer are saved at once, and a tap on one of them does not wait for the refused ones.
- **FR-010**: All refused lines of one request go in **one** more question, with their neighbours only to read. **New here:** this question also names the refused words of each line, so Claude does not write them again.
- **FR-011**: When the second answer of a line is good, it is saved. When it is refused again, is missing, or the question fails (no connection, limit reached), the **first** answer is saved and shows, without a message. There is never a third question.
- **FR-012**: Two taps at the same time, on a good or a refused line, never pay twice. A second question counts for Sona's limit, as every question.
- **FR-013**: A line that is missing or wrong in the first answer for another reason works as today: the others are saved, and the next tap asks again.
- **FR-014**: The page can wait for both questions. Each has at most 60 seconds, and the server allows 150.

A second question costs at most about $0.005. Only the refused lines wait some seconds longer.

### D. The lines that are saved already

After the deploy, in this order:

1. The check looks for them in fresh data. It reports only the number, the price, and if the line of the owner is among them (yes or no). Never a text. **If that line is not among them, the check is not ready, and nothing is deleted.**
2. The owner says yes to the number and the price.
3. A backup.
4. Exactly these meanings are deleted, with their prepared exercises (question 2), and only when their text is still the same. The next tap on "Meaning" makes them again.

What depends on such a meaning:

| | What happens |
|---|---|
| A breakdown | It belongs to the old meaning, and does not show with the new one. The next tap on "Break it down" makes a new one, about $0.01 |
| A prepared exercise | A new round does not take it. Claude prepares the line again, about $0.01 |
| An open round of "Build from meaning" | It keeps its own copy of the old text. Its exercise is deleted too, so the round leaves this line out |
| The note of a tapped word | Until the meaning is there again, it shows the translation that came with the word. That one can have the same fault |
| Cards, the voice, the saved place, study days | Nothing |

`apps/server/dist/wrong-tone-command.js` does 1 and 4: `count <line> <words>`, then `delete <line> <words> <fingerprint>`. The line and its wrong words are one that a person saw. If it is not found, nothing can be deleted. The fingerprint is of the texts that were counted, so another list is never deleted.

**Done on 2026-12-31:** 3 lines in 3 lessons, with the line of the owner. They are deleted with 1 prepared exercise, after a backup. A new count gives 0. To make all of it again costs at most about $0.05.

**Again on 2026-12-31, with the longer list:** 1 line in 1 lesson, the one that the owner saw. It is deleted after a backup, and a new count gives 0. To make it again costs about $0.01.

The owner was told about $0.05 for this step. The real number comes first.

# Part 2: 11 px between the rows

## Why it happens

`lesson-sentence.tsx` takes 8 px when a square is smaller than 41 px. That was meant for a phone. But a square is a little smaller on a computer too, when 20 of them just do not fit. Calculated from the code. Measured in Edge at 900, 1200, 1440 and 1920 px, and it is so:

| Window | Squares | Rows today |
|---|---|---|
| 847 to 926 px (with a scroll bar 862 to 941 px) | 37 to 41 px | 8 px |
| 1200 to 1262 px (with a scroll bar 1200 to 1277 px) | 37 to 41 px | 8 px |
| From 1440 px, only with a scroll bar | 40.8 px | 8 px |
| All others from 641 px | 41 px | 11 px |

The first row is new. The plan had only the two others.

## Requirements

- **FR-015**: In Reading, the rows stand 8 px apart up to 640 px, and 11 px from 641 px. Only the width of the window decides, in CSS with the breakpoint that is there. The size of the squares does not change.
- **FR-016**: The space between two paragraphs keeps its height: 52 px with squares from 641 px, and 45 px on a phone.
- **FR-017**: The page never shakes. The free room for the scroll bar (`4b3d2f5`) stays, and the space between the rows changes no width.
- **FR-018**: `DESIGN.md` says that the window decides, not the size of the square.

**This changes too:** in a window of about 429 to 640 px, Reading has 11 px today and gets 8 px. That is a very large phone, or a very narrow window on the Mac. It follows from "8 px up to 640 px".

# Questions for the owner

**Decided on 2026-12-30, both as advised: 1 is "No", 2 is "Yes".**

| | Question | Advice | Other way |
|---|---|---|---|
| 1 | Today and Review have the same line of code (`text-squares.tsx`). Do they change too? | **No.** From 641 px their squares are never smaller than 41 px, so the rows are 11 px apart already. The narrowest place has 402 px, and 401 are enough | The same rule there. On a computer nothing changes. In windows of about 457 to 640 px the rows go from 11 to 8 px |
| 2 | In step D, do the prepared exercises of these lines go too? | **Yes.** Then an open round leaves such a line out, and the old text is gone. It costs nothing more, because the line is prepared again in both cases | Only the meanings. An open round can show the old text until it is over |

# Tests

First written against the code of today, to see them fail. Only with invented lines.

- **The check**: polite, formal, casual and mixed lines. 가니까 and 갑니까. A call after the ending. 여러분 with and without 언니 or 승객. Quotation marks in both languages, in one only, not closed, and around the whole line. "aku" inside another word, such as "mengaku". A song without full stops
- **A refused line**: good lines are there before the second question ends. The second answer is good, refused, missing, or fails. The limit is reached. Two taps, on the same and on two lines. An edit in the meantime. The number of requests in each case
- **English**: the same requests and the same texts as before
- **The deleting (D)**: an open round, a breakdown and a card, before and after, with question 2 as decided
- **The rows**: the class for both widths, the 52 and 45 px, and the free room for the scroll bar
- **A real browser**, before and after: 390, 641, 900, 1200, 1280, 1440 and 1920 px, with and without a scroll bar

**The paid test, only with its own yes:** about 26 questions, about $0.35, and it stops before $0.45.

| What | Old rules | New rules |
|---|---|---|
| 40 lines: groups, polite questions, quotation marks, casual, formal and mixed lines, an invented song | 3 times | 3 times, with the second question for refused lines |
| 6 words, 10 cards | once | once |
| 5 exercises, 3 breakdowns | – | once |

It passes when no polite line has a casual word, each group is right, casual lines stay casual, and the owner finds the other meanings as good as before.

**Done on 2026-12-30 and 2026-12-31, $0.58 together:**

| | Lines that the check refuses, of 120 answers | Price |
|---|---|---|
| Old rules | 2 | in the $0.40 below |
| New rules, first text of FR-002 | 2 at first, 1 after the second question: 여러분, 주말에 보통 뭐 해요? | $0.40 for 25 questions, with the words, cards, exercises and 2 breakdowns |
| New rules, second text of FR-002 | **0** | $0.07 for 3 questions, only the lines |
| The same, with "gimana" in the rules, the longer list and 9 more lines | **0 of 147 answers** | $0.11 for 6 questions, only the lines |

The third breakdown was not asked, because of the price stop. The words, cards, exercises and breakdowns were asked with the first text of FR-002, not with the one of today.

**The owner's test, after the deploy:** the meaning of the line from the screenshot, and the rows in Reading on the Mac.

# Known limits

- Only the words of FR-005 and FR-006 are refused. "-ku" and other spoken words are not on the list. The rules for Claude forbid them, but the code does not see them.
- When Claude writes a refused word twice, the learner still sees it.
- A song line that ends in the middle of a sentence is not checked for casual words.
- After step D, a word on such a line can show the old translation until "Meaning" is tapped once in that lesson.
