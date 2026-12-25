# Contract: Part 1

## API

| Method | Change |
|---|---|
| `settings/getStudyPreferences` | without `maxLlmCallsPerSession` |
| `settings/saveStudyPreferences` | the same, in and out. The old field is refused with 400 |
| `shell/getHomeDashboard` | same form. `streakDays` and `weeklyActivity` count a day from its first rating |

## When something is not saved in Review

An error has `role="alert"` and the red box. The success box is only for a success.

| What failed | Text, when there is no reason | Then | Place |
|---|---|---|---|
| A rating | Your rating was not saved. | Choose your rating again. | above the ratings |
| A known word | This word was not saved. | Try again. | above the ratings |
| Undo | Undo did not work. | | above the card, with Undo |
| The card form | The card was not saved. Try again. | | above "Save details". The form stays open |

With a reason, for example "Sona cannot reach the server. Check that it is running.", the reason stands in the
place of the first text. "This card was already reviewed." shows on the next card.

## When the login ends

| Page | New text means | Place of the message |
|---|---|---|
| Edit lesson | a changed title, level or sentence, a new or removed sentence | a bar at the top that stays in view |
| Add a lesson | text in the article, address, topic or title | above the buttons |
| Edit card | a changed field in the open form | above "Save details" |

Text: "Your login ended. Copy your new text, then reload the page." Without new text, or when it is discarded,
`/login` opens. A chosen subtitle file is not new text: it is still on the computer.

## Keys in Review

| Key | Card closed | Answer open |
|---|---|---|
| Space | opens the answer | nothing |
| 1, 2, 3, 4 | nothing | Again, Hard, Good, Easy |
