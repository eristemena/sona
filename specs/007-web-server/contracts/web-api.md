# Web API

All API calls: `POST /api/<group>/<method>`, `Content-Type: application/json`.
Body: `{ "input": <the method's argument> }`, or `{}` when it has none.
Success: `200 { "result": <return value> }`.
Failure: `400`, `403`, `404`, `409`, `413`, `415` or `500` with `{ "error": { "message": "<plain words>" } }`.

The groups, methods and types are those of `WindowSona`
(`packages/domain/src/contracts/window-sona.ts`), including `reading.getWordStudyStatus`.

## Changes to the contract

| Item | Change |
|---|---|
| `content.browseSubtitleFile` | removed |
| `ImportSrtInput.filePath` | removed; `fileName` and `fileContent` are required |
| `audioFilePath` on reading and review audio results | renamed to `audioUrl` |
| `SubmitReviewRatingInput.expectedDueAt` | new, optional |
| `UpdateContentInput.expected` | new, optional: title, difficulty and sentences as they were when the edit began |
| `settings.subscribeThemeChanges` | handled in the browser, no route |

## Refused with 409

- `review.submitRating` when `expectedDueAt` is not the card's due time: "This card was already reviewed."
- `content.deleteContent` when the lesson has review cards: "This lesson has review cards, so it
  cannot be deleted." The rule is the same as in the desktop app.
- `content.deleteContent` when the lesson is gone: "This lesson was already deleted."

`content.updateContent` answers `ok: false` with a message when the lesson is not the same as
`expected`, or is gone. Nothing is saved then.

## Other routes

- `GET /audio/:name`: an mp3 from the data folder, with range requests. Unknown or invalid name: 404.
- `GET /*`: the files of `apps/renderer/out`.

## Every request

Refused with 403 when `Host` or `Origin` is not the local server.
