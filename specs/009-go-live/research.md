# Research and Decisions

Checked on 2026-12-25. The server was only read.

## Building the release
**Decision**: the Mac builds a complete release, with the packages for Linux x64, and sends one archive.
`better-sqlite3` 12.11.1 has a ready-made file for Node 26 (ABI 147) on Linux x64.
**Why**: the server runs no `npm`, needs no Internet for a release, and never runs install scripts of
other people as administrator. What was tested is exactly what goes live.
**Rejected**: `npm ci` on the server (install scripts of packages would run there); one bundled file
(needs a new tool).

## Releases and going back
**Decision**: `/opt/sona/releases/<time>-<commit>/`, and the links `current` and `previous`. Going back
changes the link and starts Sona again. The last 3 releases stay.
**Data**: going back never touches the data, so no review is lost. This works only when the previous
version can read the data of the new one. The install proves it: it starts the new version on a copy,
and then the previous version on the same copy.

## Service
**Decision**: the pattern of the other small app on the server: own user, `NoNewPrivileges`,
`ProtectSystem=strict`, `ProtectHome`, `PrivateTmp`, `UMask=0077`, write access only to the data folder.
Added: `Restart=always` after 5 seconds without a limit on tries, `MemoryMax=512M`, no capabilities, and
a block on private networks and the server's own public addresses (`IPAddressDeny`).
**Own addresses**: the server's public addresses are on its own network card, so the article import of
Phase 8 already refuses them. The block is a second lock. The script reads the addresses on the server
and writes them there, never in the repo.
**Limit**: Sona can still reach other programs on `127.0.0.1`, because nginx needs that way. The article
import refuses it.

## Public address
**Decision**: nginx listens only on `127.0.0.1` and `[::1]` for this name, keeps `Host`, and always sets
`X-Real-IP` to `CF-Connecting-IP`. When that header is missing, nginx sends nothing, and Sona counts all
such visitors as one.
**Why it can be believed**: only the tunnel and programs on the server itself can reach this address.

## Keys and password
**Decision**: the owner runs one command alone. It sends the two keys from the Mac over SSH straight
into the protected file, then asks for the password with hidden input. The keys are not shown, not in a
command line and not in the study data.
**The setup command must not open the live database as administrator**: SQLite could leave files there
that Sona cannot write. It gets a data folder that does not exist.

## The move
**Decision**: a new script. It makes the final copy (both databases and all audio, exactly as they are),
works only on a second copy, and never opens the originals for writing. It runs the web migrations on
both, adds the 11 cards, takes the keys out, and compares.
**Which cards**: cards whose word is not in the main data. When the same sentence is in the main data,
the card uses that sentence. Otherwise its lesson comes along.
**Not brought**: saved word lookups, reading places and study sessions of the older data, and its other
5 lessons and 4 cards. The 4 cards have the same words as cards in the main data.
**Compare**: each row of the source is looked up in the result and compared column by column. Allowed:
the clip path becomes a file name, error texts of clips become empty, two key settings are gone, new
rows of `schema_migrations`, and the added rows. Clips are compared by their content.

## Backup
**Decision**: a systemd timer at 03:30 starts a command of the live release, as Sona's user. It makes a
copy with SQLite's online backup, checks the copy (`integrity_check`, foreign keys, no key settings, all
clips there), and packs it with the clips in one file. It writes under another name and renames at the
end, so a file with the right name is always complete. Older than 14 days goes away only after a good
new backup.
**Place**: `/var/backups/sona`. The Sona service cannot write there, so a problem in Sona cannot damage
the backups.
**With clips**: they are small (7 MB), and the old voice stops on 2027-01-06.

## Copy to Google Drive
**Decision**: the Mac asks every hour if there is a newer backup. macOS runs the job after sleep too.
It checks the checksum before it gives the file its final name, and keeps 14 files.
**Key**: a new SSH key without a password phrase, only for this. On the server it belongs to its own
user, which has no other rights, and it can run only `send-backup.sh`: give the name, or give the file.
**Why not the normal key**: it is in the password manager and asks for approval.

## Icon
**Decision**: the 4 files sit next to the login page in `apps/server/login/` and are in the same fixed
list. They may be kept by browsers and Cloudflare for one day, because everybody may see them.

## Testing the server part
**Decision**: an Ubuntu 22.04 container with systemd and nginx on the Mac. It can be killed, restarted
and filled up without risk. The Linux x64 files of the release are also started in an x64 container.

## Found while building
- **SQLite's online copy starts again at every write of another program.** With writes all the time it
  never ended in a test. With one open read it takes some milliseconds. The backup uses that.
- **24 old clips did not play in the web version.** Their names have about 130 characters, and Fastify
  refuses more than 100 in one part of an address. The limit is higher now.
- **Node 26 needs `libatomic1`** on Ubuntu. The server has it. `sona-admin` checks that Node starts.
- **The ready-made file of `better-sqlite3`** is kept on the Mac after the first time, and its checksum
  is fixed in `scripts/deploy.mjs`. So a deploy does not need GitHub.
- **Five wrong passwords at the same moment stopped Sona.** Each check needs 128 MB and Node did four
  at a time, more than the 512 MB of the service. Now one check runs at a time. A try is counted before
  its check, so no more than 50 can wait. Measured in the container with a copy of the real data, two
  people studying and 60 wrong passwords at once: 184 MB at the highest, and no restart.
- **A notification was not enough.** macOS took it, but a Focus mode was on all day and put every message
  away without a banner. The warning is a window now.
