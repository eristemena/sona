# Contract: Commands

## On the Mac

| Command | What it does |
|---|---|
| `npm run move:prepare` | final copy, join, take keys out, compare. Refuses while the desktop app is open |
| `npm run deploy -- --setup` | first time: `setup`, then `install` |
| `npm run server:password -- --keys <file>` | **the owner alone**: sends the keys, then asks for the password. Without `--keys`, only the password |
| `npm run deploy -- --data <folder> [--replace]` | packs prepared or restored data, checks it, sends it, `load-data` |
| `npm run deploy` | test, build, pack, send, install |
| `npm run deploy -- --back` | the previous version comes back |
| `npm run backup:restore -- <file> <new folder>` | opens a backup in a new folder and checks it |

## On the server: `sona-admin` (administrator only)

| Command | What it does | Stops when |
|---|---|---|
| `setup` | services, folders, backup user. Can run again | nginx or systemd refuses a file |
| `add-keys` | reads the keys from standard input | another name than the two keys comes in |
| `password` | hidden input. Starts Sona again if it was running | no terminal |
| `install <archive> <sha256>` | backup, try on a copy, try the previous version on that copy, go live | checksum, a try, or the start fails. Then the previous version runs |
| `rollback` | `current` and `previous` change places | there is no previous version |
| `load-data <archive> <sha256>` | puts prepared data or a backup in place, and starts Sona | there is data and `--replace` is missing. The old data is kept |
| `backup` | one backup now | the copy is damaged or not complete |
| `backup-key add` / `remove` | the key that may read backups, from standard input | it is not one public key |
| `status` | version, service, newest backup | |
| `publish` / `unpublish` | the public address goes to Sona / to "coming soon" | `nginx -t` fails. Then nothing changes |
| `undo` | takes everything of `setup` back, never the data or the backups | |

Every command says in plain words what it did. No command prints a key or a password.

## Backup key

Two words are allowed: `newest` gives name, size and checksum; `get` gives the file. Anything else is
refused, also a shell, a tunnel and file copy.

## Open without login, new

`GET /favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`, `/icon-192.png`. Nothing else is added to
the list of [008](../../008-login-and-safety/contracts/login-and-safety.md).
