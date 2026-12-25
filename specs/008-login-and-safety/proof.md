# Proof: Login and Safety

Checked on 25 December 2026. "Edge" means tested by hand in Edge on a copy of the real data, with a
test password. The copy is deleted. Test names are files in `tests/`.

| Requirement | Proof |
| --- | --- |
| FR-001 only the login page without login | `server-login`: walks over every route. Edge: `/`, an API call and an audio address give 401 |
| FR-002 one password, no user name, sign-up or reset | Edge: the page has one field and one button |
| FR-003 password cannot be turned back, set with hidden input | `server-setup`. Setup run in a real terminal: the password was not on the screen |
| FR-004 no start without a password | `server-setup`. Real start without setup: a plain message, and it stops |
| FR-005 login survives restarts, ends 30 days after last use | `server-login` with a false clock. Edge: still logged in after a server restart. **A browser restart was not tested by hand** |
| FR-006 "Log out" ends this device on the server | `server-login`, also with a copied cookie. Edge: "back" shows the login page |
| FR-007 a new password ends all logins | `server-login` |
| FR-008 current look, works on a phone | Edge at 492 pixels wide, and the page has no fixed width. **No real phone** |
| FR-009 5 wrong in 15 minutes | `server-login-limit`. Edge: after 5, the right password is refused too, with the time to wait |
| FR-010 50 wrong in an hour from everyone | `server-login-limit`. A logged-in device keeps working |
| FR-011 real visitor address behind the proxy | `server-login-limit`: false `X-Forwarded-For` and `X-Real-IP` are not believed. **No real proxy yet** |
| FR-012 keys only in the protected file | `server-setup`, `server-api-keys` |
| FR-013 keys move without typing | `server-setup`, `server-api-keys`. Done on the copy: both keys moved and both work |
| FR-014 Settings shows only "set" or "not set" | `settings-study-preferences-form`. Edge: no key field |
| FR-015 no key or password in an answer or log | `server-api-keys`. The server logs of the Edge test searched: nothing |
| FR-016 "Test" refuses a false key | Edge with the real services: both real keys pass, a false OpenRouter key is refused |
| FR-017 100 paid requests an hour, 300 a day | `server-paid-limit`, `paid-limit-screens`, with a pretend service |
| FR-018 only public addresses | `public-fetch`. Edge: `127.0.0.1` and `192.168.1.1` refused, a Wikipedia article imported |
| FR-019 every redirect checked, at most 5 | `public-fetch` |
| FR-020 stops after 15 seconds or 5 MB | `public-fetch`, `article-source-hostile-page` |
| FR-021 public address is a setting | `server-login`, `server-security`. Real server: another host or origin gets 403 |
| FR-022 listens only on the computer itself | Real server: listens on `127.0.0.1` only, no answer on the network address |
| FR-023 nothing from other websites, no framing | `server-security` reads the built page. Edge: files come only from Sona, nothing blocked |
| FR-024 no known critical or high problem | `npm audit --omit=dev`: 0 |
| FR-025 everything still works | Edge: import, paste, generate, read, listen, look up, explain, add card, review, change voice, delete. By tests only: subtitle import, edit a lesson |
| FR-026 the desktop app still builds | `npm run build` passes. **Its window was not opened** |
| FR-027 full test run | 100 files, 274 tests, 0 failures. The unstable test about closing the page is fixed: it clicked "Play" before the clip was ready |
| SC-001 all refused without login | See FR-001 |
| SC-002 at most 1,200 passwords a day | 50 an hour for 24 hours, see FR-010. A server restart sets the count to zero |
| SC-003 one login, then daily use | See FR-005 |
| SC-004 no key in any byte of the data | All files of the copy searched for both keys and parts of them, after the move and again after the Edge test: nothing |
| SC-005 same counts before and after | All tables the same after the move. Only `settings` has 2 rows less: the keys |
| SC-006 all internal addresses refused | `public-fetch`: by number, name, redirect and unusual form |
| SC-007 0 failures | See FR-027 |
