# Contract: Login and Safety

Adds to [007 web-api.md](../../007-web-server/contracts/web-api.md).

## Open without login

| Route | Answer |
|---|---|
| `GET /login` | the login page. With a valid login: goes to `/` |
| `GET /login/<file>` | css, js and font of the login page only |
| `POST /api/login` `{ "password": "…" }` | `200 { "result": { "ok": true } }` and the cookie |

`POST /api/login` failures: `401` wrong password, `429` must wait, with `Retry-After` in seconds.
Messages: "That password is not right." and "Too many wrong passwords. Try again in N minutes."

## Everything else without login

| Request | Answer |
|---|---|
| A page (`GET` that accepts HTML) | `303` to `/login` |
| Anything else, existing or not | `401 { "error": { "message": "Log in to Sona first." } }` |

## With login

- `POST /api/logout` ends this login and removes the cookie.
- `429` when the paid limit is reached: "You reached the limit for new AI and audio requests. Try again
  in N minutes." Screens that already show a reason (audio, import) show this one there.

## Changes to `WindowSona`

| Item | Change |
|---|---|
| `settings.setOpenAiApiKey` | removed |
| `SaveStudyPreferencesInput.openAiApiKey`, `.openRouterApiKey` | removed; the server refuses them with 400 |
| `account.logOut` | new, optional, only in the browser |

## Headers

- Every answer: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy: no-referrer`.
- Behind the login: `Cache-Control: private` (files) or `no-store` (API). Never `public`.

## What nginx must send (Phase 9)

- `Host`: unchanged
- `X-Real-IP`: the value of `CF-Connecting-IP`, always overwritten
