# Proof: Go Live

Checked on 25 and 26 December 2026. "Server" means the real one. "Container" means `tests/container/run.sh`, a
pretend server with systemd and nginx. Other names are files in `tests/`. **Open** means not proved yet.

| Requirement | Proof |
| --- | --- |
| FR-001 all rows and clips are there | A backup of the server compared with the prepared data: 1,880 rows in 15 tables and 143 clips, all the same |
| FR-002 compare, and stop at a difference | `prepare-move`. The report of the final move: only the 11 cards, their 3 lessons and the 2 keys differ |
| FR-003 the 11 older cards | The report names all 11 |
| FR-004 desktop data not changed, a copy stays | Checksums of both databases are the same before and after. The final copy is on the Mac |
| FR-005 final copy as late as possible | Taken directly after the owner stopped using the app |
| FR-006 no key in the study data | `prepare-move`. The backup was searched: nothing |
| FR-007 desktop app put away | Moved out of Applications |
| FR-008 everything works at the https address | Edge: import by text and by address, study, lookup, explanation, new card, review, old and new audio, 30 new sentences in 5 seconds. **Subtitle import was not tested there** |
| FR-009 only the login page, its files and 4 icons without a login | Server: 18 addresses and 4 API calls |
| FR-010 nothing in between keeps a copy | Server: pages, page files and played clips are never from the cache of Cloudflare |
| FR-011 wrong passwords per real visitor | Server: the 6th try from one network is refused, another network still can. False address headers do not help |
| FR-012 not reachable by number | Server: listens on 127.0.0.1 only. Its own IPv4 addresses do not give Sona on port 80 and 443. IPv6 was not asked for the site |
| FR-013 cannot open the server or private networks | Server: its own addresses and the metadata address are blocked for the service. Edge: an address inside the server is refused |
| FR-014 starts after a crash and a server restart | Server: back after a kill. Container: after a full restart. **The real server was not restarted** |
| FR-015 own user, own folder, memory limit | Server: cannot write anywhere else. 184 of 512 MB at the highest in the container, under attack |
| FR-016 password and keys protected | Server: mode 640, other users cannot read it. The owner typed the password alone |
| FR-017 other sites not disturbed | All site names give the same answers before and after each step. No other service restarted |
| FR-018 backup every night, complete | `backup-restore`. 26 December: the timer made the first one at 03:30 without help. 2,177 rows and 283 clips, no broken data, no clip missing. All that the live data had more was newer than 03:30 |
| FR-019 14 days on the server | Container. The server has no backup older than 14 days yet, so nothing was deleted there |
| FR-020 copy to Google Drive, catches up | The job ran, the file is in Google Drive, with the same checksum. `mac-backup`. 26 December: the night backup arrived at 03:46, with the same checksum |
| FR-021 the key only reads backups | Server: shell, other files, terminal, sftp, tunnel and another user are refused |
| FR-022 a message after 2 days | `mac-backup`. The window was shown from a real background job |
| FR-023 one restore, steps written down | 25 December: the newest backup from Google Drive opened on the Mac in 1 second with the live version of Sona. 1,880 rows and 143 clips the same. Sona ran on it: login, all 13 lessons, every clip sent, one clip played and one card reviewed in Edge. 26 December: the same with the night backup, without a browser: login, all 14 lessons, all 283 clips, one card reviewed. README |
| FR-024 no key or password in a backup | `backup-restore`. A real backup was searched: nothing |
| FR-025 one command, backup and a try first | Server: 47 seconds with all tests |
| FR-026 a bad version goes back by itself | Container |
| FR-027 back in less than 1 minute | Server: 2.8 seconds, all 2,577 rows of that moment the same |
| FR-028 the icon | `server-login`. Server: the four files open |
| FR-029 nothing private in the project | The changed files were searched for names, addresses and keys |
| FR-030 desktop code removed | **Open: after a few days, with the owner's yes** |
| FR-031 full test run | 299 tests, no failures |

| Success criterion | Result |
| --- | --- |
| SC-001 all data | yes |
| SC-002 nothing else opens without a login | yes |
| SC-003 back in 30 seconds | 6 seconds |
| SC-004 at most 1 day lost | yes: a backup every night, and it was in Google Drive 16 minutes later |
| SC-005 a restored backup is the same | yes, with a backup made by hand on 25 December and with the night backup of 26 December |
| SC-006 back in less than 1 minute | 2.8 seconds |
| SC-007 other sites the same | yes |
| SC-008 no failed tests | yes |

**Seen in the restore test**: without a voice key, this version hides the audio player, also for clips that are
saved. The clips are there. With a key (a pretend one in the test) they play. So after a total loss, put the
keys back too.

**Also open**: the login on a real phone, also after the browser was closed.
