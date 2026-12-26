# Research and Decisions

Checked on 2026-12-25 with Node 26.15.1.

## Password hash
**Decision**: scrypt from Node (N=2^17, r=8, p=1, 16-byte random salt), stored as one line without `$`.
**Why**: built in and strong. No new dependency.
**Rejected**: argon2 package (another native module).

## Protected file
**Decision**: an env file, `~/.config/sona/sona.env` by default, `SONA_ENV_FILE` to change it (Phase 9:
`/etc/sona/sona.env`). Folder mode 700, file mode 600. The server refuses to start when other users can
read it or the group can change it. The server reads the file itself and does not put the values in
`process.env`.
**Why not in the data folder**: that folder is backed up to Google Drive in Phase 9.
**Change a key**: run setup again, or edit the file, then restart the server.

## Setup command
**Decision**: `npm run web:setup`. It asks for the password twice with hidden input, moves keys that are
in the web database, and asks for keys that are still missing (Enter to skip). It never prints a value.
It asks before it replaces something. It writes a new file and then renames it, so a stop halfway leaves
the old file.
**Why**: the password is never on the screen, in the command history or in a chat.

## Login cookie
**Decision**: 32 random bytes in a cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, 30 days. On the public
address also `Secure`, with the name `__Host-sona`. The database has only the SHA-256 of the token, so a
stolen backup cannot log in. Each login also remembers which password it was made with, so a new
password ends all logins. The last use is written at most once per hour.

## Check in front of everything
**Decision**: one `onRequest` hook, before any body is read. It refuses by default; a short list of the
login page files is let through. A page request goes to `/login`. Everything else gets 401 with the same
text, for items that exist and items that do not.

## Login page
**Decision**: a small separate page in the server (html, css, js), not part of the Next.js app. Same
colours, font and button as Sona. It follows the browser's light or dark choice.
**Why**: a stranger gets no app code, and Phase 11 can replace it easily.

## Counting wrong passwords
**Decision**: one small class that counts in a time window, in memory. It is used with 5 per 15 minutes
for one visitor, 50 per hour for everyone, and also for paid calls. IPv6 visitors are counted per /64
network, because one person has all addresses in it.
**Rejected**: `@fastify/rate-limit`. The note and Tech Stack name it. It counts **requests to a route**.
We need to count **wrong** passwords, not right ones, and **real** paid calls. The same route answers
for a saved clip and for a new one, so saved clips would use up the limit.

## Real visitor address
**Decision**: the path is Cloudflare, tunnel, nginx, Sona. nginx puts Cloudflare's `CF-Connecting-IP` in
`X-Real-IP` and overwrites what the visitor sent. Sona uses `X-Real-IP` only when the connection comes
from `127.0.0.1` **and** the request is for the public address. `X-Forwarded-For` is never used. When
the header is missing or wrong, all such visitors share one count, which is stricter.
**Limit**: another program on the same server could still send a false header. The count for everyone
still works then.

## Public address
**Decision**: `SONA_PUBLIC_URL` in the protected file, for example `https://sona.example.com`. Host and
Origin checks accept it next to `127.0.0.1` and `localhost`.

## Keys out of the database
**Decision**: `secure_delete` on, delete the two rows, `VACUUM`, then empty the `-wal` file. After that,
migration 010 is recorded. A test searches every byte of the files, also for a key that was replaced
earlier.
**Why not a `.sql` migration**: `VACUUM` cannot run inside a transaction.

## Key test
**Decision**: `GET https://openrouter.ai/api/v1/key`. A fake key gave 401 (checked live). Today the test
asks `/models`, which is open to everyone.

## Error messages from services
**Decision**: Sona uses its own words for each kind of failure and drops the text from the service.
**Why**: OpenAI's text for a wrong key can contain a part of the key.

## Paid limit
**Decision**: 100 per hour and 300 per day, counted just before a real call. One new clip counts as one,
also with the call that finds the word times. A new sentence lesson counts as two or three, because it
makes that many calls. A voice preview counts as one. The key test is free and does not count. A clip
refused by the limit is not saved as failed, so it works later.

## Safe article import
**Decision**: Node's own `http` and `https`, with these rules:
- `http` and `https`, ports 80 and 443 only, no user name in the address
- the name is looked up, **every** address must be public, and the connection uses that address
- IPv4: all special ranges refused. IPv6: only `2000::/3`, without its special ranges
- redirects followed by hand, at most 5, each with the same checks
- 15 seconds in total, 5 MB **after** unpacking
**Why not `fetch`**: it cannot be told which address to use without another package. `new URL()` already
turns forms like `http://2130706433/` into `127.0.0.1` (checked).
**Reading the page** (found in the last check): the old text reader could be kept busy on purpose, 18
seconds for 200 KB of `<`, and nobody could use Sona in that time. It now goes over the page once. 5 MB
takes less than a second, with the same result on 6 real pages and 60,000 made-up ones.

## Browser rules
**Decision**: a Content-Security-Policy that allows only Sona's own files. Next.js puts a few small
scripts in the page; the server allows exactly those by hash, calculated at start. Also: no framing,
`nosniff`, no referrer.
**Font**: Pretendard comes from the repo. The full npm package is 98 MB, so only the one file is added.

## Next.js
**Decision**: 15.5.31, the newest 15.x. `npm audit` shows no known problem for it. Tech Stack stays
"15.x".
**Rejected**: 16.x, a big update with no gain now.
