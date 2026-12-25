# Quickstart

## Start

```bash
nvm use
npm install
npm run web:copy-data
npm run web
```

Then open <http://127.0.0.1:5003>. `PORT` and `SONA_DATA_DIR` change the defaults.

## Check by hand

1. Library shows the same lessons as the desktop app.
2. Open a lesson with audio, press play: highlight moves. Jump to a later word. Change speed.
3. Import an `.srt` file with Browse. Open the new lesson.
4. Rate a card, reload: the rating stays. Rate the same card in a second tab: refused.
5. Change theme and daily goal, reload.
6. Stop the server, click something: the app says it cannot reach the server.
7. Turn off the internet: saved lessons, clips and review still work.

## Desktop app (way back)

```bash
npm run build
```

To start it, use `npm run dev:desktop`, then `npm rebuild better-sqlite3` before the web server.
