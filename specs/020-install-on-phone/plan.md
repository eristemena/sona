# Implementation Plan: Install on Phone

**Branch**: none (`main`) | **Date**: 2026-12-26 | **Spec**: [spec.md](./spec.md)

## Summary

Four parts, in one deploy. The names of files and values here are the plan. They can change a little when the code is written.

1. **Icon**: one manifest and one more icon, both open without a login.
2. **Edges**: the page uses the full screen of the iPhone. The bars at the bottom grow by the strip that iOS needs.
3. **Coming back**: fresh numbers after 5 minutes or on a new day. The page loads again when the server has another version.
4. **Screen**: it stays on while the voice of a lesson plays.

No new package, no new table, no new kind of request, no change of the desktop app.

## Technical Context

**Language/Version**: TypeScript 5, Node 26, React 19 with Next.js static export, Fastify, Tailwind 4
**New dependencies**: none
**Storage**: no change in SQLite. The page keeps one mark of a version in `sessionStorage`
**Testing**: Vitest with jsdom and a pretend server; the container test; the simulator with iOS 26.5 and iOS 18.2; the owner's own phone
**Target**: an iPhone with iOS 18.4 or newer. All other browsers stay as they are
**Constraints**: the repo is public; no paid call in a test; every change on the server needs the owner's own yes
**Scale/Scope**: one owner, one phone

## Constitution Check (v2.0.0)

- **I. Learner-owned server**: pass. The two new open files hold a name, colours and a picture. The mark of the version goes only to a page with
  a login. Nothing goes to another service.
- **II. Learner-owned content**: pass. No lesson and no card changes. Text that is not saved stops the page from loading again.
- **III. Bounded review load**: pass. No new cards and no other dates. An open round never changes.
- **IV. Reading and listening**: pass. The voice works as now, also when the phone refuses to keep the screen on.
- **V. Simplicity**: pass. No package, no service worker, no background process. Three small new files in the page, one on the server.
- **Tests and a manual path**: tests come before the code, for each part. Import, read and review are done by hand in the simulator.

Check again when the code is written.

## Research and decisions

### D1. The manifest is a file next to the login page

`apps/server/login/manifest.webmanifest`, served as `/manifest.webmanifest` from the same list as the icons.

```json
{
  "id": "/",
  "name": "Sona",
  "short_name": "Sona",
  "start_url": "/",
  "scope": "/",
  "display": "standalone",
  "background_color": "#e9edf0",
  "theme_color": "#e9edf0",
  "icons": [
    { "src": "/icon-192.png", "sizes": "192x192", "type": "image/png" },
    { "src": "/icon-512.png", "sizes": "512x512", "type": "image/png" },
    { "src": "/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- The app page gets the link in `<head>`, only in the web build. The login page gets the same link.
- The security rules of the server already allow it, because it comes from the same address.
- iOS uses `apple-touch-icon.png` when there is one. It is there already.
- The server says `no-cache` for it. The link has `?v=2`, because the first one could stay in a phone for a day.
- `icon-maskable-512.png` is `icon-512.png` at 264 px in the middle of a red square of 512 px. At 384 px, Android cut the letter.
- **Not chosen**: the manifest of Next.js. Then the file is in the part that needs a login.
- **Not chosen**: start pictures. They need a picture for each phone size.

### D1a. The height of the page is `--window-height`

- `100dvh` in a browser and on an iPhone. `100%` in an own window that is not Apple's, because Chrome on Android can keep an old `dvh`.
- `@supports not (-webkit-touch-callout: none)` keeps the iPhone out. What was seen there stays true.
- Only the shell uses it. Reading, Edit lesson and the frame of a lesson fill the shell with `h-full`.
- The end page of Review and Today still use `dvh` for their smallest height. An old value there only makes the page a little longer.

### D2. The page uses the full screen, only on the app page

- `viewport-fit=cover` in `layout.tsx`. The simulator showed that iOS says "0 px" for the bottom without it.
- The login page does not need it. It has nothing at the bottom.
- `globals.css` gets one value, `--edge-bottom`. It is 0. Only inside `@media (display-mode: standalone)` it is
  `env(safe-area-inset-bottom)`. So a browser tab does not change.
- Left and right: `env(safe-area-inset-left)` and `env(safe-area-inset-right)` as padding, also in Safari. Without it, `cover` would push the page
  under the camera when the phone is on its side.
- The values can come a moment after the start. CSS follows by itself, so no code reads them.
- **If fault 301108 shows on the real phone** (a gap at the bottom): stop and look at it with the owner. No code for it in advance.

### D3. The bars grow, in their own colour

| Part | Now | In the own window |
|---|---|---|
| Bottom menu | 78 px | 98 px: a row of 64 px for the icons, then the edge. Without an edge 78 px |
| Audio bar | 78 px on a phone, 88 px on its side | 98 px, the same way. On its side still 88 px, the edge is part of it |
| "Save changes" in Edit lesson | Sticky at the bottom | The edge takes the place of the 16 px under it |
| Buttons of a card | 104 px high, 12 px from the end | The edge takes the place of the 12 px under them |
| End of Review | `100dvh - 139px` | The edge is also taken away |
| Add a lesson, Today, dialogs | Scroll, or stand free | Room of the edge at the end |

The numbers are from the drawings of the designer. The owner chose 98 px for the bars, not 112 px. `--bar-row` in `globals.css` has the height of the row.

### D4. The strip at the top follows the page

iOS paints the strip with the background of `html`, and chooses light or dark text for the clock.

- `html` already has the colour of the desk in the chosen theme, so Settings works at once.
- Reading and Edit lesson, and on a phone Library and Settings, have paper at the top. The app marks them with `data-top`, and CSS gives `html` the
  paper colour. Only in the own window.
- **An iPhone before iOS 26** does not look at the background. It wants a `theme-color`. So `use-top-colour.ts` copies the background of `html` to it, on
  each page, after a choice in Settings and when the phone changes. Only in the own window. The login page has two fixed lines, light and dark.
- **Not chosen**: `apple-mobile-web-app-status-bar-style`. It cannot follow the choice in Settings.

### D5. How the page knows the version

- **The build** makes a random mark in `layout.tsx`: `<meta name="sona-version" content="…">`. Not in the desktop build.
- **The server** reads this mark from `index.html` one time, at its start, and sends it as `x-sona-version` with each answer of `/api` that has a login.
- **The page** compares both in `call()` in `web-api.ts`. All answers pass there.
- **No mark on one side** (tests, desktop, an older server): the page does nothing.
- **Not chosen**: the name of the release. A test build has none, and it tells more than needed.
- **Not chosen**: a new request for the version. The answers are there already.
- **Risk**: a build could make the mark two times, with two values. Then the page would see another version for ever. A test on the real
  build checks that `index.html` has exactly one mark, and FR-018 stops a circle.

### D6. Coming back

New file `use-return.ts`. It holds this part and the page part of D7. It listens to `visibilitychange` and `pageshow`, and makes one event out of both.

- It keeps the time when the page was hidden. It uses the clock, because timers stop on a sleeping phone.
- **On each return**: one small request that is there already, `settings/getThemePreference`. Its answer says the version and if the login still works.
  Today `pageshow` does this. That code moves here.
- **After 5 minutes, or on another day**: Today, Library, the end of Review, the number in the menu and the date load again. The old page stays visible.
- **A day** is the local day of the phone. The numbers come from the server, as now.
- **The first request fails**, or has no answer after 5 seconds: one more try after 3 seconds.
- **Not chosen**: a timer while Sona is open. The phase is about coming back.

### D7. Loading again

New file `version.ts`.

- **On Today, when Sona comes back**: at once.
- **On another page**: after the next change of page. The new page is loaded from its own address.
- **Before**: wait for the saved place in the lesson (at most 3 seconds, `placesSaved()` is there). Then check again that no text is unsaved and no
  round is open.
- **Once**: the mark of the server goes into `sessionStorage` first. When the mark is there already, or `sessionStorage` does not work, the page does not load
  again.
- **Not chosen**: a line "There is a new version" with a button. It is one more thing to read, and the owner decided nothing about it.

### D8. The screen

New file `use-screen-on.ts`, used by the player of a lesson. It uses `navigator.wakeLock`.

| Player | Screen |
|---|---|
| Playing, loading the next line, waiting before a repeat | Stays on |
| Paused, waiting for the learner, stopped, failed, finished, page closed | Normal |

- iOS takes the lock away when Sona is hidden. Coming back asks again, only when the voice plays.
- If the answer of the phone comes after a stop, the lock is given back at once.
- Repeat: 10 minutes without a touch or a key gives it back.
- A refusal is quiet. Nothing in the player waits for this.
- The voice of a single card or word is short. It does not need this.
- **Not chosen**: a hidden video that plays without end. It is a trick, and it can stop the voice.

### D9. The open fault with sound (295518)

After closing and opening Sona, the second Play can be silent on a real phone. The simulator cannot prove it. It is **not** fixed in advance. If step
3 or 4 of the owner's test shows it: set the source of the audio again before Play, as a small fix of its own.

### D10. The steps of spec-kit that are left out

The steps that make a branch or a commit are not used: the repo has one branch, and the owner says when to commit. The research stands in this file, because
this phase has three files.

## Project Structure

### Documentation

```text
specs/020-install-on-phone/
  spec.md     what and why
  plan.md     this file
  tasks.md    the steps
```

### Source code

```text
apps/server/
  login/manifest.webmanifest       NEW
  login/icon-512.png               NEW, from the finished logo files
  login/icon-maskable-512.png      NEW, the same letter, smaller, for Android
  login/index.html                 the link to the manifest
  src/login.ts                     three more open files
  src/version.ts                   NEW  reads the mark, adds the header
  src/app.ts                       uses version.ts
apps/renderer/
  app/layout.tsx                   manifest, viewport, the mark of the build
  app/globals.css                  --edge-bottom, --window-height, sides, colour of the strip
  lib/use-return.ts                NEW  coming back
  lib/version.ts                   NEW  compare, load again once
  lib/use-screen-on.ts             NEW  the screen
  lib/use-top-colour.ts            NEW  the top strip before iOS 26
  lib/web-api.ts                   reads the header; the old pageshow code moves
  lib/use-home-dashboard.ts        fresh numbers, one more try
  lib/use-content-library.ts       same
  lib/use-lesson-player.ts         uses use-screen-on.ts
  components/shell/app-shell.tsx   colour of the strip, load again after a page change, number of cards
  components/shell/main-menu.tsx   height, the date
  components/reading/              audio bar, notes above it, "Save changes"
  components/review/               buttons, end page
  components/library/              Add a lesson, Library
tests/integration/
  server-login.test.ts             the list of open addresses, the files
  server-version.test.ts           NEW
  phone-edges.test.tsx             NEW
  come-back.test.tsx               NEW
  new-version.test.tsx             NEW
  screen-on.test.tsx               NEW
DESIGN.md, README.md               same time as the code
```

**Structure decision**: the parts that exist stay. New files only for the three new things in the page and the mark on the server.

## Risks

| Risk | What we do |
|---|---|
| The real phone behaves differently from the simulator | The owner's test after the deploy, 6 steps in the spec |
| The page looks different in a browser | Pictures before and after at 390, 768 and 1440 px (SC-006) |
| Loading again loses text or a round | Checked right before loading, and tested (FR-017) |
| A circle of loading | At most once for one version (FR-018) |
| The way back to the version before | `npm run deploy -- --back`. No data changed, so nothing else is needed. The icon on the phone still works |

## Complexity Tracking

Nothing to explain. No rule of the constitution is broken.
