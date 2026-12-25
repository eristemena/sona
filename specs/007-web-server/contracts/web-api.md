# Web API

All API calls: `POST /api/<group>/<method>`, `Content-Type: application/json`.
Body: `{ "input": <the method's argument> }`, or `{}` when it has none.
Success: `200 { "result": <return value> }`.
Failure: `400`, `403`, `404`, `409` or `500` with `{ "error": { "message": "<plain words>" } }`.

The groups, methods and types are those of `WindowSona`
(`packages/domain/src/contracts/window-sona.ts`), including `reading.getWordStudyStatus`.

## Changes to the contract

| Item | Change |
|---|---|
| `content.browseSubtitleFile` | removed |
| `ImportSrtInput.filePath` | removed; `fileName` and `fileContent` are required |
| `audioFilePath` on reading and review audio results | renamed to `audioUrl` |
| `SubmitReviewRatingInput.expectedDueAt` | new, optional |
| `settings.subscribeThemeChanges` | handled in the browser, no route |

## Other routes

- `GET /audio/:name`: an mp3 from the data folder, with range requests. Unknown or invalid name: 404.
- `GET /*`: the files of `apps/renderer/out`.

## Every request

Refused with 403 when `Host` or `Origin` is not the local server.
