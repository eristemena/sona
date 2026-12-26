# Feature Specification: An Edited Card That Is Gone

**Created**: 2026-12-26 | **Status**: The owner said yes to the spec on 2026-12-26, with the advice for A and B. The code is written and committed. The deploy waits for its own yes.

**Input**: a problem that the [small phone fixes](../021-small-phone-fixes/spec.md) found and left out. A small fix without a phase number, so there is only
this file.

## Choices for the owner

| | Question | Advice | Other way |
|---|---|---|---|
| A | The text above "Save card" | **"This card is not there any more."** and below it, in grey, **"It cannot be saved. Copy your new text."** | Only the first line. It does not say that the text will be lost |
| B | After "Cancel" | **The next card opens.** The old card is gone, so there is nothing to rate | The old card stays open with its answer. A rating then says that it is gone |

## The problem

A card goes away when its sentence is changed or deleted in Edit lesson, for example on the computer. Edit lesson asks first: "1 review card will be lost."
If the same card is open in "Edit card" on the phone at that moment:

1. The learner types a new meaning and taps "Save card".
2. The form closes and the next card opens. There is no message.
3. The new text is lost.

**Tested on a test server with invented cards**: `review/updateCardDetails` answers 200 for a card that does not exist. The database changes no row, and nobody
looks at that.

## The fix

- **FR-001**: The server MUST refuse to save a card that does not exist, with 404 and "This card is not there any more." This error exists already, for a rating.
- **FR-002**: The form MUST stay open with all typed text, and show the message above "Save card" (choice A).
- **FR-003**: The message MUST have no "Reload": it would end the round and lose the text. It MUST have no "Try again" either.
- **FR-004**: After this message, "Cancel" MUST open the next card, or the end of the round (choice B). The back arrow on a phone does the same.
- **FR-005**: All other cases stay the same: a good save, no server, an ended login, and "Cancel" without this message.

A try with a pretend 404 showed that the page of today keeps the form and the text already. So FR-002 needs only the grey line.

## Not in this fix

- Making the card again with the new text. Its sentence is gone, so there is nothing to connect it to.
- A card that was changed (not deleted) in another tab. The last save wins, as today.
- A button that copies the text.

## Data

No change of the database, no new call, no paid request. The way back is the version before.

## Tests, written first, and they must fail

1. **Database and server**: saving a card that does not exist gives 404 with the text, and changes nothing. A card that exists is saved as before.
2. **Whole path**: open a card, change its sentence in Edit lesson, then save the card. It is refused.
3. **The form**: it stays open with the typed text in all three fields and the message, without "Reload" and "Try again".
4. **"Cancel" after the message**: the next card opens, also with the back arrow. With the last card, the round ends.
5. **"Cancel" without the message**: the same card stays open, as today.

`DESIGN.md`, "When something is not saved", gets one new line in the same change.

## Checks by hand

- Edge at 390, 768 and 1440 px, light and dark, with invented cards: the message, "Cancel", and the end of a round.
- All tests, the type check and the builds.
- The emulator is not needed: nothing here is special for a phone.

## Steps with their own yes

1. **[YES]** This spec, with the choices A and B.
2. **[YES]** The code, with `DESIGN.md` in the same change.
3. **[YES]** The commit.
4. **[YES]** The deploy. It can go together with the small phone fixes.

## Checked after the code

- The new tests failed first. Now all 987 tests in 149 files pass, with the type check and the builds.
- **Edge at 390, 768 and 1440 px, light and dark, on a test server with invented cards**: the sentence of the open card was really changed in another request.
  "Save card" then showed the message with the text still in the form, and no "Reload". "Cancel", and the back arrow at 390 px, opened the next card. With the
  last card, "No words to review now." came.
- At 768 px the form is longer than the screen. The message comes in the place of the "Save card" button that was just used, so it is in view.
- Not checked: the owner's own phone.
