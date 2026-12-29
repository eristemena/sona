# Small fix: the round waits for you

**Created**: 2026-12-29 | **Status**: Live since 2026-12-29, tested by the owner on the Mac and the phone. On 2026-12-29 the owner accepted the choices A to D as advised ("Accept all four"). A small fix without a phase number, so there is only this file.

**From the owner, 2026-12-29**: "every time i refresh the page or move to another page in the middle of the tasks/lines, it re-generate a brand new that takes 20 seconds or so, this is annoying. Sometime i want to check something and back to the 5 tasks or whatever left i need to finish."

## The problem

1. **The round is forgotten.** Only the open page knows it (`build-screen.tsx`). Another page or a refresh ends it. This was written down in spec 033, as "A refresh starts a new round".
2. **Each new round waits for Claude, also when enough lines are ready.** `getRound` picks up to 5 lines that Claude must still prepare, and waits for them. Since 034, ready lines without the part about the particles are asked again too, so this happens at nearly every start until all lines are done. For 68 lines that is about 14 rounds.
3. A refresh during the wait can wait two times: first for the request that runs, then for a new one.

## Choices, all four as advised

| | Question | Advice | Why |
|---|---|---|---|
| A | What waits for you? | **The same lines, and the line where you were.** After "Check" you see your line and the answer again. A line that is only half built starts empty | A few pieces are placed again in seconds. To save each tap makes more to break |
| B | Where is it kept? | **On the server** | Start on the Mac, go on with the phone. No study data stays in the browser |
| C | How long? | **Until you finish the round** | It is at most 5 lines. No question, and no second button |
| D | May a round start without waiting? | **Yes, when 5 lines are ready.** Claude prepares the next lines while you build | You wait only when fewer than 5 lines are ready |

**Not in this fix:** Today does not change. The same button brings you back to your round, and "line 3 of 5" stands at the top. "Listen and build" does not change: its new round needs no Claude.

## What the owner will see

1. In line 3 of 5 the owner opens another page, or loads the page again. "Build from meaning" then opens line 3 of 5, at once.
2. After "Check" the owner opens the lesson and comes back. The line, the answer and "Next line" are there again. "Build this line again" works too.
3. After "Finish", the next start has new lines.
4. A new round starts at once. Claude works in the background, and the owner does not see it.

## Rules

- **FR-001**: The server MUST keep one open round for each meaning language: the ids of its lines in their order, the place, and for the line at this place the last pieces and form that were checked, or nothing.
- **FR-002**: `getRound` MUST give the open round when there is one, and MUST NOT ask Claude for it.
- **FR-003**: "Next line" saves the new place. "Finish" ends the round. "Build this line again" removes the checked pieces. The page never waits for this, and a failure says nothing: at worst the owner comes back one step earlier.
- **FR-004**: A save names its round. One for a round that is not open any more does nothing, so an old tab cannot change a newer round.
- **FR-005**: When the owner comes back to a checked line, Sona compares again from the saved pieces. It costs nothing. The voice starts only with a tap when the browser does not allow the sound.
- **FR-006**: A line that was deleted, or changed so that its prepared answer is gone, leaves the open round. The place stays at the next line that is there. With no line left, a new round starts.
- **FR-007**: "Clear" in Settings and the end of the prepared lines also end the open round.
- **FR-008**: When at least 5 ready lines are left for a new round, it MUST start at once. Up to 5 other lines are prepared in the background, in one request.
- **FR-009**: With fewer than 5 ready lines the page waits, as today. When a request already runs, it waits for that one, looks again, and asks once more only when there are still fewer than 5.
- **FR-010**: A line of the open round MUST NOT be asked again in the background, because a new answer has a new id.
- **FR-011**: Lines that have the part about the particles come first. The older ones come only when there are not enough.
- **FR-012**: A failure in the background is only in the log, without the text of a line. The next round tries again. The limit of requests and the number of tries stay as they are.
- **FR-013**: The end of a round says how many lines are ready for the next one, as today.
- **FR-014**: The version before MUST still open the data, so `npm run deploy -- --back` works. A new table is fine.

### Made clear while building

- **A line that is "left" (FR-008, FR-009)** is one that the last round did not have, as in [033](../033-build-from-meaning/spec.md), FR-007. Lines of the last round fill the empty places only when there are no others.
- **The order of choice (FR-011)**: not in the last round, then with the part about the particles, then new since the last round started, then by chance.
- **The row of a round stays after "Finish"**, with the ids of its lines and without pieces. So the next start knows which lines it had, also on another device.
- **When "Finish" did not arrive**, and the page asks for a round without all lines of the open one, the server takes the open one as finished.
- **A line can also share its row with a line of the round**, when a lesson was edited. The background does not ask such a line either (FR-010).
- **After a wait** for fewer than 5 ready lines, Claude also prepares the next lines in the background. So the first start can make two requests, one after the other. After a failure that the page waited for, there is no request in the background.
- **A refresh during the wait** gets the same answer as the first page, also "None of these lines fits.".

## Special cases

| Case | What happens |
|---|---|
| Leave during the first wait | Claude goes on. The owner comes back to the same request, and never pays two times |
| Two devices in the same round | The last step counts. Nothing breaks, and "Check" works on both |
| The meanings are changed to the other language | The other language has its own open round. The first one waits |
| The last line was checked, but "Finish" was not pressed | The owner sees this line and its answer again, with "Finish" |
| A deploy while Claude works in the background | This request is lost, and it was paid, as today |
| Lesson edited while the round waits | FR-006 |

## Tests

`exercise-waits.test.ts` (the server) and `exercise-come-back.test.tsx` (the page). First against the code of today, to see them fail: leave and come back before and after "Check", a refresh, the last line, an edited and a deleted line, two tabs, "Clear", the other language, `--back`, a start with 5 and with 4 ready lines, a failure in the background, a refresh during the wait, and the number of requests to Claude in each case. All with a pretend Claude and invented lines.

## Price

- Tests: $0. The task for Claude does not change, so no paid test.
- In use: the same lines are paid once, as today. A round of 5 such lines is about $0.05. The difference: the next lines are paid when a round starts, also when the owner then stops. They are saved.

## Order of work

1. Eris said yes to A to D (2026-12-29).
2. The session puts this file in the repo, writes the tests, then the code. No new drawing: no new thing stands on the screen.
3. All tests, type check, builds. One line in spec 033 that points here.
4. **[YES]** Commit, then the push. **[YES]** Deploy.
5. Eris tests on the Mac and the phone, and says yes to the last docs commit in the same answer. The work is finished only when the folder is clean and `0 0` with GitHub.

## Known limits

- The pieces of a half built line are not kept.
- The squares at the top count the lines that are still there.
- The pieces of a line are mixed again when the learner comes back. Only the ids of the lines are saved.
- When a step does not arrive at the server, the learner comes back one step earlier.
