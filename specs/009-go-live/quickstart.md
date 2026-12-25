# Quickstart: check that it works

## On the Mac, with copies

1. `npm test`, `npm run typecheck`, `npm run build`: no failure.
2. `npm run move:prepare` on copies: the report shows the numbers of [data-model.md](./data-model.md)
   and no unexpected difference. The desktop data has the same checksums as before.
3. Start Sona on the prepared data. Open an old lesson, one of the 3 added lessons, a card of the 11,
   and play a clip.
4. Container test: install, kill, restart, bad version, way back, backup while writing, full disk, the
   backup key, and `undo`.

## At the public address

1. Without a login: `/` goes to the login page. API, clip, page file and a made-up address are refused.
   The 4 icon files open.
2. Log in. The tab shows the icon. Counts on Home and in the Library are right.
3. Import, study, explain a word, add a card, review it, play an old clip.
4. Ask for the clip and the page again without a login, twice. Still refused, and Cloudflare says it
   kept nothing.
5. 5 wrong passwords from one network, then log in from another one.
6. On a real phone: log in, close the browser, open it again.
7. Ask the server directly by its number for this name: no Sona.
8. Kill the process: back in 30 seconds, still logged in.
9. Put a second version live and go back. Reviews made in between are there.

## The next morning

1. A new backup on the server and in Google Drive, with the same checksum.
2. `npm run backup:restore`, then compare it with the live data of that night.
