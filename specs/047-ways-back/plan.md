# Implementation Plan: Ways Back

**Branch**: none (`main`) | **Date**: 2027-01-02 | **Spec**: [spec.md](./spec.md)

## Summary

Each step in the history gets two new notes: the place that the learner came from, and how the Library looked. One function leaves a page, and one small part is used for all links. Only the page changes, not the server. The names here are the plan. They can change a little when the code is written.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Tailwind 4
**New dependencies**: none
**Storage**: none on the server, no migration. `history.state` of the tab
**Testing**: Vitest with jsdom and the real server on invented data; a hidden browser at 5 sizes
**Constraints**: the repo is public, so all test data is invented; the code, each commit and each deploy need the owner's own yes

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. Nothing goes out. The search stays in the browser.
- **II. Learner-owned content**: not touched.
- **III. Bounded review load**: not touched.
- **IV. Reading and listening**: pass. A line of an exercise and its lesson are now one click apart, both ways.
- **V. Simplicity**: pass. No package. Four ways to leave a page become one.
- **Desktop first**: pass. Built and tested at 1440 px first.

## Research and decisions

### D1. The place in the history

An entry gets `sonaWay: { at, address, step }`.

- `address` and `step` are the last place (FR-002). `at` is the step of the entry itself.
- A new step from Today, the Library, Listen or Build writes that page. From any other page it copies the note. `replace` keeps the note.
- `at` is a check: the version before copies all notes to new entries (`...history.state`), so after `--back` they can be wrong. A note with another `at` is not used (FR-018).
- Without a good note, `sonaBefore` is used when it is a place, and else there is none.
- **Not chosen: only `sonaBefore`.** It does not know Today behind the list of ways or behind a lesson (rows 4 and 6 of "What the plan did not say").
- **Not chosen: a list of all addresses.** Nothing needs more than the last place.

### D2. One way to leave

| Function in `lib/address.ts` | |
|---|---|
| `wayBack()` | `{ address, name }` for the word and the link |
| `leavePage()` | `history.go(way.step - step)`, or the Library with `replace` |
| `leaveFor(next)` | As now. It also steps over the list of ways when the page is a form (FR-007) |
| `leaveRound(next)` | When `next` is Today or Today is the page before: `leaveFor`. Else Today takes the place of the round, and `next` is a new step (FR-006) |

- `stepBack` gets a number of steps. Two quick taps are still one (`isGoingBack`).
- Text that is not saved: the page asked already, so the step says `losesText`, as now.
- Edit card is a step with the same address. It is not a place and keeps the note of the round.

### D3. One part for links

`components/ui/page-link.tsx`: an `<a href>` with `onOpen`. A plain click calls `preventDefault` and `onOpen`. With Cmd, Ctrl or Shift it does nothing, so the browser acts. A middle click sends no `click` at all. The links in the two exercises use it too.

- `Button` gives its classes to a link, with `hover:` where it has `enabled:hover:` now, because a link is never `enabled`.
- A stopped second tap has `preventDefault` before it gets here, and the browser then opens nothing.
- **Not chosen: the link of Next.js.** Sona has one page for Next.js, and it would load it again.

### D4. The memory of the Library

An entry of the Library gets `sonaList: { at, search, sort, top }`, with `at` as in D1.

- Written 200 ms after the last change, and at once before a new step and on `pagehide`. Safari stops a page that writes more than 100 times in 30 seconds.
- While the rows are not there, `top` is not written: an empty list jumps to 0 by itself.
- Read when the Library opens, and when Back comes to it from a lesson. The place is set once, after the rows are on the page, and not when the learner has scrolled already.
- Order after a lesson: first the place, then the focus. The browser then moves the list only when the row is not visible.
- `app-shell.tsx` sets the place to 0 on each new page. It does this before the page sets its own.
- **Not chosen: the address**, because of the log of a server. **Not chosen: `sessionStorage`**: it needs its own clean-up, and two Libraries in the history would share one note.
- A click on "Library" in the menu starts fresh (FR-015). The list is the same component then, so a new address alone does not clear it, and with the same address `go` does nothing. The menu asks for a fresh list in both cases.

### D5. The menu

Three links. `handleKeyDown` and `getNextNavigationDestination` go away. A click on Today, when Today is open, still loads the numbers again and goes to the top.

### D6. The focus on Today

The shell knows that the page before was a lesson, as it knows the open card now. The sheet of the lesson takes the focus when it is there and nothing else has it.

### D7. Old versions

| Page | History | |
|---|---|---|
| New | From before | `sonaBefore` gives the word, else "Library" |
| Before, after `--back` | New | It reads only its own notes, and they did not change |
| New again | Continued by the version before | `at` does not fit, so the note is not used |

## The files

| File | |
|---|---|
| `apps/renderer/lib/address.ts` | D1, D2, D4 |
| `apps/renderer/components/ui/page-link.tsx`, `back-link.tsx` | New |
| `apps/renderer/components/ui/button.tsx`, `missing-page.tsx` | D3 |
| `components/shell/app-shell.tsx`, `main-menu.tsx`, `unknown-page.tsx`, `lib/navigation.ts` | D2, D5, D6 |
| `components/library/content-library-screen.tsx`, `add-lesson-page.tsx`, `card-lesson-form.tsx`, `lesson-frame.tsx`, `lesson-editor.tsx`, `lesson-list.tsx`, `lesson-row.tsx` | D2, D3, D4 |
| `lib/use-content-library.ts` | D4 |
| `components/reading/reading-header.tsx`, `reading-view.tsx` | The word, 44 px |
| `components/review/home-dashboard-screen.tsx`, `today-sheets.tsx` | D6 |
| `components/exercise/line-answer.tsx`, `listen/line-round.tsx` | D3 |
| `DESIGN.md` | Reading, Add a lesson, Library, the menu, "Back and Forward", the keyboard table, touch areas |

## How the risks are tested

| Risk | Test |
|---|---|
| A wrong word or a wrong page | Each row of the table: the word, the arrow, Back, Back once more. Also with a refresh, Edit, Forward and two quick taps in between |
| Both pages of Add a lesson on a phone | From the Library, from Today, from "Paste a song", from the end of a round, by the address, and with the phone on its side |
| New text is lost | The arrow and Back with new text, "Keep writing" and "Leave", and a Cmd+click that asks nothing |
| A link loads Sona again | A plain click and Enter are stopped. Cmd, Ctrl, Shift and the middle button are not |
| The place is set too early or too late | A slow server, a shorter list, an empty search, a list that cannot load, and a learner who scrolls first |
| The menu does not start fresh | "Library" from another page, and while it is open: with a search only, with a filter only, with both. The number of steps, and Back |
| The search goes out | All requests and addresses of a run are searched for it |
| The version before | Its real page on the same history, then the new one again |
| The look changed | The header, the rows and the menu of both versions, measured next to each other |

About 25 test files look for "button" where a link stands now. Only this word changes in them.
