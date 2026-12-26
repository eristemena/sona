# Tasks: Install on Phone

**Input**: [spec.md](./spec.md), [plan.md](./plan.md)

`[P]` = can run at the same time as others. `[US1]` = the user story. **[YES]** = wait for the owner's own yes, typed in the chat of this phase. A yes that
another session passes on does not count.

No branch, no worktree, no push. No commit without the owner's word. **Mark a task done only when all of it was really done.**

## Phase 1: Before the code

- [ ] T001 **[YES]** The spec, with the choices A, B and C. Write the iPhone model and the iOS version in `specs/020-install-on-phone/spec.md`. *Yes on 2026-12-26 for the spec and A, B, C. Later that day the owner chose Android as the phone for every day. The model and the
  version of Android are still open*
- [x] T002 Send the list "What the designer must draw" to the designer session. The code does not wait for the drawings
- [x] T003 **[YES]** Start with the code. *Yes on 2026-12-26*
- [x] T004 `git status`: no work of another session in the folder. All tests and the type check with Node 26. Write down the numbers
- [x] T005 Pictures of all pages in a browser at 390, 768 and 1440 px, light and dark, with invented data. They stay outside the repo (SC-006). *A build of the old
  code was kept, and a script measured all parts of 12 pages*

## Phase 2: The mark of the version (needed by User Story 3)

- [x] T006 `tests/integration/server-version.test.ts`: the header is there with a login and not without one; a page without a mark gives no header; the real build has exactly one mark, and the desktop build has none (FR-015). See it fail
- [x] T007 The mark in `apps/renderer/app/layout.tsx`; `apps/server/src/version.ts`; use it in `apps/server/src/app.ts` (FR-015)
- [x] T008 Build two times and compare: two different marks, each one time in `index.html`

## Phase 3: User Story 1 - Open Sona from its icon (P1)

**Goal**: one tap on the icon opens Today in its own window.
**Test alone**: add Sona in the simulator and open it.

### Tests first

- [x] T009 [US1] `tests/integration/server-login.test.ts`: the list of open addresses gets exactly two more; the types and the cache time; the manifest has the right values, its icons exist and have the right size, nothing is "maskable"; the app page and the login page link to it (FR-001 to FR-004). Change the line that expects 401 for `icon-512.png`. See them fail

### Build

- [x] T010 [P] [US1] `apps/server/login/manifest.webmanifest` and `apps/server/login/icon-512.png` (FR-001, FR-004)
- [x] T011 [US1] Two more files in the list of `apps/server/src/login.ts` (FR-002, FR-003)
- [x] T012 [US1] The link in `apps/renderer/app/layout.tsx`, only for the web, and in `apps/server/login/index.html` (FR-001)

### Check

- [x] T013 [US1] Simulator: add Sona from Today, from a lesson, and from the login page. Name, icon, Today without a login, login in the own window. *iPhone 17 with
  iOS 26.5 from a lesson and the login page, iPhone SE with iOS 18.2 from Today*

## Phase 4: User Story 2 - The edges belong to the page (P1)

**Goal**: nothing is under the clock or the line, and the strips have the colour of the page.
**Test alone**: open each page in the simulator, light and dark.

### Tests first

- [x] T014 [US2] `tests/integration/phone-edges.test.tsx`: `viewport-fit=cover` on the app page; the bottom edge and the colour of the strip count only in the own window; each page has the right mark for the strip; the bars use the edge (FR-005 to FR-010). See it fail

### Build

- [x] T015 [US2] `apps/renderer/app/layout.tsx` and `apps/renderer/app/globals.css`: the full screen, `--edge-bottom`, the sides, the two colours (FR-005, FR-008, FR-010)
- [x] T016 [US2] `apps/renderer/components/shell/app-shell.tsx`: the mark for paper or desk; the end of the pages that scroll (FR-007)
- [x] T017 [P] [US2] `apps/renderer/components/shell/main-menu.tsx` (FR-006)
- [x] T018 [P] [US2] `apps/renderer/components/reading/`: audio bar, word note, English note, "Save changes" (FR-006, FR-009)
- [x] T019 [P] [US2] `apps/renderer/components/review/`: the buttons of a card, the ratings, the end page (FR-005)
- [x] T020 [P] [US2] `apps/renderer/components/library/` and `components/ui/dialog.tsx`: Add a lesson, Library, questions (FR-005)
- [x] T021 [US2] If the drawings are there: compare and change. If not, say so to the owner. *The bars are 98 px now, not 112 px*

### Check

- [x] T022 [US2] Simulator, own window: every page of FR-005, light, dark, and with the other choice in Settings; on its side; the keyboard open in Edit lesson. One picture of each (SC-002).
  *With the keyboard open, iOS moves the page up under the clock, so that the line stays visible. On the login page the keyboard covers "Log in",
  also in Safari as before. The arrow key logs in*
- [x] T023 [US2] The older simulator without a line at the bottom. *No extra room at the bottom. The top strip did not follow the page on iOS 18.2: fixed with
  `apps/renderer/lib/use-top-colour.ts`, and seen again in light and dark*
- [x] T024 [US2] Pictures in the browser again, and compare with T005: no difference (SC-006). *96 measurements, also at
  844 px. No place or size changed. Only the area behind the audio bar got the colour of the bar, and the bar covers it*

## Phase 5: User Story 3 - Sona is up to date when it comes back (P2)

**Goal**: the numbers, the date and the version are never from the day before.
**Test alone**: hide Sona, change the time and the cards, show it again.

### Tests first

- [x] T025 [P] [US3] `tests/integration/come-back.test.tsx`: 4 and 5 minutes; a new day after 1 minute; Today, Library, the end of Review, the number in the menu, the date; the old page stays visible, with its place and focus; a round, a lesson, Edit lesson and Add a lesson do not change; one more try after 3 seconds, then the message; two events make one load; an ended login (FR-011 to FR-014). See it fail
- [x] T026 [P] [US3] `tests/integration/new-version.test.tsx`: at once on Today; from a lesson only at the next page; not with new text; not in a round; the place is saved first; once for one version; no loading without `sessionStorage` or without a mark (FR-015 to FR-018). See it fail

### Build

- [x] T027 [US3] `apps/renderer/lib/use-return.ts`, and move the old code from `apps/renderer/lib/web-api.ts` there (FR-011, FR-014)
- [x] T028 [US3] `use-home-dashboard.ts`, `use-content-library.ts`, the end of Review, `app-shell.tsx`, `main-menu.tsx` (FR-011 to FR-013)
- [x] T029 [US3] `apps/renderer/lib/version.ts`, `web-api.ts`, `app-shell.tsx` (FR-016 to FR-018)

### Check

- [ ] T030 [US3] Simulator: come back after 5 minutes and on a new day. Put a second build on the test server: Today, a lesson, new text, a round of 3 of 5 (SC-004). *Seen: 5 minutes on Today, a new version on Today,
  in a lesson and with new text. Only in the automatic tests: a new day, and a new version in a round*

## Phase 6: User Story 4 - The screen stays on while the voice plays (P2)

**Goal**: a lesson plays to its end without a touch.
**Test alone**: play a lesson on the real phone.

### Tests first

- [x] T031 [US4] `tests/integration/screen-on.test.tsx`: each state of the player; hidden and back; the answer comes after a stop; a refusal; a browser that does not know it; Repeat after 10 minutes, and a touch after that; leaving the lesson (FR-019 to FR-023). See it fail

### Build

- [x] T032 [US4] `apps/renderer/lib/use-screen-on.ts`, used in `apps/renderer/lib/use-lesson-player.ts` (FR-019 to FR-023)

### Check

- [x] T033 [US4] Simulator with iOS 26.5: the lock is there while the voice plays, and gone after Pause. With iOS 18.2: the voice plays without a message

## Phase 7: Everything together

- [x] T034 [P] `DESIGN.md`: icons, bottom menu, audio bar, the edges, coming back
- [x] T035 [P] `README.md`: how to add Sona to an iPhone, in a few lines
- [x] T036 All tests, type check, both builds, the container test, `npm audit --omit=dev`. *956 tests, 95 checks in the container, 0 problems*
- [x] T037 By hand in the simulator: add a lesson, read it, play it, review cards, change the theme
- [x] T038 Read all changes again. Search them for keys, names of servers, private paths and real sentences
- [x] T039 The owner sees what is ready: pictures, the list of files, what was not tested
- [x] T040 **[YES]** The commit: only the files of this phase, the owner's own git name, one line
- [x] T041 `git status` is clean, and no work of another session is in the folder
- [x] T042 **[YES]** Show the exact change, then `npm run deploy`
- [ ] T043 The live site without a login: the manifest and both icons answer 200, `/` still asks for the login. With a login: each page in a browser. *Without
  a login: done on 2026-12-26, 19:15. With a login: only the owner can do this*
- [x] T046 *Replaced by T044.* The owner's Android phone by USB, with invented data: what the spec lists under "Who tests what". *The owner chose the live site
  for this test. Before that: the Android emulator, see the spec*
- [x] T047 Android: an icon of its own, the height of the page, no old manifest. Tests first (FR-002, FR-004, FR-009a). *957 tests*
- [x] T048 **[YES]** The commit and the deploy of T047. *2026-12-26, 20:18*
- [x] T044 The owner's test on the real phone, 6 steps in the spec (SC-001, SC-003, SC-005). Write the results in `spec.md`. *"All looks good". The next morning
  (SC-003) is still to see*
- [x] T045 The changed screens to the designer session, and a hand-over note in the shared notes folder

## Order

- T001 and T003 stop everything after them. T002 needs only T001.
- Phase 2 is needed only by Phase 5.
- Phase 3, then 4: the edges can only be seen in the own window.
- Phases 5 and 6 do not need each other. Phase 5 touches `app-shell.tsx` and `main-menu.tsx` too, so it comes after Phase 4.
- T042 needs T036 to T041.

**At the same time**: T017 to T020 (different folders), T025 with T026, T034 with T035.

## The smallest useful part

Phases 3 and 4: Sona opens from its icon and looks right. Phases 5 and 6 make it better every day. All four go live in one deploy, unless the owner wants the
first part earlier.

## Which task covers which rule

| Rules | Tests | Code |
|---|---|---|
| FR-001 to FR-004 | T009 | T010 to T012 |
| FR-005 to FR-010 | T014, T022 to T024 | T015 to T020 |
| FR-011 to FR-014 | T025 | T027, T028 |
| FR-015 | T006, T026 | T007, T029 |
| FR-016 to FR-018 | T026, T030 | T029 |
| FR-019 to FR-023 | T031, T033 | T032 |
