# Feature Specification: Words That Only Look Like a Verb

**Created**: 2027-01-03 | **Status**: Live since 2027-01-03, tested by the owner. Accepted on 2027-01-03, with the advice for A, B and C

**Input**: the owner searched for 살다 (to live), and a line with 사실 (actually) was in the results. A small fix of [the word search](../050-word-search/spec.md) without a phase number, so there is only this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | Common words from two syllables, such as 사실, 사진, 하나, 하지만 | **A list in the code.** These words are never a form of a verb, unless a lookup says so | Only the lookup helps, as now. Each of these words must be clicked once |
| B | Ten common words of one syllable: 안, 참, 전, 날, 돈, 문, 팔, 딸, 땀, 봄 | **In the list too.** 안 (not) is now found by 알다 (to know) | Not in the list. Then 알다 still shows lines with 안 |
| C | 잘 (well) is also a form of 자다 (to sleep): 잘 때 | **Not in the list.** Both are common. A search for 자다 can show a line with "well" | In the list. Then 자다 does not find 잘 때 |

## The problem

The rule looks only at the form of a word. 살다 has a polite form 사시다, and from that comes 사실. So Sona takes each 사실 for a form of 살다, until 사실 was looked up once.

It goes wrong in two ways:

| The owner types | Now | Right |
|---|---|---|
| 살다 | Lines with 살아요, and lines with 사실 | Only 살아요 |
| 사실 | The title can say 사다 or 살다, with lines of these verbs | "1 line with 사실" |

More words with the same problem: 사진 (photo) is found by 사다, 남자 (man) by 남다, 하나 (one) and 하지만 (but) by 하다, 그리고 (and) by 그리다.

## The numbers

From a copy of the backup of 2027-01-03, 03:30. Only numbers are written here, and the copy is deleted. 30 lessons, 605 lines, 1463 different words. A trial rule was tried with 358 verbs: the ones Sona knows from these lessons, and about 320 common ones.

| | Now | With A | With A and B |
|---|---|---|---|
| Results of all 358 searches together | 933 | 914 | **908** |
| Words of the list in the lessons, with their particles | | 20 | 29 |
| Of these: typed, and Sona reads a verb | | 6 now, 0 after | 10 now, 1 after |
| Right forms of verbs found | 120 of 122 | 120 of 122 | **120 of 122** |
| All other right words found | 156 of 159 | 156 of 159 | **156 of 159** |

- So 25 results go away. **No word that Sona knows as a verb is lost.**
- The 25 lines were not read, only counted. They go because of a word of the list.
- One search took about 2 ms, as now.

## The fix

- **FR-001**: `packages/domain` MUST have a list of words that only look like a verb. Without a lookup, such a word MUST NOT count as a form of a verb. This MUST hold for the lines, the red marks, the lessons by name and the number in the word note, because all use the same rule.
- **FR-002**: The list, with the choices A and B:

| | Words |
|---|---|
| From two syllables | 사실, 자신, 대신, 거실, 사진, 편지, 남자, 나라, 하나, 하지만, 그리고, 가게, 감기, 바람, 기름, 피자, 피곤, 실수, 절대, 적어도, 나름, 내가, 나는, 저는 |
| One syllable | 안, 참, 전, 날, 돈, 문, 팔, 딸, 땀, 봄 |

- **FR-003**: It MUST hold also with a particle that fits: 사실은, 사진이.
- **FR-004**: **A lookup is stronger than the list**, as in FR-002 of spec 050. When Sona knows from a card or a lookup that the word is a verb there, 살다 finds it.
- **FR-005**: A verb that begins with the word itself MUST NOT lose its forms: 대신하고 is of 대신하다, 팔고 of 팔다, 참아요 of 참다. 하나요 stays of 하다, because "어떻게 하나요?" is a common question.
- **FR-006**: When the owner types a word of the list, Sona MUST read it as that word, and not as a verb. The title says "1 line with 사실". With a particle it is the same word: 사진이 is 사진.
- **FR-007**: The rule for cards (spec 049) MUST NOT change.

### Not in the list, on purpose

Both readings are common, so the search shows both, as now:

- 산, 살, 온, 해, 줄, 선, 건, 잔 and 잘.
- 사고 (accident, and 사고 싶어요), 가지 (kind, and 가지 마세요), 자기 (oneself, and 자기 전에), 잡지 (magazine, and 잡지 마세요), 사자 (lion, and "let's buy"), 타자, 보라.
- Words that come from the verb itself: 그림 of 그리다, 걸음 of 걷다, 도움 of 돕다.

## Limits that stay

- **The list is not complete.** It comes from about 770 common words against about 320 common verbs. Another word can still be wrong. A click on it makes it right, as now.
- **Some real verb forms are not found any more**, until they are looked up: 나는 in "하늘을 나는 새" (a bird that flies), 가게 in "가게 됐어요", 사실 in "할머니가 사실 집". They are much less common than the other meaning.

## Data

No migration, no change of a server answer, no paid request and no new package. Nothing on the screen looks different, so `DESIGN.md` gets one sentence under "Word search". The version before opens the same data.

## Tests, written first

Only invented lines.

1. **The fault**: 살다 with a line with 살아요 and a line with 사실. It fails now.
2. **Each word of the list**, typed and as a wrong result of its verb, also with a particle.
3. **A lookup wins**: 사실 is known as 살다 in one line. That line is found.
4. **FR-005**: 대신하고, 팔고, 참아요, 날아요, 전하고.
5. **Not in the list**: 사고 싶어요 is found by 사다, 가지 마세요 by 가다, 잘 때 by 자다.
6. **The word note**: the number in "In 5 other lines" is the same as in the Library.

## Checks by hand

- All tests, the type check and the builds.
- The finished rule on a new copy of the backup, only numbers. The right forms must stay at 120 of 122 and 156 of 159. The copy is deleted.
- The owner, after the deploy: 살다 again, and then 사실.

## Steps with their own yes

1. **[YES]** This spec, with the choices A to C, and the start of the code. *"Yes, start the code", 2027-01-03*
2. **[YES]** The commit of the code, with this spec and `DESIGN.md`.
3. **[YES]** The deploy.

## Checked after the code

- The new tests failed first: 42 of 59 on the old code. The other 17 are real verb forms, which must stay. Now all 3595 tests in 234 files pass, with the type check and the builds.
- **The finished rule on a new copy of the same backup** (only numbers, the copy is deleted):

| | Before | Now |
|---|---|---|
| Results of the 358 searches | 933 | **910** |
| New results that were not there before | | 0 |
| Results lost that Sona knows as this verb | | **0** |
| Right forms of verbs found | 120 of 122 | 120 of 122 |
| All other right words found | 156 of 159 | 156 of 159 |
| Words of the lessons that have a better title when typed | | 9 |
| One search | 1.7 ms | 1.2 ms |

  23 results go away and not 25, because 하나요 stays. It was found while the code was written.
- **The owner, on the live site on 2027-01-03**: "Works".
