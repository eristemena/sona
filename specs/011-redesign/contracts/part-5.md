# Contracts: Part 5, Library, Add a lesson and Settings

All rules and values of the look: `DESIGN.md`. No migration, see [data-model.md](../data-model.md).

## What the server gives and takes

| Call | Before | New |
|---|---|---|
| `content/listLibraryItems` | name, kind, level, source, date, number of sentences | also `place`: `{ sentenceNumber, isFinished, lastReadAt }`, or `null` for a lesson that was never opened |
| `content/generatePracticeSentences` | topic, number, level | also an optional `title`. Without it: the topic, as before |

`place` comes from the same row as the place of Reading, so both always say the same. `sentenceNumber` counts the
sentences that exist now, so a deleted sentence leaves no hole. A lesson without a sentence at its place says 1.

## The order "Last read"

1. Lessons with a place, the last saved one first. A finished lesson too.
2. Lessons without a place, newest first.

Opening a lesson saves nothing (part 4), so a look inside does not change the order. When the learner comes back from a
lesson, the Library waits until the place is saved, and then loads the list again.

## What a click does

| Click | What happens |
|---|---|
| A row | the lesson opens at its place |
| Three dots, Edit | Edit lesson opens. Save and "Stop editing" go back to the Library |
| Three dots, Delete | a question first |
| Add a lesson | the full page |
| The main button of Add a lesson | the lesson is made and opens at once |
| "Library" in Add a lesson, with new text | "Leave without saving?" first |

## Pages

| Page | 1200 px and more | 641 to 1199 px | to 640 px |
|---|---|---|---|
| Library, top | number, tabs, search, sort, Add on one line | number and Add, then tabs, search and sort | number, a search button, a plus button, then tabs. The search button shows search and sort |
| Library, row | one line of 66 px | two lines | two lines, without kind and level |
| Add a lesson | four ways on the left, fields on the right | four ways in two columns, fields below | first the four ways, then the fields. The main button is at the bottom |
| Settings | two columns: Reading and Connections and login, Study and AI use | one column: Reading, Study, AI use, Connections and login | the same. The choices use the full width |

## Keys

| Where | Key | What it does |
|---|---|---|
| Three dots | up, down | the option before, the next one |
| | Esc | closes, and the focus goes back to the dots |
| How many sentences? | left, right, up, down | one less, one more |
| | Home, End | 5, 30 |

## Texts

| Place | Text |
|---|---|
| Row | 7 of 30 / finished / 30 sentences / added 3 August / added 3 August 2025 / added 3 August, 09:05 (both on one day) |
| Kinds | Article, 중급 / Subtitle, 중급 / Generated, 중급 |
| Sort | Last read / Newest first / Oldest first / Name A to Z / Name Z to A |
| Ways | Make practice sentences: You choose a topic / Paste Korean text: An article, a post, song words / From a web page: Give the address of an article / Subtitle file: A Korean .srt from a drama |
| Make practice sentences | What should it be about? / English or Korean. For example: subway directions, weekend plans. / How many sentences? / 5 to 30. Click a square to choose. / New words go to your cards only when you add them. |
| The other ways | Korean text, 4 sentences / Address of the article / Subtitle file, Choose a file, or drop a Korean .srt file here |
| Level | TOPIK 1 to 2 / TOPIK 3 to 4 / TOPIK 5 to 6 |
| Title (optional), empty | the topic, or "Uses the topic" without one / Uses the first sentence / Uses the title of the page / Uses the name of the file |
| Main button | Make 10 sentences / Save the text / Get the article / Add the subtitles / Save it again |
| The same text again | You have this text already, in the lesson "…". |
| The limit | the reason of the server / Your topic stays here. You can still paste text or use a subtitle file. |
| A wrong file | Choose a subtitle file that ends with .srt. |
| Delete is refused | X stays. / the reason of the server |
| Search on a phone | Search and sort |
| Leave | Leave without saving? / Your text will be lost. / Leave / Keep writing |
| Settings, AI use | Limit for new AI and audio / Saved answers and saved audio do not count / 100 in one hour, 300 in one day |
| Settings, Paper, to 640 px | Same as phone |

The row with the limit shows only where there is one: on a server, not in the desktop app.
