# Sona: Design Guide

The look is Korean manuscript paper (원고지).

This guide is for the person or AI that builds the screens. Follow it. A change to it needs the owner's yes.

- **(NEW)** means Sona could not do this before the redesign. See [New features](#new-features).
- **(LATER)** means do not build it in the redesign.
- **(NOT DRAWN)** means only the rule exists, no drawing.
- The redesign came in five parts. [specs/011-redesign](specs/011-redesign/tasks.md) says what was done in each.

---

## The idea

Korean children learn to write on squared paper, one syllable in each square. The teacher marks it with a red pen. Sona looks like that paper.

Four rules hold everything together:

1. **Squares are only for Korean and for counting.** Letters, sentences, cards and days. Never as decoration.
2. **Red is the teacher.** Red marks what you tapped, what a word means, where you are, what is switched on or chosen, and how a card went. The only red buttons are Clear and Delete.
3. **Yellow is the voice.** Yellow marks the word you hear now, and the one place where you are now. Nothing else is yellow.
4. **One main action on each screen.** It is the only filled dark button. All other buttons have an outline or are plain text.

Sona is easy to start after a break. Show the small next step first. Never show a big number of waiting cards, a lost streak, or a message that sounds like blame.

---

## Colours

Light is called **Paper**. Dark is called **Blackboard**.

| Token | Paper | Blackboard | Use |
|---|---|---|---|
| `--desk` | `#E9EDF0` | `#10241F` | Page background |
| `--paper` | `#FFFFFF` | `#19352D` | Sheets, reading area, phone menu |
| `--ink` | `#18202E` | `#F1F4EC` | Main text, current sentence |
| `--dim` | `#39424F` | `#C5D3CA` | The other sentences in a lesson |
| `--soft` | `#5B6675` | `#A9C0B5` | Labels, help text, sentence numbers |
| `--red` | `#C62A26` | `#FF9B86` | Red pen: meaning, circle, marks, progress |
| `--hl` | `#FFE254` | `#FFE254` | Spoken word, current position |
| `--grid` | `#EBA9A5` | `#4D7A6B` | Squares around active Korean, margin line |
| `--gridlo` | `#F5D6D4` | `#2F5448` | Squares around other Korean, thin dividers |
| `--line` | `#D3DAE0` | `#2F5448` | Border under the reading header, above the phone menu |
| `--cal` | `#C3CCD3` | `#3C6456` | Calendar squares |
| `--edge` | `#7C8896` | `#6F9A8A` | Border of steppers, choice buttons, levels and the file box |
| `--hlb` | `#9A7B00` | `#E0B800` | Border of the spoken word |
| `--btn` | `#18202E` | `#F1F4EC` | Main button background |
| `--btnt` | `#FFFFFF` | `#12261F` | Main button text |
| `--bar` | `#18202E` | `#0B1A16` | Audio bar |
| `--knob` | `#FFFFFF` | `#10241F` | Round knob in a switch |
| `--shade` | `#33445514` | `#00000033` | Sheet shadow |

Fixed colours, the same in both themes:

- Text on yellow: `#111111`.
- In the audio bar: text `#FFFFFF`, empty squares and borders `#5E6B7E`, filled squares `#FFE254`.

**Contrast, measured.** Text needs 4.5 : 1. A border that shows a control needs 3 : 1.

| Pair | Paper | Blackboard |
|---|---|---|
| `--ink` on `--paper` / `--desk` | 16.3 / 13.9 | 11.9 / 14.6 |
| `--dim` on `--paper` / `--desk` | 10.2 / 8.6 | 8.5 / 10.5 |
| `--soft` on `--paper` / `--desk` | 5.8 / 5.0 | 6.9 / 8.4 |
| `--red` on `--paper` / `--desk` | 5.6 / 4.7 | 6.5 / 8.0 |
| `--btnt` on `--btn` | 16.3 | 14.3 |
| Black on yellow | 14.6 | 14.6 |
| `--edge` on `--paper` / `--desk` | 3.6 / 3.1 | 4.2 / 5.2 |
| Border or fill of the spoken word on `--paper` | 4.0 | 10.2 |
| Empty square on the audio bar | 3.0 | 3.3 |

- Do not put `--soft` or `--red` text on `--gridlo`: that is only 4.1 to 4.4 : 1.
- Never use `--grid`, `--gridlo`, `--cal`, `--edge` or `--hl` as a text colour.
- The thin lines of the squares are weak on purpose (1.4 to 2.7 : 1). They are only paper. The progress always has its number beside it, for example "7 of 30".

**Theme choice:** Paper, Blackboard, or Same as computer. To 640 px the last one is "Same as phone", so it stays on one line.

---

## Fonts

| Font | Weights | Use |
|---|---|---|
| **Gowun Batang** | 400, 700 | All Korean study text, titles, lesson names |
| **IBM Plex Sans KR** | 400, 500, 600 | Buttons, labels, help text, numbers, explanations |
| **Nanum Pen Script** | 400 | The meaning of a word, in red. Nothing else. |

**Files.** Serve the fonts from Sona, not from a CDN. Use the packages `@fontsource/gowun-batang`, `@fontsource/ibm-plex-sans-kr` and `@fontsource/nanum-pen-script`. They are split into about 95 parts for each weight, and the browser loads only the parts it needs.

| Measured with the Google Fonts files, which are split the same way | Size |
|---|---|
| All six weights on the server | 8.3 MB |
| Library, Settings, Login | 20 to 75 KB |
| Today, Review, Reading | 200 to 285 KB |
| Reading without squares (the largest) | 375 KB |

This is the first visit. Later, the browser has them already. All 11,172 Korean syllables are in all three fonts, so no letter falls back to another font.

**Licence.** All three have the SIL Open Font License 1.1. Free to use and to serve yourself. Keep the licence text next to the font files. "Plex" and "Nanum" are reserved names: do not cut or change those files yourself and keep the name. Use the parts as they are published.

Fallbacks: `serif` for Gowun Batang, `sans-serif` for the other two. Use `font-display: swap`. A square has a fixed size, so nothing moves when the font arrives.

| Text | Font | Desktop | Phone |
|---|---|---|---|
| Screen title | Gowun Batang 700 | 32 to 46 px | 28 px |
| Section title | Gowun Batang 700 | 27 px | 22 px |
| Lesson name in a list | Gowun Batang 700 | 22 px | 19 px |
| Word in the word note | Gowun Batang 700 | 44 px | 32 px |
| Meaning, Review | Nanum Pen Script | 84 px | 56 px |
| Meaning, word note | Nanum Pen Script | 50 px | 40 px |
| English sentence between squares | Gowun Batang 400 | 27 px, line height 42 px | 19 px |
| Lesson text, no squares | Gowun Batang 400, current one 700 | 31 px, line height 1.75 | 22 px |
| Main button | IBM Plex Sans KR 600 | 17 px | 17 px |
| Normal text | IBM Plex Sans KR 400 | 16 px, line height 1.5 | 16 px |
| Kind of the word, Review | IBM Plex Sans KR 400 | 18 px, line height 24 px | 16 px |
| Smallest text | IBM Plex Sans KR 500 | 13 px | 13 px |

- Titles in English also use Gowun Batang.
- Use normal sentence case. No capital-letter labels and no wide letter spacing.
- Set `word-break: keep-all`, so Korean words do not break in the middle.
- **A long meaning gets smaller, not cut.** The longest one today has 86 letters.

| Letters in the meaning | Review | Review, phone | Word note | Word note, phone |
|---|---|---|---|---|
| Short | 84 px | 56 px | 50 px | 40 px |
| Medium | 64 px, above 14 | 44 px, above 14 | 38 px, above 20 | 32 px, above 20 |
| Long | 52 px, above 28 | 34 px, above 28 | 29 px, above 45 | 25 px, above 45 |

- **A long lesson name** stays on one line and ends with "…" in the Library and in the Reading header. The full name is in the tooltip and for the screen reader. On a card ("Saved while reading") it can use two lines.
- A long pattern, explanation or translation takes more lines. Nothing is cut. If a sheet gets too full, the sheet scrolls and the buttons stay.

---

## Squares

There are four kinds.

### 1. Practice squares (one word, big)

For the word on Today and on a review card. Each square has a thin cross inside in `--gridlo`.

| Place | Square | Letter |
|---|---|---|
| Review, front | 212 px | 70% of the square |
| Review, back | 168 px | 70% |
| Today | 90 px, 96 px from 641 to 1199 px, 70 px on a phone | 70% |
| Today, an exercise | 64 px, 52 px below 768 px | 70% |
| Phone, a review card | 77 px | 70% |
| From your cards | 48 px, 46 px from 641 px, 31 px on a phone. No cross inside | 70% |

These are the largest sizes. For a long word use `min(size, free width / number of letters)`, so the word always stays on one row.

### 2. Text squares (sentences)

| | Desktop | Phone |
|---|---|---|
| Square | 41 px | (free width + 9) / 10, about 37 px |
| Columns | 20 at most | 10 |
| Letter | 66% of the square, Gowun Batang 700 | same |
| Space between rows | 11 px | 8 px |

In Reading, the width of the window decides about this space: 8 px up to 640 px, and 11 px from 641 px. The size of a square cannot decide it. On a computer a square can be 37 px too, when 20 of them just do not fit.

On a review card and on Today the squares can be larger: 61 or 49 px, when the sentence then needs at most two rows. A sentence of one row has no empty squares at its end.

Rules for laying out a sentence:

- One syllable in each square. A space is one empty square, also between two English words.
- Break the row **between words**. The empty squares at the end of the row stay visible.
- A new row never starts with an empty square.
- **Every sign has its own square** and stays with its word: comma, full stop, quotes, brackets, dash, %, and any other sign, also an emoji. Never leave a sign out.
- Two or more dots in a row ("..." or "…") share one square.
- A row never ends with an opening quote or bracket, and never starts with a closing sign. This works by itself, because a sign moves with its word.
- The yellow and the red circle go from the first to the last **letter** of a word. Signs before and after stay outside. A click on a sign opens its word.
- Only a word that is longer than a full row breaks inside the word.
- **An English word with a small letter stands whole in one box**: "coffee", "K-pop", "5km". The box has the line of the squares and no lines inside. The letters are 62% of the square and stand in the middle.
- The box is as wide as a full number of squares: the width of the word and 24% of a square, up to the next whole square. "coffee" needs 2, "strawberry" needs 4. It is the same number on a phone.
- The Korean ending and the signs of an English word have their own squares: "coffee | 를", "beautiful | !". The yellow, the red circle and the pen line cover the box and the ending.
- Only capitals and digits: one capital in each square, and two digits in each square at 50%, as on real Korean paper. A digit alone in its square is as large as a capital.
- An English word that is longer than a full row has two letters in each square at 50%.
- **A sentence without any Korean has no squares.** It is a normal line. Song lyrics have many of these. The words still open the word note.
- Neighbour squares share one 1 px border (`margin-right: -1px`).

### 3. Progress squares (counting)

One square is one sentence or one card. In [Listen and build](#listen-and-build) and [Build from meaning](#build-from-meaning) it is one line of the round.

| State | Look |
|---|---|
| Done | Filled red |
| Now | Filled yellow, red border |
| Not yet | Empty, `--grid` border |

In the Library and on Today: 9 × 13 px. For a round that waits on Today: 13 × 13 px. In the audio bar: 14 px high, yellow instead of red, and they share the full width. If a lesson is too long, make the squares narrower, down to 4 px. Narrower than that, or above 80 sentences, show one normal bar. (NOT DRAWN) For a lesson of 53 to 80 sentences, only Today does this now, at each width where its squares would be narrower than 4 px.

### 4. Calendar squares (days)

30 × 30 px, one for each day of this month. Today has a red border and a red number. A study day has a red ○ mark behind the number.

---

## The red pen

These shapes are drawn by hand on purpose. Copy the paths. Do not replace them with perfect shapes or icons.

**Circle around the tapped word.** `viewBox="0 0 100 100"`, `preserveAspectRatio="none"`, line 2.6 px with `vector-effect: non-scaling-stroke`, round ends. It goes 9 px outside the word on the left and right, and 8 px at the top and bottom. It does not go around the full stop.

```
M18 14C48 -2 92 4 98 42C103 82 62 102 32 97C4 92 -6 50 8 26C16 10 42 2 66 5
```

**Line under a word from your cards.** `viewBox="0 0 100 10"`, `preserveAspectRatio="none"`, line 2.6 px with `vector-effect: non-scaling-stroke`, round ends. It goes from the first to the last letter of the word, with its ending, 5 px under the squares. Signs stay outside. Without squares it stands under the letters, and lower under the yellow word. A word on two rows has a line on each row.

```
M1 6C22 3 47 7 70 5C82 4 92 4 99 6
```

**The word that you looked for** has no pen line. It has a straight 2 px line in `--red` directly under its letters, only in the [Library](#word-search). The pen line stays for your cards.

**Marks for the four ratings.** `viewBox="0 0 48 48"`, shown at 46 px, line 3.2, round ends.

| Rating | Key (NEW) | Mark | Path |
|---|---|---|---|
| 다시 Again | 1 | / | `M31 9L13 39` |
| 어려움 Hard | 2 | △ | `M24 9L40 38H9Z` |
| 좋음 Good | 3 | ○ | `M27 8C10 6 6 24 11 33C17 44 38 42 41 26C43 13 32 7 21 10` |
| 쉬움 Easy | 4 | ◎ | `M27 5C8 3 3 24 8 34C15 47 41 45 45 26C47 11 33 3 19 8` and `M26 15C16 14 14 24 17 29C21 35 33 33 34 25C34 18 29 15 23 17` |

---

## Logo and icons

소나 in two squares of Korean writing paper. The app draws the mark itself (`apps/renderer/components/ui/logo.tsx`). The login page and the icons have their files in `apps/server/login/`. All shapes are outlines drawn for Sona, so no font and no font licence is needed.

| File | Use |
|---|---|
| `sona-mark.svg`, `sona-mark-dark.svg` | The mark: top menu, login page, phone Home. The dark file is for Blackboard. |
| `sona-name.svg`, `sona-name-dark.svg` | The mark with the name "Sona". For places outside the app, such as a README. |
| `sona-mark-one-colour.svg`, `sona-name-one-colour.svg` | One colour. Put the SVG in the page, and it takes the text colour (`currentColor`). |
| `favicon.svg`, `favicon.ico` | Browser tab. The ICO file has 16, 32 and 48 px. |
| `apple-touch-icon.png` (180 px) | iPhone and iPad home screen |
| `icon-192.png`, `icon-512.png` | Android home screen, web app manifest (`manifest.webmanifest`) |
| `icon-maskable-512.png` | Android cuts this one round. The same letter, about half as large, on a full red square |
| `sona-icon.svg` | The source of the large icons |

- **Colours:** `--red` on `--paper` or `--desk`. On photos or other colours, use one colour, black or white.
- **Icons are the same in both themes:** white 소 on `#C62A26`. They show only 소, because two letters are not clear at 16 px.
- `favicon.svg` and the 16 px picture have a simpler 소, drawn on a grid of 16 px. Do not make the large icon smaller for this size.
- **Smallest size:** the mark is 24 px high or more. Below that, use the icon.
- **Free space** around the mark: at least a quarter of its height.
- Give the logo the text "Sona" for screen readers.
- The icons fill the full square. The phone rounds the corners itself. Only `icon-maskable-512.png` is marked as "maskable" in the manifest: Android would cut the letter of the others.
- Do not stretch the mark, change the letters, fill the squares or use only 나.

---

## Spacing and shape

- Page edge: 48 px on desktop, 20 px on a phone. The Reading screen uses 40 px, and 14 px on a phone.
- Space between sheets: 24 px on desktop, 16 px on a phone.
- Inside a sheet: 44 to 64 px on desktop, 20 px on a phone.
- **Sheets have square corners.** Buttons and small keys have 3 px. Only switches and the Play button are round.
- Sheet shadow: `0 12px 30px var(--shade)`. No other shadows, except above the word note on a phone.
- Do not put a sheet inside a sheet. Use a thin `--gridlo` line to divide.

**Sona from its own icon on a phone.** There is no address bar, so the page touches both ends of the screen.

- **Bottom:** `--edge-bottom` is the strip with the line of an iPhone, 34 px. The bottom menu and the audio bar are a row of 64 px and then this strip, 98 px together, in their own colour. Their buttons stand in the middle of the 64 px (`--bar-row`). A phone without a strip keeps 78 px. Under "Save changes" and under the buttons of a card, the strip takes the place of the room there. Everything else at the end of a page gets this room under it. Put nothing to read or to tap in this strip.
- **Top:** the strip with the clock has the colour of the page below it: `--paper` in Reading and Edit lesson, and on a phone in the Library and Settings. Else `--desk`. It follows the choice in Settings, also when the phone has the other one. The phone makes the clock light or dark by itself. An iPhone before iOS 26 gets this colour from `use-top-colour.ts`.
- **Sides:** a phone on its side has free room left and right, for its camera.
- In a browser tab, `--edge-bottom` is 0 and the page looks as always. A new bar at the bottom needs `--edge-bottom` too.
- The white or black screen at the start comes from the phone. Sona cannot colour it.

**Coming back.** After 5 minutes or on another day, the numbers on Today, in the Library and at the end of Review are loaded again. A tap on Today in the menu does this at once when Today is already open, and goes to its top. What is on the page stays until then. An open round, a lesson and a form never change by themselves. When the server has a new version, Sona loads again without a message, on Today at once and else on the next page.

---

## Parts used on many screens

**Top menu (desktop).** 68 px high, on the desk. Logo, Today, Library, Settings, and the date on the right. The current page is in `--ink` with a 3 px red line under it. No number stands in the menu. All practice starts on Today, so Today is also marked at the end of a round. The menu is not shown in Reading, Add a lesson, or during a round.

A click on "Library" opens it fresh, also when it is open already: all lessons, no search, "Last read", at the top.

**Bottom menu (phone).** 78 px high, on paper, three icons with names. The current one is red. Not shown in Reading, Add a lesson, or during a round. From its own icon, it is 98 px high.

**The way back.** The arrow at the top left of a lesson, Edit lesson while it loads, and Add a lesson.

- Its word is the name of the page it opens: "Today", "Library", "Build from meaning" or "Listen and build". That is the page the learner came from. Without one, for example in a new tab, it is "Library".
- Back in the browser opens the same page as the arrow. A lesson or a form that was closed never opens again with Back.
- On a phone a lesson has only the arrow, 44 × 44 px, with the icon 18 px from the edge. Add a lesson keeps its word, and a form says "Add a lesson" when the list of ways is the page before it.
- A screen reader hears "Back to Today".

**Links.** What opens a page is a link: the name of a lesson in the Library, the menu, the way back, "from ..." in the two exercises, and "Open Today" and "Open the Library" on a page that does not exist. Cmd + click and the middle button open a new tab. A link looks the same as the button it was, without an underline. All other controls stay buttons.

**Logo.** The mark, 32 px high. See [Logo and icons](#logo-and-icons).

**Buttons**

| Kind | Look | Use |
|---|---|---|
| Main | `--btn`, 54 px high, padding 26 px, 3 px corners | One on each screen |
| Outline | 1.5 px `--ink` border, no fill, 44 to 54 px high | Second choice |
| Plain | Text only, weight 600 | Third choice, for example "Done for today" |
| Danger | Outline and text in `--red` | Clear, Delete |

On hover, the main button goes to 88% opacity and an outline button gets a `--gridlo` fill. Soft text on a `--gridlo` fill gets `--ink`. A disabled button has 45% opacity.

A button that is working keeps its full colour, so the text stays easy to read. Its text says what happens ("Logging in...", "Testing..."), and a second click does nothing. No spinner.

**Key hint.** A small box with the key name inside the button, 13 px. Hide it on touch screens.

**Input.** No box. One line under the text: 2 px `--ink` when active, 1.5 px `--soft` when not. The label is above, weight 600. The text cursor is red.

**Switch.** 50 × 28 px in Settings, 38 × 22 px in the Reading header. On is `--red`, off is `--soft`.

**Choice buttons.** Joined in one row with 1.5 px `--edge` borders. The chosen one is filled with `--btn`.

**Icons.** Lucide, 2 px line, 16 to 24 px. An icon without text needs an `aria-label`.

---

## Screens

### Today (Home)

All practice of the day is here, in one order. **Main action:** "Show the meaning" of the first due card.

Three sheets, each with its number in the red pen before its name: **1 Cards, 2 Lesson, 3 Exercises**. The number is an order, not a duty. Never mark a sheet as done. From 1200 px they stand side by side with the same width and height. Below that they stand under each other, with the button in the first row of its sheet.

- **Above the sheets:** one line of welcome, only from 1200 px. Below that it is the title of the page for a screen reader.
- **Cards:** the next card in practice squares, its sentence with the sound, "Show the meaning", and "5 cards, about 2 minutes. The other 22 can wait." The second part shows only from 1200 px. "Show the meaning", or the space key, opens the round with the answer of this card already open.
- **Lesson:** its name, the current sentence, progress squares, and Continue, which opens the lesson at that sentence. From 1200 px the name has at most two rows and the sentence three, then "…". Take the last lesson that is not finished. If all are finished, show the last one with "Read again" and "finished".
- **Exercises:** [Listen and build](#listen-and-build) and [Build from meaning](#build-from-meaning), always both, in the same size. From 641 px each has the word it works with in squares, and the same word in the red pen in the language of "Meanings": 소리 "bunyi" or "sound", 의미 "arti" or "meaning". A screen reader does not read these words. Never a number of lines or a price.
- **Bottom, from 641 px:** calendar squares for this month, and the number of study days so far. Today counts as soon as the first card is rated. Do not show a streak.
- **One filled button:** "Show the meaning", or the button of the lesson when no card is due.

| An exercise | Button | Text, from 641 px | Text, phone |
|---|---|---|---|
| Has a line | Start | "Hear a line, then put its words in order." / "See a meaning, then build the line in Korean." Below 1200 px the short ones of the phone | "Hear a line, order its words." / "See a meaning, build the line." |
| A round waits | Continue | The same, and beside the button five squares and "line 3 of 5". Below 768 px without the squares | "line 3 of 5" |
| Has no line | None, and empty squares | The same, and "Play a lesson first. Its lines come here." / "Play a lesson and open its meanings first. Its lines come here." | Only what to do first |

A round that waits counts more than "no line": it can still be finished.

| Case | What Today shows |
|---|---|
| Last study was yesterday or today, or never | "This is for today." |
| Longer ago | "Welcome back. This is for today." Never say how many days were missed. |
| No cards are due | "No words to review now." in the first sheet. The button of the lesson is filled. |
| Cards but no lesson | "No lesson yet." with the outline button "Add a lesson". The data does not allow this today. |
| No lessons and no cards | "Add your first lesson" is the main button. Beside it: "Do you know some words already?" with "Add basic words". No sheets. |
| Loading | The menu and an empty sheet. |

| Part | From 1200 px | 641 to 1199 px | Phone |
|---|---|---|---|
| Room in a sheet | 32 px and 36 px at the sides. 28 px below 1440 px, and in a window lower than 800 px | 26 px, 36 px, 28 px at the bottom | 14 px, 20 px, 16 px at the bottom |
| Number | 55 px | 48 px | 39 px |
| Name of the sheet | 32 px | 27 px | 20 px |
| Squares of the card, at most | 90 px | 96 px | 70 px |
| Sentence of the card | 22 px | 24 px | 20 px, two rows |
| Lesson name | 27 px | 22 px | 17 px, one row |
| Line of the lesson | 22 px, three rows | 20 px, three rows | 17 px, two rows |
| Squares of an exercise | 64 px | 64 px, 52 px below 768 px | None |

#### Today on a phone

Up to 640 px, one card, the lesson and both exercises fit on 390 × 844 px without scrolling. With the menu, the page is 790 px high, and 821 px with long texts and no line for the exercises. In a lower window it scrolls.

The logo and the short date ("Fri 25 December") stand at the top, because there is no top menu. 20 px page edge, also at the end. 16 px from the logo to the first sheet, 14 px between two sheets. The buttons are 46 px high.

"The other 22 can wait." and "sentence 7 of 30" are not shown on a phone. A screen reader still hears the second one, because it cannot see the squares. A longer lesson name ends with "…", and a screen reader hears all of it.

### Library

**Main action:** "Add a lesson".

- One sheet with one row for each lesson, 66 px high, with thin lines between.
- A row shows: name, kind and level, progress squares **(NEW)**, "7 of 30" **(NEW)**, and a menu with three dots.
- **Finished lesson:** all squares are red, and "finished" stands in `--red`, weight 600, in the place of "7 of 30". **New lesson:** all squares are empty, and it says "30 sentences" in `--soft`. (NOT DRAWN)
- **Two lessons with the same name:** each of them shows its date in small `--soft` text after the name: "added 3 August". Add the year if it is not this year. Other rows show no date.
- **The Library keeps its search, its order and its place** for Back, Forward, the arrow and a refresh. After a lesson the row that was clicked has the focus, a lesson or a [line](#word-search), and the list moves only when that row is not on the screen.
- **A click on the row opens the lesson at once.** There is no side panel. The source of the lesson, which is in the panel today, moves to Edit lesson.
- The three dots hold Edit, Move to Songs and Delete, see [Songs](#songs). Delete asks first.
- If the list cannot load, the title is "Lessons" without a number, and there is no "add your first lesson" text.
- Tabs: All, Articles, Subtitles, Generated, Songs. **They always stand on one line**, and nothing scrolls to the side.

| Width | The tabs | Search and sort |
|---|---|---|
| Up to 350 px | 14 px letters. The free room is shared between the words, about 12 px each | Behind the search button |
| 351 to 640 px | 16 px letters. The free room is shared, 14 px or more | The same |
| 641 to 767 px | 12 px between the words | On a line of their own under the tabs |
| 768 to 1199 px | 12 px between the words | On the same line. The search field is 140 px wide |
| 1200 to 1299 px | 22 px between the words | On the same line. The title and "Add a lesson" stand above |
| From 1300 px | 22 px between the words | All on one row. The search field gets narrower when there is less room |

- Each tab is a button 44 px high. On a phone its area reaches to the middle of the space beside it, and "All" and "Songs" reach to the edge of the screen.
- Sort: Last read **(NEW)**, Newest first, Oldest first, Name A to Z, Name Z to A. It starts with "Last read".
- No lessons: "No lessons yet", what a lesson can be, and "Add a lesson". Nothing found: see [Word search](#word-search). The search box keeps its text. An empty tab says "No subtitles yet." (or articles, or generated lessons) and has no "Clear search".
- Phone: name, "7 of 30" and the three dots on one line, progress squares below. "Add" is a plus button.
- **A lesson from your cards** is a normal row. While Sona makes it, "Sona is making a lesson from your cards." is the first row of the list, in `--ink` and as high as a lesson, and the lesson then comes by itself. When it failed, the row is 92 px high: "The lesson from your cards was not saved." in `--red`, the reason in `--soft`, "Try again" and "Close" on the right, or under the text on a phone. It stays until one of them is clicked. After "Close", the focus goes to the first lesson.
- These two rows show with every filter and search, and also above "No lessons yet". The number of lessons does not count them.

#### Word search

The search field finds lessons by name, and each line that has the word. The field says "Lesson or word". Changed on 2 January 2027.

- **The word counts in all its forms**: 우산 finds 우산을, and 먹었어요 finds 먹다 in each form. When Sona is not sure between two words, it takes both.
- **Common words that only look like a verb** are not in the lines of that verb: 살다 does not find 사실 (actually), and 알다 does not find 안 (not). When the learner looked the word up as that verb, it does.
- First the lessons that fit by name, as normal rows. The word in the name has a straight 2 px line in `--red` under it.
- Then the title "17 lines with 우산", in Gowun Batang 700, 27 px, on a phone 22 px, with a `--grid` line under it. It shows the basic form: "10 lines with 먹다", or "12 lines with 듣다 or 들다".
- The title of the page counts the lessons that have a name or a line with the word: "4 of 13 lessons".
- Then one group for each lesson, in the order of the list, with a thin `--gridlo` line between. Left, 400 px: the name, and under it the kind and level. Right: the number of the line in 48 px, the line in Gowun Batang 22 px, and its translation in `--soft`. Without a saved translation the row is lower. Sona never asks Claude for one here.
- Below 1200 px the kind and level stand on the right of the name, or under it when there is no room. On a phone there is no number, and the line is 20 px. A screen reader still hears "Line 7".
- **The same line more than once in a lesson** is one row, with "2 times in this lesson" after it. A click opens the first one.
- **Five lines or more in a lesson:** the first three, then "9 more lines". It opens all of them, and the focus goes to the first new one. They stay open until the search changes.
- A row is at least 44 px high. Under the mouse it is `--gridlo`, and all its text is `--ink`. Its whole area opens [the lesson at this line](#a-lesson-at-a-line).
- The typed word is never sent to the server and never stands in the address. All lines come to the browser once, and the search runs there.

| While the learner types | What happens |
|---|---|
| Each letter | The lessons that fit by name show at once |
| 0.5 seconds after the last letter, or Enter | The lines show |
| A half syllable, such as ㅇ | It does not count yet. The page stays as it was |
| Nothing fits, but it can still become a word of the lessons | The page stays as it was |
| Nothing fits, for 1 second | "No lessons and no lines found for “기린”." |
| Esc, or the X | The whole list, at once |

| State | What the learner sees |
|---|---|
| The lines are on their way, after 0.2 seconds | Blocks in `--gridlo` in the place of the title and three lines |
| No server | The lessons by name stay. In the place of the lines: the message, "You can still search by lesson name." and "Try again" |
| Nothing in this tab, but in another one | "Nothing found in Songs for “수건”." and "Search all lessons" |
| Nothing at all | "No lessons and no lines found for “기린”." and "Clear search" |

**On a phone while typing**, the field goes to the top and the bottom menu is away, because the keyboard takes half of the screen. Enter or a scroll closes the keyboard.

#### Songs

- A song shows only under All and Songs. Its row says "Song, 초급" and "38 lines", or "1 line". "12 of 38" and "finished" stay the same.
- **For a song the app says "line"** in the place of "sentence": in the Library, at Delete, on Today ("line 7 of 38"), at the end of Review ("Read from line 7") and in Edit lesson, where a song has no "Cut into sentences".
- **No songs:** "No songs yet.", then in `--soft` "Paste a song, or open the menu of a lesson and choose “Move to Songs”.", and the outline button "Paste a song".
- **The menu:** Edit, Move to Songs, Delete. For a song: Edit, Take out of Songs, Delete. It is 142 px high and at least 168 px wide, and opens upward when there is no room below. A generated lesson has only Edit and Delete.
- There is no question first: the move is easy to take back.

| After the tap | What the learner sees |
|---|---|
| The row still fits the tab (All) | It stays in its place. The kind changes to "Song". A red tick and "Moved" stand in the place of "3 of 28" |
| The row does not fit any more | The number in the title changes at once. In the place of the row, and as high: a red tick, "“Rain in my shoes” is in Songs now." or "“...” is not in Songs any more.", and "Undo" |
| "Undo" | The row is there again, without "Moved" |
| The move or "Undo" did not work | All stays as it was. In `--red`: "The lesson was not moved. Try again." |
| The lesson was deleted on another device | The row goes away |

- "Moved" and the line with "Undo" stay until another tab is chosen, another lesson is moved, or the page is left. No timer.
- When the last row of a tab leaves, the line with "Undo" stays. The text for an empty tab comes the next time.

### Add a lesson

**Main action:** the button at the bottom. Its text says what will happen, for example "Make 10 sentences".

- This is a full page, not a dialog. Its arrow is [the way back](#parts-used-on-many-screens). After a lesson is saved, Back does not open the form or the list of ways.
- Left: the six ways, in this order: Make practice sentences, From your cards, Paste Korean text, Paste a song, From a web page, Subtitle file.
- Right: only the fields for the chosen way.

| Way | Fields (all but From your cards have Level and an optional Title) |
|---|---|
| Make practice sentences | Topic, number of sentences (5 to 30, start at 10) |
| From your cards | None. It shows the words |
| Paste Korean text | Text area |
| Paste a song | Text area. Each line stays one line |
| From a web page | Address |
| Subtitle file | File button, also accepts a dropped `.srt` file |

- Number of sentences: a row of 30 squares. It must also work with the arrow keys, as a slider.
- Levels: 초급, 중급, 고급. The small text "TOPIK 1 to 2" and so on helps the user to choose.
- If Sona cannot make the lesson, the reason stands above the main button, once.
- If the same lesson exists already, say so above the main button, and change the button to "Save it again".
- File problems: "The file is empty.", "The file is larger than 1 MB. Choose a smaller one.", "Sona could not read this file." The button is disabled until there is a good file.
- Phone: first the six ways, then the fields on a second step.
- 641 to 1199 px: the six ways stand in two columns above the fields.

**Paste a song.** The text field has the size and the letters of "Korean text".

- Under the text: "14 lines." in `--ink`, then in `--soft` "Each line stays one line. An empty line makes a space." With an empty field only the second part. With empty lines between the lines: "17 lines, 5 spaces." Two empty lines make one space, and one before the first or after the last line makes none. A long line that goes over two rows in the field is still one line.
- **Paste Korean text** has the same under its field: "3 sentences, 1 space." and "An empty line makes a space." A web page brings its own spaces, from its paragraphs.
- **Title:** the empty field says "Uses the first line". Under it stands "For example: Title - Singer".
- Button "Save the song", then "Saving...". If it fails: "The song was not saved."
- **The same text exists already,** and that lesson is not a song: under the red text comes in `--soft` "You can move that lesson: choose “Move to Songs” in its menu in the Library."

**From your cards.** Sona writes 10 easy sentences with up to 6 words that were just reviewed. There is nothing to choose.

- "The words you reviewed last", and from 641 px "Hard ones come first." Each word has its squares, its meaning in red pen, and the mark of its last rating, with a name for a screen reader. Without a meaning: "No meaning yet." in `--soft`. Two columns from 641 px, one on a phone.
- "Sona writes 10 easy sentences with these words, for your level 초급." With 3 to 5 words: "with these 3 words". Button "Make 10 sentences", and beside it "Your review dates stay the same."
- While it is made: "Making 10 sentences...", and "This can take up to 2 minutes. You can leave this page. The lesson then waits in your Library." No spinner and no bar. When it is ready and the page is still open, the lesson opens.
- When it failed: the reason in `--red` above the button, and in `--soft` "The lesson was not saved. Your words stay here." or "The lesson was not saved. Try again."
- Fewer than 3 reviewed words: "Save some words first." and "Open the Library", or "Review some words first." and "Review 5 words" when cards are due.

### Reading

**Main action:** Play. It is the yellow round button.

- Header, 64 px: the way back, lesson name, squares switch **(NEW)**, level, Edit. A long name gets shorter with "…". Edit is never cut.
- **Lessons open with squares.** The switch remembers the last choice.
- Sentences stand on the left with their number. The current sentence is in `--ink`, its squares in `--grid`, its number in red with a sound icon. The other sentences are in `--dim` with `--gridlo`.
- **A space between two paragraphs** or verses is empty: no line, no number, no sign, and a tap does nothing. The numbers of the sentences go on.

| | From 641 px | Phone |
|---|---|---|
| With squares | 52 px, one row | 45 px |
| Without squares | 40 px | 28 px |

- The spoken word has yellow squares with a `--hlb` border. The tapped word has the red circle. One word can have both.
- A click on a word opens the word note. A click on a sentence number plays that sentence.
- Keep the current sentence in view. Scroll only when it leaves the middle half of the screen. Stop this while the user scrolls by hand, until the next sentence starts.

**Word note**, on the right, behind a double red margin line. It never covers the text. From top to bottom:

1. The word with a Listen button, and how to say it in Latin letters, with a hyphen between the syllables: "tteo-ol-lil"
2. The meaning in red pen
3. The kind of the word and its basic form: "kata kerja, dari 먹다 (makan)"
4. The pattern, in one line
5. The grammar explanation, after "Explain grammar"
6. What the whole sentence means
7. Add to deck, and Explain grammar or Hide grammar
8. "In 5 other lines", when the word is in other lines of any lesson

- **The kind of the word** is one line of normal text in `--ink`, not bold, in the language of the meaning. The basic form is in Gowun Batang 400 with `line-height: 1`, so the row stays 24 px high, and it is never divided.
  - When the word is already its basic form, only the kind shows: "kata keterangan". The brackets do not show when they say the same as the meaning above.
  - When Sona is not sure, there is no line and no sign for it.
  - The space above and below it is 8 px and 14 px, on a phone 4 px and 8 px. Without the line, the meaning has 22 px under it, on a phone 12 px.
  - For a word from before this line, it comes a moment later. Its place is free from the start, so the buttons do not move: two rows from 1200 px, one row below that. On a narrow phone it can need two rows. Then the note grows at the top, up to its most.
- **The hyphens** follow the sound: 읽어요 is "il-geo-yo". A long word goes on in the next line only after a hyphen. When the letters do not fit the word, they stand there as they were saved.
- **Listen** plays only this word, always slow. A new word needs about a second, because it is the cleanest of three clips. A line that plays pauses at its place, and Play stops the word. After 500 ms of waiting: "Loading..." under the word. When there is no audio, the reason stands there in `--red`.
- **"In 5 other lines"** is a small button: 600, `--ink`, with a thin line under it, as "9 more lines" in the Library. It counts the word in all its forms, without the line that is open. One line: "In 1 other line". None: nothing stands there. It comes together with the meaning, so nothing moves. A click opens the Library with this word, and Back opens the lesson at the line of the word.
- On 320 px "Add to deck" has no plus, so the text of both buttons stays on one line.
- The note stays open when audio plays. Only the X, the Esc key or another word changes it.
- All states:

| State | In the place of the buttons |
|---|---|
| New word | "Add to deck", filled, and "Explain grammar". Play is yellow, so this is still the only filled dark button |
| In the deck | ✓ "In your deck", and "Explain grammar" |
| Known | "You know this word." and "Undo" |
| Saved, but 50 new cards still wait for their first review | ✓ "Saved. Its card comes later." |
| Looking it up | Only the word and "Looking it up" |
| Grammar is on its way | Two grey lines, and the button says "Explaining..." |

- **No answer for a word**: the reason from the server in `--red`, in the place of the meaning. Then "Words you looked up before still open.", the buttons "Try again" and "Add to deck", and "A card you add now has no meaning yet." Leave out the app's titles "No explanation right now" and "Lookup unavailable · No answer".
- **No answer for the grammar:** the reason stands in the place of the explanation, with "Try again". The meaning stays. The reason is never saved on a card.
- An older answer opens at once, and Sona renews it for the next time. Do not change the text while the note is open, and do not show a sign for it. The only exception is the line with the kind of the word.
- With no word chosen: "Click a word to see what it means.", "Press E to see what the line means." and "Press B to break the line down." in `--soft`. On a phone and at 768 px there is no note then.

**Audio bar**, 88 px, always at the bottom: previous, Play, next, what happens after each line, one square for each sentence, "7 of 30", [Meaning](#reading), and the speed: Slow, Normal.

- **After each line**, one button with three choices: Go on, Stop, Repeat. Each click goes to the next choice. It is the same setting as in Settings. A new choice counts at the end of the line. From 1200 px, the button has an icon and the word. Below that it is a 44 px icon, and "Repeat this line" stands above the bar for 2 seconds after a click. It never covers a button: when a word note is open, it stands above the note.
- Repeat waits 1 second before the line starts again. The button stays Pause then, and nothing is yellow. In a page that nobody sees, the line plays to its end and stops.
- Previous starts the same sentence again when it played for more than 1 second. A second click goes to the sentence before.
- A click on a square goes to that sentence.
- The speed is one setting for all lessons and review. When it changes while a sentence plays, that sentence starts again.
- **Changed from today:** the squares replace the slider. You can go to a sentence, but not to a second inside a sentence.
- While the lesson itself is loading, Play is at 45% and the squares are empty.
- The place of "7 of 30" has a fixed width, so the squares do not move when its text changes.
- 641 to 1199 px: the speed is one button, "Slow" or "Normal", that changes on each tap. It is as wide for both words.
- Phone: the bar is 78 px, and 98 px from its own icon, without the squares and without the speed. The three dots at the top hold the squares switch, "Speed" with Slow and Normal, and "Edit lesson". The menu stays open after a tap on the speed.

**Audio that is not ready.** With "Go on", Sona makes missing audio by itself, one sentence ahead. If it is not ready in time, the reader waits a moment:

- The next sentence is already the current one. Nothing in the text is yellow.
- Its square on the bar has a yellow border and is empty.
- After 500 ms, "Loading..." stands in the place of "8 of 30". On a phone, it stands at the top in the place of "8/30".
- The button stays Pause, in full colour. A press on it stops the waiting. The audio does not start later by itself.
- When the audio is ready, it starts at once. When it fails, the strip above the bar shows the reason ([No audio](#no-audio)).
- The same look is used after Play, or after a click on a sentence, when that audio must be made first.
- A new clip takes 1 to 20 seconds. After 5 seconds, the strip above the bar says in `--soft`: "New audio can take up to 20 seconds." It looks like the strip for [no audio](#no-audio), without a button, and closes by itself. (NOT DRAWN)

**Finished.** A lesson is finished when its last sentence was played or chosen.

- After the last sentence, the audio stops, but not with Repeat. All squares on the bar are yellow, "finished" stands in the place of "30 of 30", and the button is Play. Play starts again at sentence 1. The page does not jump before that.
- If the last sentence was only chosen, the bar still says "30 of 30", and Play plays that sentence. The Library already says "finished".
- Opened again, the lesson starts at sentence 1, with the normal bar. The Library keeps "finished" until sentence 2 is played or any other sentence is chosen. So a look inside does not remove it.

**The saved sentence was deleted.** The lesson opens at the next sentence that is left. If there is none after it, it opens at the last one. No message. This alone does not make the lesson finished.

**Without squares:** normal lines, 31 px. The spoken word has a yellow background, the tapped word has the same red circle. Leave about 12 px between words, so the circle and the yellow do not touch the next word or a full stop.

After a reload during audio, the lesson opens at the same place, paused, with Play shown. No word is yellow before the voice plays again.

**A lesson from your cards.** Each word from a card has the red pen line, in every sentence, also in the ones that are not active.

- Above sentence 1, in `--soft`: "Words with a red line are from your cards." When words are missing, it goes on: "5 of 6 words are in this lesson. Not here: 빌려주세요". It scrolls away with the text.
- The tapped word has the circle and no line. When the note closes, the line comes back. The spoken word has the line under the yellow.
- The word note says "From your cards" under the Latin letters. When the card has another ending: "From your cards: 우산". The bottom shows the state of that card, so "Add to deck" does not come for 우산을 when 우산 is a card.
- A screen reader hears "우산을, from your cards".

**Meaning of a line.** "Meaning" on the audio bar, or the key E, shows the current line in the [chosen language](#settings). It stands in the place of the word note: on the right from 1200 px, below that on a sheet above the bar.

- The button is 44 px high, between "7 of 30" and the speed. 96 px wide from 1200 px, 88 px from 641 px, with a border as the other buttons on the bar. On a phone it is 84 px wide, last in the row and without a border. Open: filled white with dark text, as the chosen speed. Not yellow, because yellow is only the voice.
- At the top "Meaning", and X. Then the translation in red pen, because red pen says what Korean means. The same sizes as the meaning of a word: 50, 38 or 29 px, on a phone 40, 32 or 25 px.
- A tap on a word replaces the meaning of the line, and the button replaces the word. X, Esc, E or the button closes it.
- It closes when another line becomes the current one, so you always try the Korean first. There is no setting to keep it open.
- The voice always ends its line. With "Go on" it then waits: the square of the line is full, nothing is yellow, and the button is Play. Play goes to the next line, Previous says this line again. When the note is closed before the end of the line, the voice does not wait. When it is closed after that, the voice stays quiet.

| State | What stands there |
|---|---|
| The voice says the line, with "Go on" | The translation, and in `--soft` "The voice stops after this line." |
| The voice waits | The translation, and "The voice waits here. Play goes on to the next line." |
| "Stop" or "Repeat", a paused voice, or the last line | The translation alone |
| The first time in a lesson, once for each language | Two grey lines after 500 ms, "Claude writes the meaning of each line." and in `--soft` "This takes some seconds, only the first time." |
| No answer | The reason in `--red`, "The lesson and the voice still work." in `--soft`, and "Try again" |
| A line that was changed on another page | "This line was changed. Reload the page." The same look as "No answer", with "Reload" in the place of "Try again" |
| A line without Korean | "This line has no Korean." Claude is not asked, and the voice does not wait |

- If you close it or tap a word while Claude writes, Claude goes on. The next tap shows the meaning at once.
- The text about the voice stands beside the button "Break it down", in 15 px, with room for two lines. Where it has less than 175 px, it stands under the button: on phones up to 370 px, and in the narrow note from 1200 to about 1350 px.
- The word note shows the same translation for its line. Without one, it shows the text that came with the word.
- On a phone and at 768 px, the current line moves above the sheet.
- A page keeps its language until it loads again. The switch on another device does not change an open lesson or an open round, and "Add to deck" saves what the note shows.

**Break it down.** A button under the meaning of a line, or the key B. It shows how the line is built, in the language of the meaning. "Listen and build" does not have it. In [Build from meaning](#build-from-meaning) it is there after "Check".

- The button has an outline and is 48 px high. Its width is fixed, 172 px from 1200 px and 142 px below, so "Break it down", "Writing...", "Hide" and "Try again" stand in the same place. The key sign `B` shows from 1200 px. Nothing above the button moves when the breakdown opens.
- **Rows**, one for each word of the meaning, in the order of the meaning, with a `--gridlo` line between two rows. The word is in red pen, 28 px. Its Korean stands in squares of 30 px. An English word stands whole in one box, as in the lesson. The reason is normal text, with Korean in Gowun Batang.
- The reason stands under the two others, over the full width. The left column is 146 px from 1200 px, 132 px on a phone, 104 px at 320 px. From 641 to 1199 px there are three columns: at least 150 px, at least 200 px and the rest, with 18 px between them. In [Build from meaning](#build-from-meaning) they stay from 1200 px too, because its sheet is wide there. The note in Reading is not.
- A word is never cut and never smaller. When it is wider than its column, only this row changes, and the Korean goes to the next line when it does not fit.
- **Brackets** are for a word that is not in the meaning above, such as "(kamu)". It is in `--soft`, not red.
- **No Korean word:** "left out" when Korean has a word but nobody says it here, "not there" when Korean has no word for it. Both in `--soft`.
- **A tinted square** (`--gridlo`) is a particle or an ending. It comes 5 px after its word. Two words in one row have 18 px between them. An ending or a particle alone has no hyphen. An ending that melts into a syllable has no own square, such as 갔.
- **Steps:** 먹다 → 먹 → 먹었 → 먹었어요, Gowun Batang 21 px, without squares. The new part has the tint. A step is never cut in two, also not at a space. The title is "How the verb is made", "How the verbs are made", "How the adjective is made", or "How the words are made" for both kinds. Without a verb and an adjective, this part is not there.
- Then one short note, only when it helps.
- **The end:** "Claude wrote this. It can be wrong." in `--soft`, and "Make it again" with its price, "about $0.03". It is a plain text button, underlined, 44 px high, with at least 20 px free under it. The price goes with the number of Korean words. There is no question before it: the old one stays until the new one is there.

| State | What stands there |
|---|---|
| Claude writes | "Writing...", and after 500 ms two grey lines, "Claude breaks down this line." and "This takes some seconds, only the first time." The meaning stays |
| B, and the meaning is missing too | First "Claude writes the meaning of each line." and "After that, it breaks down this line." Then the meaning, with the second wait under it. If the first one fails, "Try again" does both |
| No answer, a bad answer, or the limit | The reason in `--red`, "The meaning, the lesson and the voice still work.", and "Try again" |
| Nothing to break down | In the place of the button: "There is nothing to break down here." and "Claude found nothing in it to explain." Not red. With the end |
| More than 30 Korean words | In the place of the button: "This line is too long to break down." and "Make two lines of it in Edit lesson." Without the end, because Claude was not asked |
| The line was changed on another page | "This line was changed. Reload the page." with "Reload" |
| "Make it again" works | "Writing..." in its place. Then a red check and "Made again" for 4 seconds |
| "Make it again" fails | The reason in `--red` and "This one stays." |

- **Lines that come back**, as in the chorus of a song: a breakdown counts for all lines of the lesson with the same Korean and the same meaning. It does not open by itself there.
- It closes together with the meaning, and is closed when you come back to the line. An answer that comes later is saved and does not open by itself.
- From 1200 px only the note scrolls. On a sheet, the note is up to 60% of the screen high while the breakdown is open, and the row with the X stays at the top. After a tap on the button the note is at its top.

Edit opens [Edit lesson](#edit-lesson).

#### A lesson at a line

A line of the [word search](#word-search) opens the lesson there. It is only a look.

- The line is the current one and stands in the middle of the screen. It does not play by itself.
- **The saved place does not change**, and also not "Last read" or "finished". When the saved place is another line, the empty word note says "Your place is still line 28." in `--soft`. On a phone it does not show.
- The look ends with the first step of the learner: Play, previous, next, or a click on a number or a square. From then on the lesson saves its place as always.
- The address is `/lessons/1008?line=24`. A refresh, Forward, and Edit lesson and back open the same line. A number that the lesson does not have opens the saved place.

### Edit lesson

**Main action:** "Save changes".

- The same page as Reading, without squares and without the audio bar. Typing in squares is slow, so sentences are normal lines.
- **Text or List.** A switch at the top right, "Edit as" for a screen reader, 130 px wide. Both show the same text, so nothing is lost at a change, and the line in view and the cursor stay. The device remembers the last one. The first time it is Text.
- Above the lines: "17 lines, 3 spaces." in `--ink`. In Text then in `--soft`: "Each line stays one line. An empty line makes a space." For a text: "Each line is one sentence. An empty line makes a space."

**Text**

- One field with the whole lesson, 22 px on rows of 38.5 px, on a phone 20 px on rows of 35 px. The page scrolls, never the field. A thin line in `--gridlo` under each row, and 2 px in `--ink` under the last one.
- One row is one sentence. Its number stands on the left in `--soft`. A long sentence goes on in the next row without a number. A number over 999 is 13 px on a phone.
- An empty row is a space: a row in `--desk`, without a number. More empty rows together are one space, and empty rows at the start or the end are none.
- A changed or new line has a red number and a red line of 3 px on its left. No words there: the learner is typing.
- The empty field says "Write or paste the text".
- **Cut into sentences**, only for a text that is not a song, and only when a row has more than one sentence: "Line 4 has 3 sentences.", "Lines 4 and 9 have more than one sentence.", and from four rows "4 lines have more than one sentence." Then the button in outline. After it: "Line 4 is now 3 lines." and a plain "Undo". Ctrl+Z takes the cut back in one step too. Sona never cuts by itself.

**List**

- Each sentence is an input of 24 px with its number, and a bin to remove it. A changed sentence says "Edited", a new one says "New".
- Enter cuts the sentence at the cursor, and a pasted text with more lines gives more sentences. A sentence without text is no sentence, and has no number.
- "Add a sentence here" shows under the sentence you are in. For a song it is "Add a line here", see [Songs](#songs). Beside it stands "Add a space here". On a phone the two say "Add a sentence" and "Add a space". When the space is already there, its button has 45% and does nothing. After the last sentence and above the first one there is none.
- **A space** is a row of 44 px in `--desk`: "Space" in `--soft`, and an X in the column of the bins. A new one says "New" in red, on a phone directly after "Space". On a phone the row goes from edge to edge.
  - After "Add a space here", the cursor stays in the sentence. After the X, the sentence above is the one you are in, so one tap brings the space back.
  - When the first sentence of a paragraph is deleted, the space stays before the next one. When a whole paragraph is deleted, one space stays. There is never one above the first sentence.

**Both**

- **What changed**, above "Save changes": "2 lines changed, 2 new, 1 deleted, 1 moved. 1 space added. 15 stay as they are." Nothing old left: "2 new lines, 17 deleted. No old line stays." No change: "The text is the same as before." No text: "Add at least one line. Then you can save." The last two in `--soft`. A number stays in one row with its word.
- A line that moved is the same line. A line cut in three is one changed and two new lines.
- A space that was added and removed again is no change, and spaces that move because a sentence was deleted do not count.
- **A press on a button does not take the cursor away** before the click. The buttons under the sentence would move, and the first press would miss.
- On the right: title, where the lesson comes from, level, what changed, and the two buttons.
- **The source** stands under the title, in `--soft`:

| Lesson | Text |
|---|---|
| Made by Sona | Made by Sona. Topic: Ordering coffee |
| Pasted text | Pasted text |
| Subtitle file | Subtitle file, and its name if the app has it |
| Web page | From a web page. Below it the address, as a link in `--ink` with a line under it |

- The address opens in a new tab, so new text on this page is safe. Leave out "https://". It can use two lines, then "…". The full address is in the tooltip.
- An error stands above the buttons. The right side stays in view while the sentences scroll, so the error is always visible. On a phone it stands above "Save changes" at the bottom.
- After a login that ended, the message stands above the buttons. After a login in another tab, saving works again and the message goes away. "Discard" then opens the login page.
- "Save changes" is disabled when nothing changed or no sentence is left.
- "Stop editing" and "Discard" do the same. They ask first if there are changes.
- **Cards.** A card stays, with its dates, when its word is still in the lesson. It goes with its line, to the piece of a cut line that has the word, or to another line that has it. A noun from two syllables also stays when only its ending changed at the place of its line: 우산을, then 우산이. The card keeps its word 우산을 and gets the new sentence. Only when the word is gone, or Sona is not sure, it asks first: "3 cards will be lost: 월세를, 생선을, 시장에. Their words are not in the new lines." The buttons are "Save anyway" (red outline) and "Go back".
- Saving asks Claude and Azure for nothing. A line that stays keeps its voice, its meaning and its breakdown.
- Phone: title and level first, then the sentences, and "Save changes" stays at the bottom. "Stop editing" at the top also discards.
- **An open keyboard on a phone** makes the page lower, so the bar stands above the keyboard. In a window up to 640 px wide and less than 500 px high the bar is one row of 65 px: what changed, without "stay as they are", and "Save changes". "Discard" is away, because "Stop editing" does the same. With "Cut into sentences" it is 115 px. The cursor is never behind the bar.

### Review

A round of cards. It opens from Today and has no place in the menu. In the app its page is called "Cards", also in the browser tab, and its address is `/review`.

**Main action:** first "Show the meaning", then the four ratings.

- Header: "Stop for now", one square for each card in this round, "card 2 of 5", and "I know this word". The back also has "Edit card".
- "Stop for now" keeps all ratings that are already given.
- **A double tap does only the first action.** After the card, its side or the round changes, or Edit card opens or closes, a second tap at the same place (less than 100 px away) does nothing for 0.7 seconds, whatever is there now: a rating, a button of the end page, or the menu. Nothing turns grey or moves. Another place and the keys work at once.
- After a rating, the next card opens. At the bottom of its sheet, small text in `--soft` says when the last card comes back: "빵 comes back in 3 days.". For 1 day: "빵 comes back tomorrow." For less than 1 day: "빵 comes back soon." Never "in 0 days".
- After "I know this word", the same place says "You know 빵. It does not come back."
- **Undo.** Both texts have a plain "Undo". It works for the last card only, and the line stays until the next card is rated or known, or the round is left. No timer.
  - After Undo the card is the next card again, with its old dates and its answer closed. An open answer of another card closes, and that card comes after it. The number goes back: "3 of 5" is "2 of 5" again. At the end of a round, the round opens again. The line goes away, and nothing says that Undo worked.
  - The text is 16 px in `--soft`. On a phone the last letter of "Undo" stands at the right edge of the text. From 641 px "Undo" stands 14 px beside the text, on the same baseline.
  - A long text gets two rows, and "Undo" stands in the middle of their height. Nothing is cut.
  - While Undo works, the line, the button and all the rest keep their place and colour, and a second tap does nothing. While Edit card is open, "Undo" is disabled.
- If a rating fails, the card stays open with its answer, so the user can choose again at once.
- **Front:** the word in practice squares, and the sentence it came from with the word circled. No meaning, no Latin letters.
- **The red mark of the word** is at the same letters on Today (a red line) and on both sides of the card (the circle). It marks the word where it stands as a whole word, or else, from two syllables on, the start of a longer one: 우산 in 우산을. Then the same with its basic form. After an edit, a noun from two syllables can have another ending: the card 우산을 then marks 우산 in 우산이, but never in 우산꽂이. Only the first place has it. When the letters stand only inside another word, as 물 in 선물, there is no mark.
- **Back:** the same word, the meaning in red pen, how to say it (with hyphens, as in the word note), the kind of the word, the sentence with its translation, and on the right the pattern and the lesson it came from.
- **The kind of the word** is the same line as in the word note. It stands under the meaning and the Latin letters, 8 px below them, on a phone 4 px. It is in the language of the card's texts. An older card gets it with one tap in [Settings](#settings). Until then it has no line, and looks as before.
- The four rating buttons stand in the same place as "Show the meaning", 122 px high. Nothing moves when the answer opens.
- **A card without the [chosen language](#settings)** shows all its texts in the other one, and "Still in English" or "Still in Indonesian" in `--soft` under the meaning, or under the kind of the word. One sign for the whole card, in the free space there. On a card without the kind of the word, nothing moves from 641 px, and on a phone the sentence moves 4 px. The circle never touches it. The ratings work as normal. No button beside it: the cards are made in Settings.
- Keys: space shows the meaning. 1, 2, 3, 4 rate the card. **(NEW)**
- **Edit card** opens the form in the place of the explanation: Meaning, Pattern, Explanation. The ratings are disabled until "Save card" or "Cancel". On a phone it is its own page. Back in the browser closes only the form, and the round stays open. With new text, "Cancel", the arrow and "Stop for now" ask first: "Leave without saving?", with "Keep editing" and "Discard changes". Below 1200 px the four ratings are hidden while the form is open, so "Save card" is not under them. Each field grows with its text: never cut the last line.
- The form changes only the language that the card shows. 16 px above "Save card" it says in `--soft`: "Only the Indonesian text changes." or "Only the English text changes."
- A card without a meaning says "No meaning yet." in `--soft`, with "Edit card" beside it. Without a sentence, the space stays empty.
- The sound button is always there. Without a clip it is at 45%, and the reason stands under the sentence.
- While a new clip is made, the sound button is at 45%, and after 500 ms "Loading..." stands under the sentence in `--soft`. The ratings work as normal. (NOT DRAWN)
- Phone: "Edit card" and "I know this word" stand at the bottom of the sheet. An error or a message takes their place for that card.
- On a short window, the content scrolls and the buttons stay at the bottom. Below 600 px high they scroll too. Nothing that you can click may be hidden under them: "Edit card" and "I know this word" are in the header.
- The signs for keys ("space", 1 to 4) show from 1200 px.

**When something is not saved.** Never use a green box, and never the place of a success text. The card stays open as it was.

| What failed | Text in `--red` | Place |
|---|---|---|
| A rating | Your rating was not saved. | The strip at the bottom of the card. Then in `--soft`: "Choose your rating again." |
| I know this word | This word was not saved. | The same strip, on the front and on the back. Then in `--soft`: "Try again." |
| Undo | Undo did not work. | In the place of the line. Then in `--soft`: "Try again." "Undo" stays |
| Undo, the card changed since then | This card was reviewed again. | The same place, without "Undo": it cannot work any more. Also "This card is not there any more." and "You know this word." |
| Edit card | The card was not saved. Try again. | Above "Save card". The form stays open with the text |
| Edit card, the card is gone | This card is not there any more. | Above "Save card". Then in `--soft`: "It cannot be saved. Copy your new text." The form stays open with the text. No "Reload": it would end the round |
| Edit card, login ended | Your login ended. Copy your new text, then reload the page. | Above "Save card", with "Reload" |

- If the server gives a reason, for example that it cannot be reached, show that reason in the place of the first text. "This card was already reviewed." and "This card is not there any more." are different after a rating: the next card opens and shows it, without a button. In Edit card the form stays open first, and the next card opens after "Cancel" or the way back.
- After a good "Save card", the form closes and the card shows the new text. No message.
- If the login ends and there is no new text on the page, the login page opens at once.
- The word note in Reading uses the same texts for "Add to deck", "I know this word" and "Undo", above its buttons.

**End of the round:** one filled red square for each card, "Five words done.", and the number of study days. Then three choices: read on, 5 more words, done for today. If no cards are left, hide "5 more words". The end page stays until the learner goes on: a card that is due after it comes with "1 more word", and only "Undo" opens the round again.

**The line with "Undo" at the end of a round** is there only once. From 641 px it stands at the bottom of the sheet, as in a round. On a phone that place is below the edge of the screen, so there it stands directly under the study day, or under the text of "No words to review now.": at least 44 px high, with 6 px free above and below the text. The button under it then follows after 8 px, not 20 px. Without a line there is no empty place.

**"Make a lesson from these words"** stands under the study days, because it is about these words. From 641 px it is as wide as its text, on a phone it has the full width. It opens [From your cards](#add-a-lesson). With fewer than 3 reviewed words it is hidden. One button is filled:

| Lesson | Filled | Outline |
|---|---|---|
| One to go on with | Read from sentence 7 | Make a lesson from these words, 5 more words |
| The last one is finished | Make a lesson from these words | Read again, 5 more words |
| None | Make a lesson from these words | 5 more words. Above it: "Stop here, or review some more." |

A list of the words with their marks can come here **(LATER)**.

**Nothing is due:** "No words to review now." and the lesson to continue.

### Listen and build

The learner hears a line without its text, then puts its words in the order of the voice. A round has 5 lines. Nothing about how it went is saved: no score, no study day, no number of hints.

**Main action:** the large button at the bottom. It is always the same button: "Play the line", "Check", "Next line", and "Finish" on the last line.

The header is the one of Review, with "line 2 of 5" and without other buttons. The menus are hidden in a round. "Stop for now" and Back leave without a question.

| Step | In the sheet | At the bottom |
|---|---|---|
| Line 1, before the voice | "First you only listen. The words come after the voice." and empty paper | One button: yellow Play and "Play the line" |
| The voice speaks the first time | "Listen. The words come after the voice." | The voice, and "Check" at 45% |
| Build | "Put the words in the order of the voice.", the paper, the words, "Next word", "Show the line" | The voice, and "Check". It is at 45% until all words are placed |
| Not the order | "Not the order of the voice yet." Then in `--soft`: "The first 2 words stay. Hear it again, then go on." For one word: "The first word stays." For none, only the last part | The same |
| The line | "This is the line.", the line with its signs, its translation in red pen, "from A day at the sea" as a link | The voice, and "Next line" |
| No clip after a tap | In `--red`: "The voice does not play." or the reason of the server. Then in `--soft`: "Press Play to try again, or go on with the next line." On the last line: "or finish." | The voice, and "Next line" |

On a phone the texts are shorter, so that each fits on one row: "The first 2 words stay. Hear it again.", "Hear it again.", "Press Play, or go on with the next line."

**The answer is nowhere on the page before the line is there:** not in a name for a screen reader, not in the title, and not in the paper. Nothing says "right", "good" or "correct".

**The voice.**

- Only the first line of a round waits for "Play the line". After "Next line" the voice starts by itself, over the empty paper.
- If the browser does not let it start, or it needs longer than 3 seconds, "Play the line" stands there again. That is no error, so nothing is red.
- "Loading..." comes 500 ms after a tap: in the large button, later in the place of "Hear it again", and on a phone in the place of "2 of 5". The yellow button shows Pause, and a tap stops the wait.
- When the voice stops working later, the words stay, and "Check" stays the filled button.
- With the line, the voice says it once more, with the yellow word. Before that, nothing is yellow except Play.

**The paper** is always the same, so it never shows how long the line is. It has 20 columns of 60 px on a wide screen, 46 px squares below that, and 8 or 9 columns on a phone. It has 3 rows, on a phone 4. With more than 7 words it has one more, but not on a wide screen. It grows only when the placed words need it.

- **A placed word** has a 2 px frame in `--edge`: tap it, and it goes back. **A word that stays** has no frame: it is written now.
- **A free place** after a word was taken back is a dashed frame of 2 squares, whatever word comes there. The next word fills the first free place.
- A red line shows where the next word comes.

**The words** are buttons in Gowun Batang with a 1.5 px `--edge` frame, without signs. 62 px high on desktop, 56 px on a tablet, 46 px on a phone. Each word keeps its place and its key: after a tap a thin dashed frame stays there. On a phone they stand low in the sheet, near the thumb.

**The voice at the bottom:** yellow Play, "Hear it again" or "Pause", and Slow or Normal. On a phone: yellow Play, and under it one button with the speed. In a phone window lower than 760 px, both stand side by side in a row of 72 px. Then 10 words fit on 390 × 680 px. In a smaller window the sheet scrolls, and the buttons stay.

**"Next word"** writes the right word in the first place that is not right. **"Show the line"** goes to the same page as the right order. "Next line" works after half a second, because "Check" stood in the same place.

**Meaning.** A saved translation shows at once. Else the outline button "Meaning" stands in its place, with the states of [Reading](#reading). A line that was changed says "This line was changed.", without "Reload": it would end the round.

**The end:** the same as in Review, with "Five lines done." and "Stop here, or hear some more." Then "5 more lines" (filled) and "Back to Today". The button says the real number. With no more lines, only "Back to Today" is there, and it is filled. The menus are back, with "Today" marked.

**No line to use:** "No lines to build yet.", "Play a lesson first. Its lines come here." and "Back to Today".

**The round waits for the learner** until "Finish", also on another device, as in [Build from meaning](#build-from-meaning). A line that was not there yet starts with "Play the line", also when some words were placed. A line that was there opens with its text and "Next line", and the voice says it when the browser allows it and its clip is there. There is one round for all languages of the meanings. A line that was changed or deleted leaves the round. The next round first takes other lines.

### Build from meaning

The learner sees the meaning of a line and builds the line in Korean: words, particles, and one of three forms of the verb. A round has 5 lines. Nothing about how it went is saved: no score, no study day, no number of hints. What is not said here is the same as in [Listen and build](#listen-and-build).

**Main action:** the large button at the bottom: "Check", "Next line", and "Finish" on the last line. Before "Check" it has the full width, because the voice would say the answer.

From top to bottom:

1. **The meaning**, in red pen. It stays in its place after "Check".
2. **The text:** "Build this line in Korean."
3. **The paper:** two rows from 1200 px, three on a tablet, four on a phone, three on a phone narrower than 390 px. One more only when the placed pieces need it, so it does not tell how long the line is.
4. **The words**, then **the particles** in their own row, then **the verb** with three forms. All are mixed. Each row has a label, 15 px, `--soft`: "Words", "Particles, each one after a word. One is extra." and "The verb 사다, in one of three forms".
5. "Next piece" and "Show the line".

**The labels** say why there are two tints. They stand above their rows in a window from 900 px high, and on a phone from 840 px high. In a lower window each one stands behind the last button of its row, where it needs no height. On a phone they stand there at every height when the forms need two rows, or the last form would be out of view. On a phone the second one is "Particles, one extra" there. A label that has no room behind its row is not shown.

**Pieces.**

- One particle is extra. It fits the sound of a word, so the sound does not tell which one it is.
- A particle has the tint `--gridlo`, on its button and on the paper, as in "Break it down". On the paper it stands directly after the piece before it. A word gets one empty square before it.
- **The red line** shows where the next piece comes. A tap on a placed piece takes it back, and the red line stands there. A tap on an empty square after a word brings the red line there. So a forgotten particle needs one tap, not a new line.
- **The verb always stands last.** Before the choice it is its basic form, "사다", in a dashed frame in `--soft`. The three forms are there from the start: later, they would tell that the number of pieces is right. The chosen form is filled.
- A button of a form is never cut. On a phone, when three forms do not fit in one row, all get 17 px. When that is not enough, the last one goes to a second row. On the paper, a form that is longer than one row is cut at its last space, and its frame is open there.
- **"Check"** is at 45% until one piece and one form are there. It never waits for the right number of pieces. Before it, nothing says right or not, and the line, the lesson and the voice are nowhere on the page.
- **"Next piece"** goes to the first place that differs from the line of the lesson and puts the right piece there. When all pieces are right, it chooses the form.

**After "Check".** The words "wrong", "mistake", "bad" and "correct" are nowhere.

| Case | Text | In `--soft` | What stands there |
|---|---|---|---|
| The same | Same as in your lesson. | | One line |
| Another line that is right | This is right too. | The underlined parts differ. | "Your line" and "In your lesson" |
| Another form | Your lesson says it this way. | The underlined parts differ. | Both lines, and what the two forms mean |
| The extra particle | The same | The same | Both lines, and what the particles do |
| Another order | The same | The underlined parts differ. Your line may be right too. Sona cannot tell. | Both lines |
| A particle at another word | The same | The underlined parts differ. | Both lines |
| A particle is missing, and the meaning is the same | This is right too. | The underlined parts differ. | Both lines |
| A particle is missing, and the meaning changes | Your lesson says it this way. | The underlined parts differ. Then in `--ink`: Without 에서 the meaning changes. | Both lines, and under "Your line" what it means now |
| A particle is missing, and the line is no natural Korean | The same | The underlined parts differ. Then in `--ink`: This line needs 로. | Both lines |
| A particle is missing, and Sona is not sure | The same | The underlined parts differ. Then in `--ink`: Without 에서 the meaning may change. Sona cannot tell. | Both lines |
| "Show the line" | This is the line. | | Only the line of the lesson |

- **The mark for a difference** is a line of 4 px in `--ink` under the squares, in both lines, as small as possible. It is not red, not wavy and not a cross.
- What a form means is in red pen: it translates. What a particle does is normal text: it explains. The learner's own one stands first.
- **The sentence about a missing particle** comes last. It is in `--ink`, because it is the news. The particle in it is Gowun Batang, bold. On a phone each text starts on its own row, up to four rows.
- **"Now it means"** stands directly under the paper of "Your line", only when the meaning changes. The label is 15 px, `--soft`. The meaning follows 10 px after it in red pen, and its second row starts under the label. It is 28 px, below 390 px wide 26 px. From 641 px it is 34 px, or 28 px when this meaning or the one at the top has more than 45 letters. So it is never larger than the meaning at the top. It is never cut, and it has at most 90 letters.
- In a low window nothing gets smaller or hidden. "Break it down" goes out of view first, then the line of the lesson. On 390 × 680 px both lines fit when each has two rows, and "Break it down" is below the edge. The learner's line and what it means now stay in view.
- The voice says the line of the lesson once, with the yellow word there. Yellow is never on the learner's line.
- **"Break it down"** stands under the lines, beside "from A rainy day". It opens under the button, with three columns from 641 px, and the sheet scrolls so that the line of the lesson stands at the top. "Next line" closes it. When Claude is ready only after that, nothing of the next line changes.
- **"Build this line again"** gives the same line with an empty paper, as often as wanted. It is there when the lines differ, after "This is right too." and after "Show the line". It stands at the bottom of the sheet, in the place of "Next piece" and "Show the line", but at the left, on the edge of the paper. It never scrolls away, also not with an open breakdown. It looks like "Next piece". The strip is 54 px high, 62 px from 641 px, and 45 px on a phone lower than 760 px. After "Same as in your lesson." and "This line was changed." there is no strip.
- After it, the voice stops, and nothing of the answer is on the page. The pieces have the same order, and the round stays at "line 4 of 5". Nothing says that it is a second time. It works from half a second after the line came, and "Next piece" from half a second after it, because on a phone both have the same place.
- It is not called "Try again", which asks Claude on this page, and not "Make it again", which costs money in an open breakdown. "Listen and build" does not have it: a wrong order can already be corrected there.

**The round waits for the learner** until "Finish", also on another device. Another page, "Stop for now" or a refresh does not end it. The same button on Today brings the learner back at once, to the same line. After "Check" the line, the answer and "Next line" are there again, and the voice says the line when the browser allows it. A line that is half built starts with an empty paper, and its pieces can have another order. On Today, "Continue" and "line 3 of 5" show that a round waits. There is no button to throw it away. Each language of the meanings has its own round.

**Claude prepares the lines** once, for up to 5 lines in one request. Only a new round asks Claude: after "Start", "Try again" and the button for more lines. With 5 ready lines it starts at once, and Claude prepares the next lines while the learner builds. Nothing on the page shows this, also not when it fails. The table is for a round that has fewer.

| State | Text | Button |
|---|---|---|
| Waiting | After 500 ms two grey lines: "Claude prepares your lines." "This takes about 20 seconds, once for each line." | "Check" at 45% |
| No answer, or the limit | The reason in `--red`. "These lines need Claude once. Listen and build still works." | "Try again" |
| No good line, and none is ready | "None of these lines fits." "Try again takes other lines." Not red | "Try again" |
| No line to use | "No lines to build yet." "Play a lesson and open its meanings first. Its lines come here." | "Back to Today" |

No price stands on the page. When some lines do not fit, the round is shorter, with the real number: "line 1 of 3".

**When something goes wrong in a round,** the text is in `--red`, 600, in the place of "Build this line in Korean."

| State | Text | What stands there |
|---|---|---|
| The line was changed or deleted | "This line was changed." | The meaning, the learner's line without frames and tints, and "Next line" |
| No server | "Sona cannot reach the server. Check that it is running." On a phone only the first sentence | Everything stays. The next tap that works takes the text away |

**The end:** as in "Listen and build", with "Stop here, or build some more." The button says "5 more lines", with the real number, when they are ready. When Claude must prepare some, it says "More lines". The number is the one of now, not of the start of the round.

**Small phones.** In a window lower than 760 px, "Build this line in Korean." is not shown, and the large button is 72 px high. Then 10 pieces fit on 390 × 680 px. When the forms need two rows, the particles stand directly after the last word, and 9 pieces fit. **Known limits:** 10 pieces with three very long forms, such as 이야기하고 싶어요, do not fit there: the last form ends 43 px below the edge, or 72 px with a meaning of three rows. They need 840 px of height, so from 760 to 839 px the sheet scrolls too. On 320 × 640 px the sheet scrolls by 17 px when the paper has four rows. The paper, both hints and "Check" always stay in view.

### Settings

Changes are saved at once. There is no Save button, and no main action.

| Group | Settings |
|---|---|
| Reading | Paper, Squares in lessons **(NEW)**, After each line **(NEW)**, Speech speed **(NEW)**, Voice |
| Study | First cards on Today **(NEW)** (1 to 50, 5 at first), My Korean level, Known words, Language of the meanings **(NEW)** |
| AI use | Limit for new AI and audio (text only), Saved word answers |
| Connections and login | AI for words and grammar, Voice service, This device |

**Language of the meanings**, "For words, cards and lines": "English" or "Bahasa Indonesia". Each language has its own name.

- It is for the meanings of cards, the answers for words and grammar, and the translations of lines. The menus, buttons and messages stay in English.
- It works at once. No question, and nothing is paid at that moment.
- On a phone the two choices stand under the text and have the full width. Below 360 px they are 15 px, because "Bahasa Indonesia" has only 5 px free on both sides there. Do not make it larger.
- Today and [From your cards](#add-a-lesson) show the other language for a word without the chosen one, without a sign.

**The row under it** is about the cards. It shows only when a card has no text in the chosen language. From 641 px it is always 96 px high, so nothing moves when its text changes. Only the longest message makes it a little higher.

| State | Title | Text under it | Button |
|---|---|---|---|
| Before the tap | 52 cards are still in English | About $0.16, once. You can do it later. | Write Indonesian |
| Claude writes | Claude writes the Indonesian | One square for each card, then "30 of 52 cards. You can leave this page." | Writing... |
| Ready | ✓ All 52 cards are in Indonesian | A new card gets its Indonesian when you add it. | none |
| Stopped without a reason, for example after a restart | 22 cards are still in English | In `--red`: "Sona stopped at 30 of 52 cards." Then "The 30 cards stay. The rest is about $0.07." | Write the rest |
| Stopped before the first card | 52 cards are still in English | The reason in `--red`. Then "Your cards show English until then." | Try again |
| Stopped in the middle | 22 cards are still in English | The reason in `--red`, also the text of the [limit](#the-limit-on-paid-requests). Then "The 30 cards stay." | Write the rest |
| Some answers were not good | 2 cards are still in English | In `--red`: "Claude could not give a good answer." Then "The other 50 cards stay. The rest is less than $0.01." | Write the rest |
| Back to English | 6 cards are still in Indonesian | About $0.02, once. You can do it later. | Write English |

- The button is outline, never filled. The tap starts at once, because the price stands beside it.
- No button for "later". The row waits there. No message on Today or in Review.
- The number and the price are for the cards that are left. Below one cent: "Less than $0.01, once." One card: "1 card is still in English". When a card has no text in any language: "52 cards have no Indonesian yet".
- Claude goes on when you leave the page, and when you choose the other language. The next offer comes after it.
- "Ready" stays until you leave Settings. Then the row is gone.

**A second row, about the kind of the word (NEW).** It shows only when Sona never asked for the kind of the word on a card, so mostly for older cards. It stands under the row for the language, looks the same, and has its own work.

| State | Title | Text under it | Button |
|---|---|---|---|
| Before the tap | 53 cards show no kind of word | Such as verb, and its basic form. About $0.08, once. | Write the kinds |
| Claude writes | Claude writes the kinds of words | The squares and the number, as above | Writing... |
| Ready | ✓ All 53 cards are done | When Claude was not sure, a card shows no kind. A new card gets it when you add it. | none |
| Stopped | 23 cards show no kind of word | As above. Before the first card: "Your cards stay as they are until then." | As above |

- It does not depend on the chosen language: one tap gives the meaning in the brackets in both.
- There is no "You can do it later." in this row, so at 1200 px it stays 96 px high.

**API keys.** Never show a key, and never have a field to type one. Each service has a status and a Test button. All states: Good texts are in `--soft`, problems in `--red`.

| State | AI for words and grammar | Voice service |
|---|---|---|
| Settings opens | The key is set. | The key is set. |
| Test is running | The text does not change. The button says "Testing...". | The same |
| The key works | The key for Claude works. | The voice service is ready. |
| The key is refused | Claude refused the key. | The voice service refused the key. |
| No credit | There is no credit left for Claude. | |
| The month is used up | The monthly limit for Claude is reached. | The voice service has no free amount left. New audio has to wait, saved audio still plays. |
| Too many requests | Claude gets too many requests. Try again in a minute. | Too many new clips in one minute. Try again in 61 seconds. |
| No answer | Claude does not answer. Try again later. | The voice service does not answer. Try again later. |
| Another problem | Claude could not give a good answer. Try again. | The voice service could not make this audio. Try again later. |
| No key | The key is not set. There is no Test button. | The same |

The texts come from the server. Show them as they are. The same texts show in the word note, in Add a lesson and under the audio.

**Service names:** use only the names in the first column: "AI for words and grammar" and "Voice service". Do not write "Claude API Key (Text)" or "Azure Speech Key (TTS)" as labels. "Claude" is only in the messages of the server. Never write Azure, OpenAI or OpenRouter.

**Speech speed.** Two choices, "Slow" and "Normal", with "In lessons and in review" under the name. Slow is chosen at first.

**Voice.** There is one voice, so there is no list. The row shows "Hyunsu, a Korean man" and "Listen". The name comes from the server. While Sona gets the audio, the button says "Loading..." and keeps its colour. While it plays: "Previewing Hyunsu."

For a refused or missing key, add in `--soft`: "Save a new key in the Keychain of your Mac. Then run npm run server:claude-key" For the voice it is `server:voice-key`. If the key is missing, it starts with "Save a key". When Sona runs on the Mac itself: "Run npm run web:setup and start Sona again." Settings opens with "The key is set." and does not test by itself, so do not write "Working" there.

**Log out** is in the row "This device". There is no sidebar any more, so it stands here. It ends the login of this device only, does not ask first, and opens the login page. The app saves the open lesson first.

**The limit** is fixed: 100 new requests in one hour and 300 in one day. It is text, not a setting.

**Removed:** "Max LLM calls per session" and "Daily goal". See [Other decisions](#other-decisions).

- "Clear" and "Add again" ask first. "Clear" says: "This deletes the answers, the breakdowns and the prepared lines in both languages, and the meanings of all lines. Sona asks the AI again when you need them. Your cards and lessons stay as they are." The buttons are "Clear" and "Keep them". Until then Sona keeps each answer. It has no number of days.
- Phone: one column, in the order Reading, Study, AI use, Connections and login.

### Login

**Main action:** "Log in".

- One sheet, 460 px wide, in the middle of the desk. On a phone it has the full width and starts 20 px from the top, so the keyboard does not cover "Log in". On a small phone (360 × 780) in a browser tab it still covers the button. The message can be read there, and the arrow key of the keyboard logs in too.
- From top to bottom: the logo mark (122 px high, phone 106 px), the password input, a place for one message, and the button.
- The message place is always 76 px high, so the button does not move.
- No user name, no sign-up and no "forgot password". The input works with a password manager.

| State | Message, in `--red` |
|---|---|
| Wrong password | That password is not right. |
| Must wait | Too many wrong passwords. Try again in 15 minutes. |
| No server | Sona cannot reach the server. Check that it is running. |

- The time is in minutes, and from 2 hours in hours: "Try again in 3 hours."
- Without JavaScript, the page shows "Turn on JavaScript to use Sona." in `--red`, in the place of the message.
- The title of the browser tab is "Log in - Sona". The logo has the text "Sona" for screen readers.
- The server sends the text and the real time. Do not count down on the page. A new try shows the new time.
- After a wrong password, select the text in the input, so the user can type again at once.
- While it checks, the button says "Logging in..." and keeps its colour. After 2 seconds, the message place says "This can take a few seconds." in `--soft`. During an attack with many wrong passwords, a login can take about 10 seconds.
- The login page also opens when a login ends while Sona is open. If there is new text in Edit lesson, Add a lesson or Edit card, the page stays and shows "Your login ended. Copy your new text, then reload the page." above the main button, with "Reload".

**Technical limits**

- The page may load only its own files, without a login. So it cannot use the app's fonts or CSS. Use the logo SVG files, and give the page one small IBM Plex Sans KR file with Latin letters only.
- The saved theme is behind the login. This page follows the light or dark setting of the computer.

---

## Loading, errors and questions

**One rule for errors:** say what happened and what to do, in `--red`, weight 500, next to the thing that failed. Then, in `--soft`, what still works. Keep everything the user typed. No pop-up, no icon, no red box.

### The server does not answer

The text is always: "Sona cannot reach the server. Check that it is running."

| Where | Place of the message | Line in `--soft` |
|---|---|---|
| Today, Library, Settings | In the place of the content, with "Try again" | Your lessons will show when the server runs again. (Library only) |
| Review | A 64 px strip at the bottom of the open card, above the ratings | Then choose your rating again. |
| Library, the lines of a word | In the place of the lines, with "Try again". The lessons by name stay | You can still search by lesson name. |
| Reading, audio | The strip above the audio bar | |
| Reading, word note | In the place of the meaning, with "Try again". No "Add to deck", because it cannot be saved now | |
| Add and Edit a lesson | Above the main button. All text stays. | |

- There is no bar at the top of the page for this.
- Never show an empty library, "No words to review now", or 0 cards when the data did not load.
- A page or a lesson that does not exist: a title, one line why, and one main button to go on. "This page does not exist" has the menu
  and "Open Today". "This lesson is not in your Library" has the header of a lesson and "Open the Library".
- Back or Forward in the browser with text that is not saved: "Leave without saving?", with "Keep editing" and "Leave".
- **A round that is over, or that you stopped, is no place to come back to.** From all three kinds of practice, "Stop for now", "Done for today" and "Back to Today" open Today, and Back does not open the round after it. From the end page, the next page takes the place of the round, so Back opens Today, also when the round was opened by its address. A lesson that opens from a line of an open round is different: Back goes to that line.
- **A text that says "reload the page" always has the button "Reload" below it**, and no "Try again". The app on a phone has no reload button of its own. The rule stands in the shared error message, so a new text gets the button too.
- "Reload" never loses new text without a question. The browser asks: "Reload site? Changes you made may not be saved." An iPhone does not ask.
- "Sona is not ready yet. Reload the page." and "That item was not found. Reload the page." use the same places.

### A refused save or delete

| Case | Text from the app | Place |
|---|---|---|
| Lesson changed in another tab | This lesson was changed in another tab. Copy your new text, then reload the page. | Edit, above the buttons, with "Reload" |
| Lesson deleted in another tab | This lesson was deleted. Copy your new text, then reload the page. | Edit, above the buttons, with "Reload" |
| Lesson has review cards | This lesson has review cards, so it cannot be deleted. | The delete sheet stays open and changes, with only "Close" |
| Lesson already deleted | This lesson was already deleted. | The same. After "Close", the row is gone. |
| Card rated in another tab | This card was already reviewed. | Review, the strip on the next card |
| Card deleted in another tab | This card is not there any more. | The same |

Keep the user's text on the screen after a refused save. The page never reloads by itself.

### The limit on paid requests

The text comes from the server: "You reached the limit for new AI and audio requests. Try again in 23 minutes." From 2 hours, the time is in hours.

| Where | Place of the message | Line in `--soft` |
|---|---|---|
| Word note | In the place of the meaning, with "Try again" and "Add to deck" below | Words you looked up before still open. |
| Audio in Reading | A 60 px strip above the audio bar, with an X to close it | Saved audio still plays. |
| Listen in the word note | Under the word | |
| Audio in Review | Under the sentence | You can still review. |
| Add a lesson | Above the main button | Your topic stays here. You can still paste text or use a subtitle file. |
| Listen in Settings | In the Voice row, in the place of the small text | |

- "Explain grammar" shows the message in the place of the explanation. The meaning stays.
- With "Go on", audio stops at the first sentence that has no saved audio and cannot get it. The strip opens there.
- Without a playing word, nothing is yellow in the text. That is also so when a lesson opens and when you click a word while nothing plays.

### A refused web address

The message stands under the address, in `--red`. Every text ends with "You can paste the text instead."

| Reason | Text from the app |
|---|---|
| Internal or private address, also after a redirect | Sona can only import pages from the public Internet. |
| Longer than 15 seconds | The page took too long to answer. |
| Larger than 5 MB | The page is too large to import. |
| Too many redirects | The page sends the reader to too many other addresses. |

### No audio

- Reading: the 60 px strip above the audio bar shows the reason from the server, then "Saved audio still plays." in `--soft`, and a "Try again" button. If the reason already says that, leave the second text out. Nothing is yellow in the text.
- Review: the message stands under the sentence.
- The audio bar is always there, also without a voice key. For a sentence without audio, Play is then at 45%. Previous, next, the squares and saved audio still work.
- The app shows a small title "Audio unavailable" above the reason. Leave the title out. The reason says it already.

### Other cases

- **Loading a list or a lesson:** empty squares or empty rows in the right size, so nothing jumps. No spinner on the full page. Show this only after 200 ms.
- **Loading a meaning:** the word shows at once. The meaning place shows "Looking it up" in `--soft`.
- **Making a lesson:** the button shows "Making 10 sentences..." and keeps its colour. The page stays open.
- **Any question** is a sheet of 520 px in the middle with square corners, over a dark layer (`#0B121C`, 60%). The button names the action: "Delete lesson", not "OK". Esc closes it.

---

## Screen widths

| Width | Layout |
|---|---|
| 1440 px and more | The full layout. The content is at most 1344 px wide and stays in the middle. Reading uses the full width. |
| 1200 to 1439 px | The same layout. In Reading, the word note shrinks from 510 px to 360 px, and the text keeps 20 columns. On Today, the sheets have less room at their edges, and the calendar text is shorter: it does not show the last study day. |
| 641 to 1199 px | One column on every screen, 32 px page edge. A Library row has two lines. On a review card, the explanation goes under the sentence. In Reading, the word note is a sheet at the bottom, and the text uses as many 41 px columns as fit, up to 20. The top menu stays. Below 740 px it has no date, and the header of Review shows only the cross for "Stop for now". |
| 640 px and less | Phone layout with the bottom menu. Reading has 10 columns and no sentence numbers. |

Check 375, 768, 1280 and 1440 px in the real app, in both themes. There must be no sideways scrolling.

**Room for the scroll bar.** With a mouse, a Mac shows a scroll bar that takes 15 px. Squares that follow the width would get smaller, then the text fits, the bar goes away, and the page shakes without an end. So an area that scrolls and has such squares always keeps this room free. On a phone the bar takes no room, and nothing changes.

On a phone, the word note may cover the lower part of the text. Scroll the current sentence above it. The note is at most 45% of the screen height, or 60% with an [open breakdown](#reading), and scrolls inside.

---

## Movement

Keep it small and short.

- The red circle draws itself around the word in 250 ms.
- The meaning on a review card fades in, in 150 ms. No card flip.
- The word note on a phone slides up in 200 ms.
- The yellow highlight jumps from word to word with no fade, so it stays in time with the voice.
- With `prefers-reduced-motion`, turn all of this off.

---

## Accessibility

- **A screen reader must read a word as one word.** Each word is one button with the full word as its name. The squares inside are hidden from the screen reader.
- Korean text has `lang="ko"`, also a Korean part inside English text, such as "빵" in "빵 comes back in 3 days.". A meaning in Indonesian has `lang="id"`, with `lang="ko"` on the Korean parts in it. The page itself has `lang="en"`. An `aria-label` can have only one language, so a name in two languages is hidden text with two parts.
- **The browser must not translate the page.** Chrome puts an English word in every square. `translate="no"` on `<html>` stops "Translate" in its menu, and `<meta name="google" content="notranslate">` directly in `<head>` stops its question. The login page has both too.
- **The breakdown is a table** with hidden titles: "Meaning", "Korean", "Why". The squares of one word are read as one word, and a particle or an ending is read after it, with "particle" or "ending". The table is never read by itself: after a wait, only "The breakdown is there." is said.
- Copying a sentence from the squares must give normal text with normal spaces. A space between two paragraphs is copied as an empty line.
- Colour is never the only sign. The current sentence also has a sound icon, a finished lesson says "finished", and each rating has a mark and a name.
- Keyboard focus: a 2 px `--ink` line, 3 px outside the element. In the audio bar the line is white.
- Touch areas are at least 44 × 44 px, also when the icon is smaller. The text squares on a phone are about 37 px high: add the space between rows to the touch area. The squares for the number of sentences are 30 px high from 641 px. Below 1200 px, they also take the space above and below them.
- Page zoom to 200% must work. A 1440 px window then has the 768 px layout.

**Keyboard**

| Where | Keys |
|---|---|
| Everywhere | Tab goes through the controls in reading order. The first stop is "Go to the content", which shows only when it has focus. |
| Main menu, and all links | Enter opens a link. Space and the arrow keys do nothing there, so Command + Left is Back in the browser. |
| Today | Space opens the first card. After a lesson, the focus is on "Continue" of that lesson. |
| Review | Space shows the meaning. 1 to 4 rate the card. |
| Listen and build | 1 to 9 and 0 place a word. Backspace takes the last placed word back. H is the voice button, also with a Korean keyboard (ㅗ). Enter is always the large button, also from a word and from the voice button. Space presses the button with the focus. |
| Build from meaning | 1 to 9 and 0 place a piece: first the words, then the particles. A, S and D choose the form, also with a Korean keyboard (ㅁ, ㄴ, ㅇ). Left and right move the red line. Backspace takes back the piece before it. Enter is the large button. H is the voice, B the breakdown, and R "Build this line again" (ㄱ), all only after "Check". Command and R still loads the page again. |
| Library | Enter in the search field shows the lines at once. Esc there clears it. Each lesson and each line is one Tab stop. |
| Lesson text | The whole text is one Tab stop, or a lesson would have more than 100 stops. Left and right go to the next word, up and down to the next sentence. Enter opens the word note. |
| Word note | Focus stays on the word, so you can go on. Tab goes to the buttons. Esc closes the note. |
| Meaning of a line | E opens and closes it, also when a button or a word has the focus, and also with a Korean keyboard (ㄷ). Focus stays where it was. When it was in the note, it goes to the button. For a screen reader, the button is on or off: "Meaning of this line". |
| Breakdown of a line | B opens it, and the meaning too when that is closed. B on an open breakdown closes only the breakdown. On "Try again" it tries again. While Claude writes, or with nothing to break down, it does nothing. E, Esc and the X close all of it. It also works with a Korean keyboard (ㅠ). Focus stays on the button. |
| Audio squares, number of sentences | They work as a slider with the arrow keys. A screen reader hears "sentence 7 of 30". |
| Questions | Focus starts on the safe button, for example "Keep it". Tab stays inside. Esc closes, and focus goes back to the button before. For Delete in the Library, that is the three dots. After a delete, it is the next row. |
| Edit lesson | The switch, "Cut into sentences" and "Undo" leave the cursor in the text, so the keyboard of a phone stays open. A screen reader hears what changed. |
| Spaces in Edit lesson | After "Add a space here" the focus stays, and a screen reader hears "Space added after line 4." After the X it goes to "Add a space here" at the same place: "Space removed." |
| Move to Songs | Focus stays on the three dots. When the row is gone, it goes to "Undo", and after "Undo" back to the three dots. A screen reader hears the sentence of the move, not "Moved". |

- The space and number keys do nothing while the user types, while a question or "Edit card" is open, or when the focus is on a button. There, space presses that button.
- After a rating, and after "Undo", focus goes to "Show the meaning". After "Show the meaning", it goes to the meaning, not to a rating. So a second press of space cannot rate the card by accident.
- In Listen and build, the focus goes with the step: to the voice while the line is heard first, to the next word after a word is placed, to "Check" after the last one, and to the large button when the line is there. A screen reader gets "모래, place 2 of 6" for a placed word, and "place 3 of 6, free". The text above the paper is read when it changes, but not "Listen. The words come after the voice.": the voice speaks then.
- In Build from meaning, a screen reader gets "particle 에서" for a particle, and "에서, place 3" after a piece is placed. The three forms are one group of choices. The number of places is never said.
- Messages such as "빵 comes back in 3 days." and all errors are read by the screen reader without moving the focus (`aria-live`).

---

## Words in the app

- Short, plain English. Use the same name for one thing everywhere: lesson, card, word, deck.
- A button says what it does: "Add a lesson", "Show the meaning".
- Use "lesson", not "content", "item" or "block". Do not show technical words such as TTS, LLM, cache or seed.
- No exclamation marks and no praise that was not earned. "Five words done." is enough.
- "Local" and "locally" are never used: the data is on the server.
- For known words: "Choose the words you already know. Sona then does not make cards for them. You can change this later."

---

## New features

Sona could not do these before the redesign.

| Feature | Where | Decision |
|---|---|---|
| Start with 5 cards, and a setting for the number | Home, Review, Settings | Yes |
| First card on Home, with its sentence | Home | Yes |
| After each line: Go on, Stop, Repeat | Reading, Settings | Yes. Go on at first. It may make missing audio by itself, one sentence ahead |
| Your place in each lesson | Library | Yes. "Finished" after the last sentence, then again from sentence 1 |
| Number keys and space | Home, Review | Yes |
| Switch for the squares | Reading, Settings | Yes |
| One speed, Slow or Normal | Reading, Settings, Review | Yes. Slow at first |
| Meaning of a line | Reading | Yes, on 26 December 2026. Made at the first tap in a lesson, for the whole lesson |
| Meanings in Indonesian | Settings, Reading, Review, Listen and build | Yes, on 27 December 2026. One switch for all meanings. The app itself stays in English |
| Break it down | Reading | Yes, on 27 December 2026. One line after a tap, saved in both languages. "Make it again" for one line |
| Listen to one word | Word note | Yes. The word alone, always slow |
| Sort lessons by "Last read" | Library | Yes, with the final yes |
| Word list at the end of Review | Review | Later |
| Undo a rating | Review | Yes, on 1 January 2027. Only the last card |
| Listen and build | Home, its own page | Yes, on 27 December 2026. Since Phase 22 the round waits until its end |
| Build from meaning | Home, its own page | Yes, on 29 December 2026. Claude prepares each line once. How it went is not saved |
| Lesson from your cards | Review, Add a lesson, Library, Reading | Yes, on 26 December 2026. The mark is the pen line |
| Songs | Library, Add a lesson | Yes, on 27 December 2026. Each line stays one line |
| Word search | Library, Reading | Yes, on 2 January 2027. Each line with a word, in all its forms. The word stays in the browser |

## Changes that are not in the list above

These are small, but they change what the app did.

| Today | In this design |
|---|---|
| The Library sorts by date or name | It can also sort by "Last read", and starts with it |
| The audio bar has a slider | One square for each sentence. No jump to a second inside a sentence |
| A click on a lesson opens a side panel with four sentences and the source | It opens the lesson. The source is in Edit lesson |
| Home shows a streak and a chart of seven days | A calendar of this month and the number of study days |
| Review asks about known words | Today asks, and only when there are no lessons |
| The menu has Review, with the number of due cards | Since 31 December 2026 all practice starts on Today, and the menu has three items |
| Home shows the words saved last | Gone since 31 December 2026 |

## Other decisions

Decided by the owner:

- **Study days:** a day counts as a study day after the first card is rated. A full review is not needed.
- **"Max LLM calls per session" goes away.** The setting does nothing today, and the fixed limit does the job.
- **"Daily goal" goes away.** No page of this design uses it. 5 cards and "5 more words" do its job.
- **An older day with only a saved rating counts as a study day too.**
- **The web address of an article is on the Edit page**, and it can be opened.
- **A finished lesson keeps "finished"** in the Library until sentence 2 is played or another sentence is chosen.
- **Today offers the last lesson that is not finished.** If all are finished, it says "Read again".
- **If the saved sentence was deleted**, the lesson opens at the next sentence that is left, or at the last one.

---

## Do not

- Use red for a normal button, or yellow for anything except the voice and the current place.
- Add gradients, glass effects, paper texture, or pictures of pens and notebooks.
- Round the corners of the sheets.
- Use Nanum Pen Script for Korean study text, buttons or labels.
- Put squares around English text, titles or menus.
- Show a streak, a lost day, or a big number of waiting cards.
