# Feature Specification: An Address for Each Page

**Created**: 2026-12-26 | **Status**: Live since 2026-12-26, 11:01

## Why

The address was always `/`. So a refresh opened Today, Back in the browser left Sona, and a page could not be a bookmark.

## Addresses

| Page | Address | Browser tab |
|---|---|---|
| Today | `/` | Today |
| Library | `/library`, with a filter `?show=articles`, `subtitles` or `generated` | Library, "Articles - Library" |
| Add a lesson | `/library/add`, then `/practice`, `/text`, `/web-page` or `/subtitles` | Add a lesson, or the name of the way |
| A lesson | `/lessons/<number>` | Its title |
| Edit lesson | `/lessons/<number>/edit` | "Edit" and its title |
| Review, Settings | `/review`, `/settings` | Review, Settings |

The number is the end of the lesson id: the moment that it was added, in milliseconds. An id with another shape is used whole.

## Requirements

- **FR-001**: A refresh, a bookmark, Back and Forward MUST open the page of the address.
- **FR-002**: A page is a new step in the history. A filter, and a way to add on a wide screen, change the step of now. On a phone, a
  way is a page. A new lesson takes the place of its form, and "Stop editing" and "Save changes" go one step back.
- **FR-003**: Back or Forward with text that is not saved MUST ask first. Before a refresh or a closed tab, the browser asks with its
  own words. Text that the server is saving now needs no question.
- **FR-004**: After a login, the wanted page opens. It MUST be a page of Sona, never another website.
- **FR-005**: An unknown page or lesson MUST say so, with a way to go on. When the lessons cannot be loaded, that is another message.
- **FR-006**: An unknown call or file MUST stay an error, and MUST NOT give the page.
- **FR-007**: A lesson opens at the saved sentence and does not play. A refresh in a review starts a new round with the cards that are
  left. Each rating is saved already.
- **FR-008**: The desktop app MUST keep working.

No address: the search, the order of the list, the open word, the open card and the groups in Settings.

## How

- `apps/renderer/lib/address.ts` holds the addresses and the history. There is no new library. Next.js knows only `/`, so it does not
  see Back and Forward.
- `apps/server/src/pages.ts` knows the same addresses and gives the same file for each. An unknown page gets that file with the
  status 404. A test compares the two lists.
- The login page gets the wanted page as `/login?to=...`. Only the server checks it, against the list of pages.
- The files of the app now have addresses from the root. The desktop app opens the page as a file, so its scripts build with
  `SONA_DESKTOP=1`, and there the address does not change.
- Next.js set the title "Sona" after the name of the page. The title now stands in the layout.

**Data**: no change, no migration, no paid request.

**Way back**: the version before knows only `/`. Another address gives an error there. The address `/` works.

## Checked on the Mac (2026-12-26)

- 732 tests, the type check and the build are good. New tests: `page-addresses` and `server-pages`. The container test: 94 good, 0
  wrong. `npm audit --omit=dev`: 0 problems.
- By hand in Edge, with made-up lessons: login with a wanted page, refresh, Back and Forward, the question with unsaved text, both
  messages for a missing page (390, 768 and 1552 px, both papers), and the title of every page after it is loaded.
- The desktop build in Electron, as a file and without its data: the menu opens each page.

## Checked live (2026-12-26)

- The deploy tried the new and the old version on a copy of the data, and both work. All row counts are the same as before.
- Without a login: a page goes to the login with its address, another website does not, and an unknown call is an error.
- With a login: the Library with a filter, Add a lesson, Settings and a missing lesson open from their address. From the Library to a
  lesson, then Back and Forward.

## Not tested

- A real phone, Safari, and the packaged desktop app with its data.
- The question of the browser itself was tested only as an event, not on the screen.
- The development server of Next.js knows only `/`, so there a refresh on another page gives an error.
