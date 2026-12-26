# Feature Specification: Small Phone Fixes

**Created**: 2026-12-26 | **Status**: The owner said yes to the spec on 2026-12-26, with the advice for A, B and C. Live since 2026-12-26.

**Input**: three problems that [Phase 14](../020-install-on-phone/spec.md) found when Sona runs on a phone. A small fix without a phase
number, so there is only this file.

## Choices for the owner (all three: the advice)

| | Question | Advice | Other way |
|---|---|---|---|
| A | The login sheet on a phone | **76 px higher**, as the designer drew it | Leave it as it is. The arrow key of the keyboard also logs in |
| B | "Reload" while new text is not saved: who asks? | **The browser**, with its own words: "Reload site? Changes you made may not be saved." It works already, also in the installed app on Android | A question of Sona: "Your new text will be lost." More code. It would also work on an iPhone, where the browser does not ask |
| C | Two texts are wrong today | **Change them**, see "Texts" | Keep them |

The translation fix has no choice, but it has one result to know: Chrome can then not translate the **English** parts of Sona either.

## 1. Chrome's translation

### The problem

After "Translate", each square gets its own English word: 오늘은 비가 와요 becomes "ohalwayssilver raingo andyo". The lesson cannot be read.

### What the emulator showed (Android 16, Chrome 133, invented lessons)

"Offer" is the message "Translate page?" that Chrome shows by itself. "Menu" is "Translate…" in the three dots of a browser tab.

| Page | Offer | After "Translate" in the menu |
|---|---|---|
| Sona as it is now | **Never seen**, in 15 loads. Also not with a phone in Indonesian | **The squares break** |
| Only `<meta name="google" content="notranslate">` | None | **The squares break** |
| Only `translate="no"` on `<html>` | **Still comes** on the test page below | The page stays as it is |
| **Both** | None | The page stays as it is |

- **The live app shows no offer in the emulator.** The code of Chrome says why: the page says `lang="en"` and Chrome finds Korean. Korean is not on
  its short list of languages that win over "en", so Chrome gives up. The newest code of Chrome has the same list.
- So the damage in Phase 14 came from the menu, and `translate="no"` is the part that repairs it.
- **To see an offer at all**, a test page said `lang="ko"`, and Chrome had to translate into Indonesian. Then the offer came in 5 of 14 loads without the meta
  tag, in a tab and in the installed app. With the tag it came in 0 of 8. Chrome does not ask each time, so the number alone is weak.
  Two pairs with a fresh Chrome each time gave: offer, none, offer, none.
- The installed app has no menu with "Translate…".

### What the official pages say

- [The code of Chrome](https://chromium.googlesource.com/chromium/src/+/main/third_party/blink/renderer/core/exported/web_language_detection_details.cc):
  only the meta tag with the name `google`, directly in `<head>`, stops the offer. `translate="no"` is not looked at there. The menu looks at neither.
- [The HTML standard](https://html.spec.whatwg.org/multipage/dom.html#the-translate-attribute): with `translate="no"`, an element and all in it are
  left as they are. It is separate from `lang`.
- [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/translate): Google Translate follows `translate="no"`.
- [Google Search Central](https://developers.google.com/search/docs/crawling-indexing/special-tags) speaks only about search results, not about the offer.

### The fix

- **FR-001**: The app page and the login page MUST have both: `translate="no"` on `<html>`, and `<meta name="google" content="notranslate">` directly in `<head>`.
- **FR-002**: `<html lang="en">` and every `lang="ko"` MUST stay.
- **FR-003**: Korean text without a mark MUST get `lang="ko"`. Checked in the running app: Today, Library with its
  menu and "Delete", a lesson, Edit lesson, Review with a card and Edit card, two pages of Add a lesson, Settings. Read only in the code: the word note, the end of a
  round and the other pages of Add a lesson. The missing ones are:

| Where | Now | Fix |
|---|---|---|
| The four rating buttons in Review | Their name for a screen reader is "Again 다시" in English | The name comes from two parts, each with its own language |
| Edit lesson, "Title" | A Korean title has no mark | `lang="ko"` when the title has Korean |

These stay: a form field with both languages (Edit card), and names like "Options for 시장에서". One field or name can have only one language.

## 2. The keyboard and "Log in"

### Measured (Android 16, Gboard, with the row for passwords)

All numbers are px from the top of the page. "Seen to" is where the row for passwords starts.

| Phone | Where | Seen to | "Log in" now, ends at 476 | 76 px higher, ends at 400 |
|---|---|---|---|---|
| 412 × 915 | Installed app | 507 | Free, 31 px left | Free, 107 px left |
| 412 × 915 | Chrome tab | 451 | **Half covered** | Free, 51 px left |
| 360 × 780 | Installed app | 405 | **Covered** | Free, 5 px left |
| 360 × 780 | Chrome tab | 349 | **Covered** | **Covered** |

- The row for passwords is 56 px high. Without it, "seen to" is 56 px more. This is calculated: the row was always there.
- The message for a wrong password does not move the button. But on the small phone in a tab, **the message is covered too** (it starts at 356).
  76 px higher, it starts at 280 and can be read.
- Not known: the owner's phone and keyboard. A Samsung keyboard can be higher.

### The fix, with choice A

- **FR-004**: Below 640 px, the room above the sheet MUST be 20 px, not 96 px. Nothing else on the page changes. From 640 px nothing changes.
- The number is the same as in the designer's drawing, so no new drawing is needed.
- `DESIGN.md`, "Login", gets the new number, and says that a small phone in a tab can still cover the button.

## 3. "Reload the page" without a button

The installed app has no reload button. Phase 13 made a "Reload" button, but only for "not ready" and for a changed line.

### The rule

- **FR-005**: A message that says "reload the page" MUST have the button "Reload" below it, and no "Try again" beside it. The rule stands in one place,
  the shared error message, so a text of the server gets the button too.
- **FR-006**: "Reload" MUST NOT lose text without a question. No button may turn this question off.
- **FR-007**: The message and the typed text MUST stay on the page until the learner taps "Reload". Nothing reloads by itself.

### Each message

| Message now | Where it shows | Button now | "Reload" does |
|---|---|---|---|
| Your login ended. Copy your new text, then reload the page. | Edit lesson, Add a lesson, Edit card, above the main button | None | The browser asks. Then the login page, and after it the same page, without the new text |
| This lesson was changed in another tab. Copy your new text, then reload the page. | Edit lesson, above "Save changes" | None | The browser asks. Then Edit lesson with the newest text |
| This lesson was deleted. Reload the page. | The same place | None | The browser asks. Then "This lesson is not in your Library", with "Open the Library" |
| Your cards have changed. Reload the page. | Add a lesson, "From your cards", above the button | None | The page with the words of now |
| This line was changed. Reload the page. | Reading, English note | Reload | Works. No change |
| That item was not found. Reload the page. | Reading, when the lesson was just deleted in another tab | "Try again", which never helps | "This lesson is not in your Library" |
| The same | Reading, English note, when the line is gone | "Try again", which never helps | The lesson as it is now |
| The same | Review, after rating a card that is gone | None | **No button here.** The next card is open already, and "Reload" would end the round. The text changes |
| Sona is not ready yet. Reload the page. | In the place of a page, or beside an action | "Reload" in the place of a page | The page again. In a browser this text cannot really come: its reason is set before the first drawing |

### Texts, with choice C

| Now | New | Why |
|---|---|---|
| This lesson was deleted. Reload the page. | This lesson was deleted. **Copy your new text, then reload the page.** | The new text is still in the form, and is lost after "Reload" |
| That item was not found. Reload the page. (only after rating a card) | **This card is not there any more.** | There is nothing to do. The text exists already for the sound of a card |

### Is the text safe?

Tested in the installed app on Android, with text in "Paste Korean text":

- A reload asks: "Reload site? Changes you made may not be saved." "Cancel" keeps the text. "Reload" opens the page empty.
- With an ended login it is the same. "Reload" then opens the login page, and it knows the way back.
- When the question comes a second time, Chrome shows a box: "Prevent this page from creating additional dialogs". Who ticks it gets no question any more on that page.
- Safari on an iPhone does not know this question (data of MDN). There, "Reload" would lose the text at once. This is the reason for the other way of choice B.

## Not in this fix

- A button that copies the new text.
- A card that is gone while it is edited: Sona says nothing and the change is lost. Found in the code and on the test server. It needs its own small fix.

## Data

No change of the database, no new call, no paid request, no new file that opens without a login. The way back is the version before.

## Tests, written first, and they must fail

1. **Translation**: the app page and the login page have both marks and `lang="en"`. The built `index.html` too, with the tag directly in `<head>`.
2. **Languages**: the four rating buttons keep their names, and their Korean part is `ko`. A Korean title in Edit is `ko`, an English one is not.
3. **Login**: below 640 px the room above is 20 px. From 640 px the style is as before.
4. **The rule**: each text with "reload the page" in the code of the app, the server and the packages gets one "Reload" button, and no "Try again". A new text like
   this cannot be forgotten.
5. **Each place of the table**: the button is there, one tap reloads once, and the typed text is still in the form before the tap.
6. **Text that is not saved**: with new text, the page asks before it closes. After a good save it does not.
7. **Review**: rating a card that is gone opens the next card, says the new text, and shows no "Reload".

Some old tests hold the two old texts and change with them.

## Checks by hand

All with invented lessons, and a pretend Claude and voice.

- **Emulator, tab and installed app**: "Translate" in the menu changes nothing on Today, a lesson, a review card and the login page. The offer does not come on the
  test page. The keyboard on both phone sizes. "Reload" with new text, "Cancel" and "Reload".
- **Normal browser at 390, 768 and 1440 px, light and dark**: the login page, and each message of the table with its button. At 390 px, the bar in Edit lesson with message and
  button must leave room for the sentences. Pages without a message look the same as before.
- All tests, the type check and the builds, not at the same time as the emulator.

**Only the owner, on the real phone, after the deploy, about three minutes**:

1. Log out in the installed app and tap the password field. "Log in" can be seen above the keyboard. Log in.
2. Open Sona in Chrome, open a lesson, and tap "Translate…" in the three dots. The Korean stays as it is.
3. In "Add a lesson", type a word, then close nothing and save nothing. Go back: Sona asks first, as before.

## Steps with their own yes

1. **[YES]** This spec, with the choices A, B and C.
2. **[YES]** The code, with `DESIGN.md` in the same change.
3. **[YES]** The commit.
4. **[YES]** The deploy. The exact change is shown first.

## Checked before this spec

- The code on the last commit `eab33c8`, and the app that was built from `2245a43`.
- The emulator with Chrome 133. The owner's Chrome is newer. Its code for the offer was read, not run.
- **Not checked before this spec**: the owner's phone (checked later, see below), another keyboard than Gboard, an iPhone, and a phone on its side with the keyboard.

## Checked after the code (2026-12-26)

- All 980 tests, the type check and all builds are good. The new tests failed before the code.
- **Emulator** (Android 16, Chrome 133): "Translate" in the menu changed nothing on Today, a lesson, a review card and the login page. On the test page marked as Korean,
  the offer did not come in 3 cold starts. "Log in" ended at 400 px in all four cases of the table, and the parts that can be seen were the same as measured before.
- **Installed app**: with an ended login and new text, "Reload" asked first. "Cancel" kept the text, "Reload" opened the login page with the way back.
  For a line that is gone, "Reload" opened the lesson again without a question.
- **Edge** at 390, 768 and 1440 px, light and dark: the login page, and the messages with their button. Pretend answers of the server were used for them.
- Added while checking: on a phone the bar in Edit lesson is higher with "Reload", so the page keeps more room above it for the field with the focus.
- **Checked by the owner on the real phone, after the deploy (2026-12-27): "All three work".**
