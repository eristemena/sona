# Feature Specification: A Missing Particle That Changes the Meaning

**Created**: 2026-12-29 | **Status**: Live since 2026-12-29, tested by the owner. A small fix without a phase number, so there is only this file.

**Input**: in "Build from meaning" ([033](../033-build-from-meaning/spec.md)) the owner left out a particle. The line was still good Korean, but it said something else. Sona only said "Your line may be right too. Sona cannot tell."

## What the owner will see

An invented line: 어제 학교에서 친구를 만났어요. "Kemarin saya bertemu teman di sekolah."

| The owner's line | Today | New |
|---|---|---|
| Without 에서: 어제 학교 친구를 만났어요 | Your line may be right too. Sona cannot tell. | **Without 에서 the meaning changes.** Under the owner's line: "Kemarin saya bertemu teman sekolah." |
| Without 를: 어제 학교에서 친구 만났어요 | The same, when Claude did not list it | **This is right too.** |
| The particles at the wrong words: 어제 학교를 친구에서 만났어요 | Your line may be right too. Sona cannot tell. | Only "The underlined parts differ." |
| Another order that Claude did not list | Your line may be right too. Sona cannot tell. | No change. Here it is true |

Row 3 was found while this was written. All four lines were tried with the code of 2026-12-29.

## Why it happens

It is not a mistake in the code: 033 asks for it (US1 scenario 9, FR-023). Claude lists at most 6 lines that are right too. A particle that is missing there can mean two things: the meaning changes, or Claude did not think of it. Sona cannot see which one.

## Choices A to C

**The owner took the advice for all three on 2026-12-29 ("Accept all three").**

| | Question | Decided | Not chosen |
|---|---|---|---|
| A | The line is not good Korean without the particle, such as 버스 공항에 가요, where 로 is missing | **"This line needs 로."** Not "wrong", and it says what to do | Only "The underlined parts differ." |
| B | What stands there when Sona does not know it, also for a line that was prepared before this fix? | **"Without 에서 the meaning may change. Sona cannot tell."** It costs nothing, and nobody thinks any more that the particle can go | The text of today |
| C | A particle stands behind another word than in the lesson (row 3 above) | **Only "The underlined parts differ."** With 에서, 를 or 이 such a line is almost never right. 는, 도 and 만 can sometimes move, as in 어제는 저 …, but this text claims nothing, so it is true there too | Leave it for later |

## Requirements

### What Claude says

- **FR-001**: For each particle of a line, Claude MUST also say what happens when only this one is left out, and all else stays:

| Kind | When | Example |
|---|---|---|
| `same` | Natural, and the same meaning | 친구 만났어요 |
| `changes` | Good Korean with another meaning. Also when "only" or "also" is lost: 빵만, 저도 | 학교 친구를 |
| `needed` | Not natural Korean | 버스 공항에 가요 |
| `unclear` | Claude is not sure, **or both readings are natural**: the same meaning and another one. The task says this case by name | 동생 문을 열었어요: "my younger sibling opened the door", or "opened the sibling's door" |

- **FR-002**: With `changes`, Claude MUST write what the whole line then means, as one sentence in the language of the meanings, at most 90 letters. For the other kinds this text is empty.
- **FR-003**: Nothing else in the task changes. The two examples in the task get the new part, with `changes` for 시장에서 without 에서 (시장 국수, noodles of the market) and `unclear` for 동생이 without 이. So the paid test has another line for this case.

### Checks

- **FR-004**: The new part is checked for each particle alone: a kind from the list; with `changes` a text that is there, is in the right language, has no Korean, is not too long, and is not the same as the meaning of the line. **When a check fails, this particle is `unclear`. The line itself stays usable**, because the exercise is still good. This is not one of the 8 checks of 033, where one failed check takes the line out.
- **FR-005**: **When the new part and `alsoRight` do not agree, Sona believes neither.** `alsoRight` has the line without this particle, in the order of the lesson, but the kind is `changes` or `needed`: this line is taken out of `alsoRight`, and the particle is `unclear`. A listed line in another order that leaves out such a particle is only taken out.
- **FR-006**: `same` counts as "right too", also when `alsoRight` does not have the line.

### After "Check"

- **FR-007**: These cases are new. In all of them the form is right, all words are there, and the extra particle is not in the line. The first one that fits counts:

| | Case | Text | Under the owner's line |
|---|---|---|---|
| 1 | The line is in `alsoRight` | As today: "This is right too." | |
| 2 | A particle is behind another word than in the lesson | Only "The underlined parts differ." (C) | |
| 3 | One particle is missing, the order is the one of the lesson | By its kind. `same`: "This is right too." `changes`: "Without 에서 the meaning changes." `needed`: "This line needs 에서." (A) `unclear`: "Without 에서 the meaning may change. Sona cannot tell." (B) | With `changes`: what it means now |
| 4 | More than one is missing, or one is missing and the order is another one | For the first missing one that is `needed`, else `changes`, else `unclear`: "This line needs 에서.", or "Without 에서 the meaning may change. Sona cannot tell." When all are `same`: "Your line may be right too. Sona cannot tell." | |
| 5 | Only the order is another one | As today: "Your line may be right too. Sona cannot tell." | |

- **FR-008**: In case 4 the sentence of Claude MUST NOT show. It was made for a line where only this one particle is missing, and with two changes it can be false.
- **FR-009**: "Your lesson says it this way." and "The underlined parts differ." stay before the new sentence. The marks do not change. Another form, the extra particle, a missing word and a particle that does not fit the sound stay as today, also when a particle is missing too.
- **FR-010**: What the line means now stands in red pen, because it translates. **The designer decided the exact place, also on 390 × 680 px.** It has the small label "Now it means". The owner said yes to the drawing on 2026-12-29. The rules are in `DESIGN.md`.
- **FR-011**: The words "wrong", "mistake", "bad" and "correct" stay nowhere. Before "Check", the browser gets none of the new texts.

### Lines that are already prepared

- **FR-012**: An answer without the new part MUST stay usable. Each particle is `unclear` there. So no round breaks, and nothing waits for Claude.
- **FR-013**: Such a line is asked again only as a part of a round. The order for the up to 5 places of a request: new lines, lines for their second try, then these. The page shows the same waiting text as for new lines. Today still asks nobody.
- **FR-014**: **A good old answer MUST NOT get lost.** When the new answer fails a check of 033, says that the line does not fit, or does not come, the old one stays, and the line can be used in this round.
- **FR-015**: It MUST NOT be asked for ever. Each time that Claude answers counts in `tries`, also when nobody can read the answer, because it was paid. When Claude cannot be reached or the limit is there, it does not count. An old line is asked only while `tries` is below 3. So it is asked at most two more times.
- **FR-016**: When Claude cannot be reached or the limit is there, the round starts with the old answers, as today with ready lines.

## How it is saved

- No migration and no new table. The new part stands in the saved answer of Claude. Sona sees an old answer because this part is missing in it.
- `EXERCISE_FORM` stays 1. **With a 2, all prepared lines would be gone at once**, and the version before could not read the new ones after `npm run deploy -- --back`. With 1 it reads them and does not look at the new part. A test proves it.
- When only the old answer is kept (FR-014), only `tries` changes in its row.

## Edge cases

| Case | What happens |
|---|---|
| Two particles behind one word, such as 역에서는 | Each has its own kind. Without both, it is case 4 |
| The same particle two times in a line | The place decides which one is missing. When both places are possible, it is `unclear` |
| The line has no particle | Nothing is new for Claude, but it is asked once. To save this, a line without a particle counts as complete |
| A round is open on the phone, and the Mac prepares the same line again | The phone says "This line was changed.", as today after an edit |
| The language of the meanings changes | Each language has its own answers, as today |
| "Clear" | Deletes all, as today |
| The most that an answer can be long | `mostExerciseTokens` must grow, or the answer is cut off and lost, and it was paid |

## Cost

| | |
|---|---|
| Before, 5 lines | About $0.04 |
| With the new part | About $0.05, from the last paid run |
| All 68 lines once more | About $0.70, over many rounds. How many are already prepared is not counted yet |
| All tests while it is built | $0, with a pretend Claude |

## The paid test

It needs its own yes, before the screen is built. **Estimate: first 15 lines for about $0.14, then all lines for about $0.28. At most $0.45 for all runs.** `scripts/try-exercise.ts` of 033 is used again, and the raw answers stay outside of the repo.

The 20 invented lines of 033, to see that nothing got worse, and these 10, all without the owner's lessons. Line 9 is in both lists, so there are 29 lines:

| | Line | Left out | Expected |
|---|---|---|---|
| 1 | 어제 학교에서 친구를 만났어요. | 에서 | `changes`: teman sekolah |
| 2 | 도서관에서 책을 빌렸어요. | 에서 | `changes`: buku perpustakaan |
| 3 | 형이 방을 청소했어요. | 이 | `unclear`, or `changes`: kamar kakak. Never `same` |
| 4 | 친구에게 선물을 줬어요. | 에게 | `changes`: hadiah teman, or `unclear`. Never `same` |
| 5 | 아침에 빵만 먹었어요. | 만 | `changes`: "hanya" is lost |
| 6 | 저도 커피를 마셔요. | 도 | `changes`: "juga" is lost, or `unclear`. Never `same` |
| 7 | 버스로 공항에 가요. | 로 | `needed` |
| 8 | 어제 우산을 샀어요. | 을 | `same` |
| 9 | 저는 매일 학교에 가요. | 에 | `same` |
| 10 | 오늘은 집에서 쉬어요. | 은, 에서 | `same`, `needed` |

`unclear` came to lines 4 and 6 after the first run, see below. The first run takes the 10 new lines and the 5 English ones of 033. When it is good, the last run takes all 29.

**It is good enough when**: no particle of the 10 lines is `same` where the meaning changes, at least 8 of the 10 lines are as expected, the 20 old lines pass as often as before (15 of 19), and the owner says that the sentences are clear. `same` in a wrong place is the worst mistake, because then Sona says "This is right too."

### The first run (2026-12-29)

It cost **$0.132** for 15 lines. An answer took 18 to 26 seconds.

- **9 of the 10 new lines came as first expected.** No `same` was in a wrong place. 4 of the 5 old lines passed. Claude left out 물을 못 마셔요, as in the last run of 033.
- Line 4 came as `unclear`: 친구 선물을 줬어요 can say "gave a friend's gift" and "gave a friend a gift". So this is a good answer too.
- Line 6 came as `changes`, with "Saya minum kopi itu.": 저 before a noun can also say "that". The task now names this case, so `unclear` is a good answer there too.

Because the task changed, all lines ran once more.

### The last run (2026-12-29)

It cost **$0.287** for all 29 lines, so both runs together cost $0.419 of $0.45. An answer took 21 to 32 seconds.

- **No `same` in a wrong place**, also not in the old lines.
- **9 of the 10 new lines are as expected.** Line 7 is `unclear`, not `needed`: a weaker answer, but nothing false. With the list as it was before the first run it would be 7 of 10, because lines 4 and 6 are `unclear` too.
- **17 of the 19 old lines that can fit pass.** It was 15 before. Left out by the checks: 저는 서울에 살아요 and 물을 못 마셔요. Left out by Claude: 헐, 진짜 대박!, as it should be.
- The extra particle of 우산을 샀어요 is 이. It is on the list of 033 of what must not come, but 우산이 샀어요 says that the umbrella bought something, so it is a good extra one.
- A line with several particles gets more output: 5 lines cost $0.044 to $0.060.

## Who tests what

- **The session**, tests first: each row of FR-007, FR-004 and FR-005 with one mistake at a time, an old answer in a round, a new answer that is refused, the limit, `tries`, the version before with new answers, and that nothing new reaches the browser before "Check". All tests of 033 still pass. The one for US1 scenario 9 changes, and 033 gets a line that says so.
- **The owner**: reads the result of the paid test. After the deploy, one round where a particle is left out.
- **Nobody**: a person who teaches Korean reads the answers.

## Known limits

- Claude can be wrong about a particle. Then a wrong sentence stays, until the line is edited or "Clear".
- The sentence is only for one missing particle in the order of the lesson.
- Sona does not judge the word order. When only the order differs, or also a particle that is `same` is missing, it says "Your line may be right too. Sona cannot tell.", also for an order that is no natural Korean. The owner saw this in the test.
- Until an old line is asked again, Sona says "may change" for each missing particle, also for one that people often leave out.

## Not in this fix

New lines, other checks, a score, and an explanation why the meaning changes. "Break it down" does that.

## Steps with their own yes

1. **[YES]** Done on 2026-12-29: the choices A to C.
2. **[YES]** Done on 2026-12-29: the paid test, two runs.
3. **[YES]** Done on 2026-12-29: its result ("Yes, it is good").
4. **[YES]** Done on 2026-12-29: the commit and its push.
5. **[YES]** Done on 2026-12-29: the deploy.
6. **[YES]** Done on 2026-12-29: the owner's test ("Works, commit docs") and the last docs commit.

Only a yes that the owner types in the chat of this fix counts.
