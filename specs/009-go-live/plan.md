# Implementation Plan: Go Live

**Branch**: none (`main`) | **Date**: 2026-12-25 | **Spec**: [spec.md](./spec.md)

## Summary

The Mac builds a complete release for Linux, also with its packages, and sends it to the server. One
script on the server tries it on a copy of the data, puts it live and can go back. systemd keeps Sona
running and makes the nightly backup. nginx sends the public address to Sona. A move script on the Mac
joins the two desktop databases, takes the keys out and compares every row. A small job on the Mac gets
the newest backup and puts it in Google Drive.

Everything is first tested on the Mac: the data scripts with copies, and the server part in a Linux
container with systemd and nginx.

## Technical Context

**Language/Version**: TypeScript 5 and Node 26 LTS for Sona and the data scripts; bash for the server
script and the Mac job
**New dependency**: none
**Storage**: SQLite and audio files in the data folder; backups in their own folder
**Testing**: Vitest for the data scripts and the icon files; a Linux container for the server part;
Edge and a real phone for the public address
**Target Platform**: Ubuntu 22.04 or newer on x86_64, systemd, nginx, behind a Cloudflare tunnel
**Constraints**: the repo is public; other live sites run on the same server; every change there needs
the owner's own yes; the server has no `sqlite3` program
**Scale/Scope**: one owner, about 10 MB of data

## Constitution Check (v2.0.0)

- **Learner-owned server**: pass. The data goes to the learner's own server. Google Drive is a backup
  that the learner sets up. The keys stay out of the data, the backup and the repo.
- **Learner-owned content**: pass. Every lesson and card keeps its source.
- **Bounded review load**: pass. 11 overdue cards are added one time. No limit changes.
- **Reading and listening**: pass. All clips move, and they are in the backup.
- **Complexity**: pass. No new dependency. Two background jobs (server backup, Mac copy) are needed,
  because the server has the only live copy.
- **Regression coverage and a manual path**: tests for move, backup, restore and icon files; the path
  from import to study to review is done by hand at the public address.

Re-check after design: no change.

## Project Structure

```text
apps/server/
  login/                     the 4 icon files, and the icon tags in index.html
  src/login.ts               4 more open files, each with its own address
  src/backup.ts, backup-command.ts   NEW  makes, checks, cleans up and opens backups
  src/password.ts            one password check at a time
  src/app.ts                 old clips with long names can be played
  src/setup.ts               text at the end also fits a server
apps/renderer/app/layout.tsx icon tags
deploy/                      NEW  no real names or addresses in it
  server.sh                  setup, keys, password, install, rollback, load-data, backup, status, undo
  try-release.mjs            starts a version on a copy and reads the data
  send-backup.sh             the only thing the backup key can run
  sona.service, sona-backup.service, sona-backup.timer, nginx.conf
scripts/
  deploy.mjs                 NEW  build, pack, send, install, go back
  prepare-move.ts            NEW  final copy, join, take keys out, compare
  mac-backup.sh              NEW  gets the newest backup, warns when it is old
tests/                       new tests, and a container test for deploy/server.sh
README.md                    how to run Sona on a server, back up and restore
```

**Structure Decision**: `deploy/` has only what runs on the server. Real names and addresses are in
`~/.config/sona/deploy.env` on the Mac, outside the repo.

## Design

See [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/server-commands.md](./contracts/server-commands.md) and [quickstart.md](./quickstart.md).

## Order of Work

**On the Mac, nothing changes on the server**

1. Icon files and tags.
2. Move script, tested with copies of both databases.
3. Backup and restore commands.
4. Release for Linux, and the server script. Test in the container: first install, crash, restart of
   the machine, bad version, way back, backup while writing, full disk, backup key.
5. Mac job.

**On the server, one yes for each step, and all other sites checked before and after**

| Step | What | Way back |
|---|---|---|
| A | Services, backup folder, backup user; first release unpacked, not started | `undo` |
| B | The owner sends the keys and types the password, alone | delete the file |
| C | A test copy of the data, and start Sona. Not on the Internet yet | stop the service |
| D | The public address goes to Sona | the "coming soon" file, kept next to it |
| E | The key for the Mac's backup job | remove one line |

**Then**

6. Test everything at the public address with the test copy, also on a real phone.
7. Tell the owner to stop using the desktop app. Take the final copy directly after that, compare,
   load it, compare again. Put the desktop app away.
8. The next morning: look at the backup and Google Drive, and restore it on the Mac.
9. A few days later, with the owner's yes: remove the desktop code.

## Risks

| Risk | Answer |
|---|---|
| A row is lost in the move | Every row of every table is compared, not only the counts. A difference that is not on the list stops the move. |
| A review is made in the desktop app after the final copy | The copy refuses while the app is open. The app is put away directly after. |
| A new version changes the database, and the old version cannot read it | The install also starts the **previous** version on the changed copy. If that fails, nothing goes live. |
| Cloudflare keeps a clip or changes a page | Ask for the same file twice and look at Cloudflare's own answer header. Compare the page with the one on the server. |
| Cloudflare stops a request after about 100 seconds | Measure the longest action, making new sentences, at the public address. |
| Sona harms the other sites | Memory limit, own user, own folder. Only nginx's `reload` after its own check, never a restart. |
| The backup stops and nobody sees it | A window on the Mac when the newest copy is more than 2 days old. It comes back until the owner clicks OK. |
| The Mac's normal server key asks for approval each time | The job has its own key. It can only read backups. |
| macOS refuses the background job in Google Drive | Test this early, before step E. The owner may have to allow it one time. |
| A full restart of the server cannot be tested, because of the other sites | Tested in the container. On the server only: the service is switched on for start-up, and it comes back after a kill. |

## Complexity Tracking

No violations.
