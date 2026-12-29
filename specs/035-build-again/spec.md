# Small fix: Build this line again

**Created**: 2026-12-29 | **Status**: Live since 2026-12-29, tested by the owner. On 2026-12-29 the owner said yes to the drawing ("Yes, it is OK") and to this plan with choices A to E as advised ("Yes, plan is OK"). A small fix without a phase number, so there is only this file.

**From the owner, 2026-12-29**: "i think we should allow student to try again after". And: "yes, write the plan, but after consulting with designer". The advice of the designer is in this plan.

## The problem

After "Check" in "Build from meaning", the learner sees what differs. But the only way on is "Next line". The learner cannot build the line better while it is still fresh. The line comes back by chance, maybe many rounds later.

## The fix

After "Check", a button **"Build this line again"** gives the same line with an empty paper. It works as often as wanted. It costs $0.

## Choices for the owner

| | Question | Advice | Why |
|---|---|---|---|
| A | The paper | **Empty, and no form chosen** | The answer was just seen. With pieces that stay, the learner only copies one piece |
| B | When is the button there? | **When the line differs, after "This is right too." and after "Show the line".** Not after "Same as in your lesson." | Then the learner did not write the line of the lesson. After "Same", there is nothing left to try |
| C | The name | **"Build this line again"** | "Try again" already stands on this page for a request to Claude. "Make it again" stands in the breakdown, and it costs money |
| D | The place | **In the strip above the voice, at the left.** Before "Check", "Next piece" stands there on a phone | The strip does not scroll, so the button is always in view |
| E | "Listen and build" too? | **No** | A wrong order can already be corrected there |

**What D costs:** on 390 × 680 px, "Break it down" is fully below the edge, and the learner scrolls to it. Today its upper part is seen.

## Step 0: a fault that is live, with its own commit

**The fault:** "Break it down", then "Next line" before Claude is ready. When the answer comes, the next line shows the meaning of the line before. The learner then builds from a wrong meaning. It is live since 033 (`1f11b28`). The builder found it, and a test on `b8795a1` proves it.

- **Why:** a late breakdown always sets the newer meaning, and the round does not know for which line it is.
- **How bad:** only the page is wrong, until the next line. Nothing wrong is saved. "Check" still compares with the right line.
- **The repair:** the newer meaning is kept together with the id of its line, and used only for that line.
- **FR-000**: A breakdown that comes late MUST NOT change anything of another line. It is still saved for its own line.
- **Test first:** "Show the line", "Break it down", "Next line", then the answer comes. The meaning at the top must stay.

It comes before the button, because the button makes it easier to leave a breakdown that is not ready.

## What the learner sees

1. The learner checks a line and it differs. Under the sheet stands "Build this line again". "Next line" stays the large button.
2. A tap, or the key R: the voice stops. The paper is empty, and the text is "Build this line in Korean."
3. The line of the lesson, "Now it means", the breakdown and the name of the lesson are gone.
4. The words, particles and forms stand in the same order as before. "Next piece" and "Show the line" are there again.
5. "Check" compares again, and the voice says the line again.

The round stays at "line 4 of 5". Nothing counts how often, and nothing is saved.

## Rules

- **FR-001**: The button MUST be there after a line that differs, after "This is right too." and after "Show the line". It MUST NOT be there after "Same as in your lesson." and "This line was changed." Then there is no strip.
- **FR-002**: It MUST clear the pieces, the form, the message, the failure and the place of the red line, and stop the voice. A newer meaning from a breakdown stays.
- **FR-003**: Nothing of the answer may stay on the page, also not for a screen reader.
- **FR-004**: It MUST NOT ask Claude and MUST NOT save anything.
- **FR-005**: The order of the pieces and the forms MUST stay the same.
- **FR-006**: The button works from 500 ms after the answer came. "Next piece" works from 500 ms after the button. On a phone they have the same place, so a double tap must not do both.
- **FR-007**: The key is R, and ㄱ on a Korean keyboard. Never with Command, Control or Option, because Command + R loads the page again. The sign stands beside the name from 1200 px.
- **FR-008**: The focus goes to "Check", and the sheet starts at its top.
- **FR-009**: The button stays in view when the breakdown is open. A tap closes the breakdown.
- **FR-010**: The look is the one of "Next piece". The strip is as high as before "Check", but 45 px on a phone in a window lower than 760 px: the button and its line.

## Special cases

| Case | What happens |
|---|---|
| A breakdown was made before the button | After the next "Check" the same one opens, and nothing is paid again |
| The breakdown brought a newer meaning | The newer meaning stays at the top. The breakdown is still not paid again |
| Claude writes the breakdown when the button is pressed | It is saved when it is ready. It is not paid two times |
| The line was edited in the lesson in the meantime | "This line was changed." as today |
| The server does not answer at the second "Check" | The reason in red, and the pieces stay, as today |
| The last line of the round | The same. "Finish" stays the large button |

The three cases about the breakdown need a test. A test shows that a late breakdown of the same line stays, and that only a tap asks the server again. Older tests show that the server then gives the saved one, and that two taps at the same time are one request.

## What changes in the code

- `use-exercise-round.ts`: one new step back to the empty paper, with the 500 ms.
- `exercise-round.tsx`: the strip after "Check".
- `use-exercise-keys.ts`: the key R.
- `DESIGN.md`: the button, its place and the key.
- One line in the spec of 033 that points here.
- For step 0: only `use-exercise-round.ts`, and its test.
- **Nothing** in the server, the database, the task for Claude or "Listen and build".

## Tests

- The rules and the special cases above, first against the code of today, to see them fail.
- The room at 1440 × 900, 768 × 1024, 390 × 844, 390 × 680 and 320 × 640 px, light and dark, with a short and a long line.
- The old test `scroll-room` ("Build from meaning") is repaired. It sometimes failed without a fault, because it never opened a round: it had no prepared lines, and only passed when it measured the page while it loaded.

**Measured in the app**, with invented lines. "Short" has two rows in each line on 390 px, and "long" has three, with a new meaning of 87 letters.

| Window | Short | Long |
|---|---|---|
| 1440 × 900, 768 × 1024 | All fits | All fits |
| 390 × 844 | All fits | The end of the lesson's line and "Break it down" are below the edge |
| 390 × 680 | Both lines fit, with 12 px free. "Break it down" is below the edge | The learner's line and its new meaning fit |
| 320 × 640 | The learner's line and one row of the lesson's line fit | The learner's line and its new meaning fit |

## Price

$0. No paid test, and no price in use. The breakdown costs the same as today.

## Order of work

1. **[YES]** Done on 2026-12-29: the plan and the drawing.
2. The fix for the missing particle is finished first, with its last docs commit.
3. Step 0: the test that fails, then the repair, with its own commit.
   Then the button: tests, the screen, `DESIGN.md`.
4. All tests, type check, builds, pictures. The designer compares.
5. **[YES]** Done on 2026-12-29: the commits and their push. The repair of the old test has its own one.
6. **[YES]** Done on 2026-12-29: the deploy. The way back is `npm run deploy -- --back`.
7. **[YES]** Done on 2026-12-29: the owner's test on the live site and the last docs commit ("Works, commit docs").

## Known limits

- The line can still say "Your line may be right too. Sona cannot tell." when only the order differs. This fix does not judge the word order.
- A line that was "Same as in your lesson." cannot be built again in this round.
- The learner cannot go back to a line after "Next line".
