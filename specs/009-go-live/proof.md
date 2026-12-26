# Proof: Go Live

Checked on 25 December 2026, and again on 26 December with the version of that day (after Phase 10 and 11).
"Again" gives the result of the second check. "Server" means the real one. "Container" means `tests/container/run.sh`, a
pretend server with systemd and nginx. Other names are files in `tests/`. **Open** means not proved yet.

| Requirement | Proof |
| --- | --- |
| FR-001 all rows and clips are there | A backup of the server compared with the prepared data: 1,880 rows in 15 tables and 143 clips, all the same. Again: no row and no clip of that day is gone |
| FR-002 compare, and stop at a difference | `prepare-move`. The report of the final move: only the 11 cards, their 3 lessons and the 2 keys differ |
| FR-003 the 11 older cards | The report names all 11. Again: 52 cards, none gone |
| FR-004 desktop data not changed, a copy stays | Checksums of both databases are the same before and after. The final copy is on the Mac. Again: all 196 checksums of the final copy are right, and the desktop database is the same file |
| FR-005 final copy as late as possible | Taken directly after the owner stopped using the app |
| FR-006 no key in the study data | `prepare-move`. The backup was searched: nothing. Again: no key in the live data |
| FR-007 desktop app put away | Moved out of Applications. Again: not there, and not running |
| FR-008 everything works at the https address | Edge: import by text and by address, study, lookup, explanation, new card, review, old and new audio, 30 new sentences in 5 seconds. **Subtitle import was not tested there**. Again: every page, all 14 lessons, the review list and a clip open in Edge. Making new things was not tried again there |
| FR-009 only the login page, its files and 4 icons without a login | Server: 18 addresses and 4 API calls. Again: 667 addresses and 37 calls. Only the login page, its 5 files and the 4 icons open |
| FR-010 nothing in between keeps a copy | Server: pages, page files and played clips are never from the cache of Cloudflare. Again: also the new pages. The cache keeps only the 4 icons and the font of the login page |
| FR-011 wrong passwords per real visitor | Server: the 6th try from one network is refused, another network still can. False address headers do not help. Again: container, with 55 visitors at the same moment. Not repeated on the server |
| FR-012 not reachable by number | Server: listens on 127.0.0.1 only. Its own IPv4 addresses do not give Sona on port 80 and 443. IPv6 was not asked for the site. Again: also IPv6 gives no Sona |
| FR-013 cannot open the server or private networks | Server: its own addresses and the metadata address are blocked for the service. Edge: an address inside the server is refused. Again: every address of the server is in the list of today. Container |
| FR-014 starts after a crash and a server restart | Server: back after a kill. Container: after a full restart. **The real server was not restarted**. Again: container |
| FR-015 own user, own folder, memory limit | Server: cannot write anywhere else. 184 of 512 MB at the highest in the container, under attack. Again: the settings on the server are right |
| FR-016 password and keys protected | Server: mode 640, other users cannot read it. The owner typed the password alone. Again: the same |
| FR-017 other sites not disturbed | All site names give the same answers before and after each step. No other service restarted. Again: all 59 other sites answer as before the first step |
| FR-018 backup every night, complete | `backup-restore`. 26 December: the timer made the first one at 03:30 without help. 2,177 rows and 283 clips, no broken data, no clip missing. All that the live data had more was newer than 03:30 |
| FR-019 14 days on the server | `backup-restore`. The server has no backup older than 14 days yet, so nothing was deleted there |
| FR-020 copy to Google Drive, catches up | The job ran, the file is in Google Drive, with the same checksum. `mac-backup`. 26 December: the night backup arrived at 03:46, with the same checksum. That morning one run could not reach the server, and the next one got the newest backup |
| FR-021 the key only reads backups | Server: shell, other files, terminal, sftp, tunnel and another user are refused. Again: the same |
| FR-022 a message after 2 days | `mac-backup`. The window was shown from a real background job |
| FR-023 one restore, steps written down | 25 December: the newest backup from Google Drive opened on the Mac in 1 second with the live version of Sona. 1,880 rows and 143 clips the same. Sona ran on it: login, all 13 lessons, every clip sent, one clip played and one card reviewed in Edge. 26 December: the same with the night backup, without a browser: login, all 14 lessons, all 283 clips, one card reviewed. README |
| FR-024 no key or password in a backup | `backup-restore`. A real backup was searched: nothing. Again: two backups searched for the real keys, the password code and the address: nothing |
| FR-025 one command, backup and a try first | Server: 47 seconds with all tests. Used for every version since then |
| FR-026 a bad version goes back by itself | Container. Again: container |
| FR-027 back in less than 1 minute | Server: 2.8 seconds, all 2,577 rows of that moment the same. Again: container |
| FR-028 the icon | `server-login`. Server: the four files open. Again: also every new page |
| FR-029 nothing private in the project | Again: all files and the whole history were searched for the real keys, addresses, names of sites and lesson text. No key, no clip, no server address. One old test had 4 lines of a real lesson, and one research page had the public name of Sona. Both are replaced, and a new search of all files finds nothing. The old text stays in the history |
| FR-030 desktop code removed | 27 December, with the owner's yes: `apps/desktop`, the Electron mock, 5 commands, 3 data scripts and 381 packages are gone. The tests that the web version needs now run its own code. 969 tests, no failures. README describes only the web version. **Not live yet** |
| FR-031 full test run | 299 tests, no failures. Again: 732 tests and 94 container checks, no failures. Types are right, 0 known problems in packages |

| Success criterion | Result |
| --- | --- |
| SC-001 all data | yes, both times |
| SC-002 nothing else opens without a login | yes, both times |
| SC-003 back in 30 seconds | 6 seconds |
| SC-004 at most 1 day lost | yes: a backup every night, and it was in Google Drive 16 minutes later |
| SC-005 a restored backup is the same | yes, with a backup made by hand on 25 December and with the night backup of 26 December |
| SC-006 back in less than 1 minute | 2.8 seconds |
| SC-007 other sites the same | yes, both times |
| SC-008 no failed tests | yes, both times |

**Seen in the restore test**: the version of 25 December hid the audio player without a voice key, also for clips
that are saved. The version of today does not: Phase 10 proved that a saved clip opens without a key.

**On a real phone**: on 26 December the owner logged in, closed the browser, opened Sona again, and was still logged in.

**Still open**

- FR-030: put the version without the desktop code live.

**Not tested**

- A restart of the real server. In the container it works.
- Subtitle import at the public address. `web-api` tests the call.
- The clean-up of backups after 14 days on the real server. No backup is that old yet.
- The limit for wrong passwords, a crash and the way back were not repeated on the server with the version of today.
