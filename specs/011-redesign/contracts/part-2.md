# Contracts: Part 2, the new look

No request, answer or table changes. Only texts, colours and shapes. All rules and values: `DESIGN.md`.

## Pages

Each page has one main button (FR-026). It is the only filled one.

| Page | Tab title | Main button | Menu |
|---|---|---|---|
| Home | Today - Sona | Start review. With no due card: Continue reading, or Open library when there is no lesson to continue | yes |
| Library | Library - Sona | Add a lesson | yes |
| Add a lesson (still a dialog) | Add a lesson - Sona | the button at the bottom | behind it |
| Reading | the lesson name - Sona | Play | no, "Library" goes back |
| Edit lesson | Edit the lesson name - Sona | Save changes | no, "Stop editing" goes back |
| Review | Review - Sona | Show the meaning. After it: the four ratings | yes, until part 3 |
| Settings | Settings - Sona | none | yes |
| Login | Log in - Sona | Log in | no |

## Widths

| Width | What changes |
|---|---|
| to 640 px | menu at the bottom, 20 px edge, one column, a question and Add a lesson use the full width |
| 641 to 1199 px | menu at the top, 32 px edge, one column. The Library has two cards in a row |
| from 1200 px | 48 px edge, columns as today, content at most 1344 px |

## A failure

The text in `--red` with `role="alert"`, next to what failed. Then in `--soft` what still works. "Try again" where a
page could not load. No box, no icon, no bar at the top.

| Place | When the server cannot be reached |
|---|---|
| Menu | no number after Review |
| Home, Library, Settings | the reason in the place of the content, with "Try again". Library adds "Your lessons will show when the server runs again." |
| Settings, a change | the reason, or "This change was not saved.", next to the changed group |
| Reading, audio | the reason above the audio bar, with "Try again" |
| Reading, a word | the reason in the place of the meaning |
| Review, Add a lesson, Edit lesson | as in part 1, in the new look |

## Texts

### On a page

| Today | New |
|---|---|
| Dashboard | Today |
| Saved content / 13 items in your local library | 13 lessons. Without a loaded list: Lessons |
| Add content / Save new Korean study material | Add a lesson |
| Title (A-Z), Title (Z-A) | Name A to Z, Name Z to A |
| No results for "…" / Try a different search term… | No lessons found for "…". |
| No items in this view | No articles yet. / No subtitles yet. / No generated lessons yet. |
| Your library is empty | No lessons yet |
| Loading your local library…, Preparing your local shell…, Loading … | no text: empty rows or an empty sheet, after 200 ms |
| The home dashboard could not be loaded from local study data. | Today could not be loaded. |
| Subtitles, Paste article, Scrape article, Generate practice | Subtitle file, Paste Korean text, From a web page, Make practice sentences |
| Import subtitles, Save pasted article, Scrape article, Generate practice sentences | Add the subtitles, Save the text, Get the page, Make 10 sentences |
| Save duplicate anyway | Save it again |
| The selected subtitle file is empty. / is larger than 1 MB. / could not be read. | The file is empty. / The file is larger than 1 MB. Choose a smaller one. / Sona could not read this file. |
| Delete library item / Delete item | Delete {name of the lesson}? / Delete lesson, Keep it |
| Edit content, Save, Discard | Edit, Save changes, Discard |
| Review progress will be affected / Continue anyway | Save the changes? / Save anyway, Go back |
| Discard changes? | Leave without saving? / Discard changes, Keep editing |
| Daily review | Review |
| Reveal answer | Show the meaning |
| Edit details, Save details | Edit card, Save card |
| Mark known, Clear known status, Undo known word | I know this word, Undo, Undo |
| Grammar pattern, Grammar details | Pattern, Explanation |
| Captured from reading | Saved while reading |
| No saved meaning yet. … | No meaning yet. |
| Saved good. Next review in 3 days. | 빵 comes back in 3 days. For 1 day: tomorrow. For less: soon |
| Marked 빵 as known. / Restored 빵 to review. | You know 빵. It does not come back. / no text |
| Saved review details for this card. | no text |
| Session complete. | the number of cards in a word: Five words done. One card: One word done. |
| Nothing is due right now. | No words to review now. |
| Known words you already own | Do you know some words already? Choose the words you already know. Sona then does not make cards for them. You can change this later. |
| Looking up..., Finding this word in context. | Looking it up |
| No explanation right now, Lookup unavailable · No answer | no text, only the reason |
| Add to deck +, Added, Already in deck | Add to deck, In your deck |
| Known word, Already known | You know this word. |
| Deferred | Saved. Its card comes later. |
| Audio unavailable, Retry audio | no title, Try again |
| Block audio could not be loaded. … | Audio is unavailable right now. You can still read the text. |
| Appearance: System, Dark, Light | Paper: Same as computer, Blackboard, Paper |
| Azure Speech Key (TTS), Claude API Key (Text) | Voice service, AI for words and grammar |
| Keys stay on the server. … | only for a refused or missing key: what to do |
| TTS voice, Preview | Voice, Listen. "Hyunsu, a Korean man" |
| Daily review goal | Daily goal. It goes away in part 3 |
| Re-seed known words | Known words, Add again |
| Annotation cache duration, Clear annotation cache | Remember word answers, Saved word answers with Clear |
| Settings could not be saved locally. / Saving changes locally... | This change was not saved. / no text |

### From the server, only when a page shows them

| Today | New |
|---|---|
| Only http and https article URLs are supported. | The address must start with http or https. |
| Generated content could not be created right now. The local library remains available. | Sona could not make the sentences right now. |
| 2 review card(s) will be lost … / reset … | 2 review cards will be lost … One card: 1 review card … |
| … deck … source context preserved / deferred activation … pacing limit | In your deck. / Saved. Its card comes later. |

A text that is not here and that has "content", "item", "block", "TTS", "LLM", "cache", "seed", "shell" or "local" in
it gets a plain one too, and is added to this list.

### Added while building

| Place | Text |
|---|---|
| Home | 38 cards are ready for review. / Daily goal: 20 cards. 4 days in a row. / The last 7 days / No reviews in these 7 days. They show here after your next card. / Newest words / Or keep reading |
| Library, card | 10 sentences, about 1 minute |
| Library, the same lesson again | You already have this lesson. |
| Reading, a word fails | the reason, then: Words you looked up before still open. / A card you add now has no meaning yet. |
| Reading, a word without a reason | Sona could not look up this word. |
| Review, no card | No words to review now. Words that you add while reading come here. |
| Known words | 120 words added. Sona does not make cards for them. |
| Levels | TOPIK 1, TOPIK 2, Common words for TOPIK 1, Common words for TOPIK 2 |
| Settings | This device. Stays logged in for 30 days after the last use. Log out |
| A web page that cannot be read | the reason, then: You can paste the text instead. |

## Places that differ from the guide

- The four ratings stay in view at the bottom of a long card, when the window is at least 600 px high.
- The word note never covers the header or the audio bar.
- The hints for keys show from 1200 px.
