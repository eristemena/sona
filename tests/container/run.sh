#!/bin/bash
# Tests deploy/server.sh, the services and the Mac backup job on a pretend
# server. Needs a running Podman machine. No real server and no real data.
#   tests/container/run.sh [--keep]
# After the first setup, copies of the server each test one part.
set -uo pipefail
cd "$(dirname "$0")/../.."

box=sona-test-server
parts="address attack back backups updates"
work=$(mktemp -d)
pod() { podman --connection podman-machine-default-root "$@"; }
box_run() { pod exec -i "$box" bash -c "$1"; }

remove_boxes() {
  local part
  for part in $parts; do pod rm -f -t 0 "sona-test-$part"; done >/dev/null 2>&1
  pod rm -f -t 0 sona-test-server >/dev/null 2>&1
}

finish() {
  [ "${keep:-}" = --keep ] || remove_boxes
  rm -rf "${work:?}"
}
keep=${1:-}
trap finish EXIT

pass() { echo "  ok    $1"; }
fail() { echo "  WRONG $1"; [ -z "${2:-}" ] || echo "$2" | sed 's/^/          /'; }
# expect <name> <text that must be there> <command in the box>
expect() {
  local out
  out=$(box_run "$3" 2>&1)
  if grep -qF -- "$2" <<< "$out"; then pass "$1"; else fail "$1" "$(tail -n 12 <<< "$out")"; fi
}
sum() { shasum -a 256 "$1" | cut -d ' ' -f 1; }
install() { # version
  echo "sona-admin install /root/$1.tar.gz $(sum "$work/$1.tar.gz")"
}

echo "Build"
arch=arm64
[ "$(uname -m)" = arm64 ] || arch=x64
version=v$(node -p process.versions.node)
curl -fsS "https://nodejs.org/dist/$version/SHASUMS256.txt" > "$work/node-sums" || exit 1
node_file=node-$version-linux-$arch.tar.xz
pod build -q -t sona-test-server --build-arg NODE_VERSION="$version" --build-arg NODE_FILE="$node_file" \
  --build-arg NODE_SHA256="$(grep " $node_file\$" "$work/node-sums" | cut -d ' ' -f 1)" tests/container >/dev/null || exit 1
file=$(node scripts/deploy.mjs --pack "$work" --arch "$arch" --label one 2>"$work/pack.log" | tail -n 1)
[ -f "$file" ] || { cat "$work/pack.log"; exit 1; }
mv "$file" "$work/one.tar.gz"

# Other versions, each with something wrong.
mkdir "$work/v" && tar -xzf "$work/one.tar.gz" -C "$work/v"
program=$work/v/apps/server/dist/index.js
cp "$program" "$work/index.js"
make_version() { # name, second of the time in the name
  echo "20300101-00000$2-$1" > "$work/v/release.txt"
  COPYFILE_DISABLE=1 tar --no-xattrs --uid 0 --gid 0 -czf "$work/$1.tar.gz" -C "$work/v" .
  cp "$work/index.js" "$program"
}
make_version two 2
echo 'throw new Error("broken version");' > "$program"
make_version broken 3
{ echo 'if (process.env.PORT === "5003") process.exit(1);'; cat "$work/index.js"; } > "$program"
make_version only-in-try 4
# It moves the data to another file, so the version of now cannot read it.
{
  echo 'import fs from "node:fs";'
  sed 's/"sona\.db"/"sona-next.db"/' "$work/index.js" |
    sed 's#^const database = #{ const old = path.join(dataDirectory, "sona.db"); fs.renameSync(old, databasePath); fs.writeFileSync(old, "x".repeat(5000)); }\n&#'
} > "$program"
make_version one-way 5
make_version three 6
make_version four 7

# Pretend study data: one lesson, one clip and one card.
mkdir -p "$work/data/audio" && echo "a sound" > "$work/data/audio/one.mp3"
node tests/container/make-data.mjs "$work/data" || exit 1
SONA_DATA_DIR="$work/data" node apps/server/dist/backup-command.js create "$work" >/dev/null || exit 1
mv "$work"/sona-*.tar.gz "$work/data.tar.gz"
ssh-keygen -q -t ed25519 -N "" -C "sona backup" -f "$work/backup_key"

part_address() {
  echo "Public address"
  expect "still coming soon" "coming soon" 'curl -s -H "Host: sona.test" http://127.0.0.1/'
  expect "publish" "goes to Sona" "$h sona-admin publish && new_site_answers"
  expect "the login page" "<title>" 'curl -s -H "Host: sona.test" http://127.0.0.1/login'
  expect "the app needs a login" "401" 'curl -s -o /dev/null -w "%{http_code}" -H "Host: sona.test" http://127.0.0.1/'
  expect "the files for the home screen need no login" "200 200 200" 'for f in manifest.webmanifest icon-512.png icon-maskable-512.png; do curl -s -o /dev/null -w "%{http_code} " -H "Host: sona.test" http://127.0.0.1/$f; done'
  expect "the other site did not change" "other site" 'curl -s -H "Host: other.test" http://127.0.0.1/'
  expect "another network address gives no Sona" "404" "$h curl -s -o /dev/null -w '%{http_code}' --resolve sona.test:80:\$(own_address) http://sona.test/login"
  expect "Sona itself does not listen there" "refused" "$h curl -sv -m 3 http://\$(own_address):5003/login 2>&1"
  expect "false visitor addresses are still one visitor" "429" "$h wrong_passwords 203.0.113.5"
  expect "another visitor can still try" "401" "$h one_wrong_password 203.0.113.6"
  expect "a broken nginx file changes nothing" "Nothing was changed" 'echo "nonsense" > /etc/nginx/sites-enabled/bad.conf; sona-admin publish; rm /etc/nginx/sites-enabled/bad.conf'
  expect "a refused Sona site is taken back" "The old one is back" 'f=/opt/sona/current/deploy/nginx.conf; cp $f /root/n; echo "nonsense" >> $f; sona-admin publish; cp /root/n $f'
  expect "and the address still works" "200" 'curl -s -o /dev/null -w "%{http_code}" -H "Host: sona.test" http://127.0.0.1/login'
  echo "Locked in"
  expect "cannot write in the program" "Read-only" "$h inside touch /opt/sona/current/x"
  expect "cannot write in the backups" "Read-only" "$h inside touch /var/backups/sona/x"
  expect "can write in the data" "fine" "$h inside touch /var/lib/sona/x && rm /var/lib/sona/x && echo fine"
  expect "cannot reach the own address of the server" "blocked" "$h reach \$(own_address)"
  expect "cannot reach a private network" "blocked" "$h reach \$(gateway)"
  expect "can reach the Internet" "reached" "$h reach 1.1.1.1"
  expect "the memory limit" "536870912" 'cat /sys/fs/cgroup/system.slice/sona.service/memory.max'
  echo "Smaller packets to the voice service"
  expect "the rule is there, only for the user sona" "yes" 'nft list table inet sona | grep -q "skuid $(id -u sona) " && echo yes'
  expect "it is there one time after a second start" "1" 'systemctl restart sona; sleep 2; nft list ruleset | grep -c "maxseg size set 1360"'
  expect "a connection of Sona gets it, one of root does not" "sona 1 root 0" "$h small_packets"
  expect "it is gone when Sona stops" "No such file" 'systemctl stop sona; nft list table inet sona 2>&1'
  expect "without nft Sona still starts" "back" "mv /usr/sbin/nft /root/nft; systemctl start sona; $h came_back 30; mv /root/nft /usr/sbin/nft"
}

part_attack() {
  echo "Many wrong passwords at the same moment"
  box_run "$h sona-admin publish; new_site_answers; systemctl show -P MainPID sona.service > /root/pid" >/dev/null
  expect "5 visitors at once: all are checked" "5 401" "$h attack 1 5"
  expect "Sona was not stopped" "same" "$h same_process"
  expect "50 more at once: only 50 in one hour are checked" "45 401" "$h attack 6 55 | tee /root/attack; cat /root/while-attack >&2"
  expect "the others are refused" "5 429" 'cat /root/attack'
  expect "who is logged in can study during it" '"a"' 'cat /root/while-attack'
  expect "Sona was not stopped" "same" "$h same_process"
  expect "the limit still counts" "429" "$h one_wrong_password 203.0.113.200"
  expect "it used less than 400 MB" "less" "$h memory_peak"
}

part_back() {
  echo "Comes back"
  expect "after a kill, within 30 seconds" "back" "$h systemctl kill -s KILL sona; came_back 30"
  expect "still logged in" '"a"' "$h lessons"
  expect "after too much memory" "back" "$h eat_memory; came_back 30"
  expect "after three kills in a row" "back" "$h for i in \$(seq 3); do systemctl kill -s KILL sona; sleep 5.2; done; came_back 30"
  echo "The server starts again"
  box_run "$h login; touch -d '2 days ago' /var/lib/systemd/timers/stamp-sona-backup.timer; ls /var/backups/sona | wc -l > /root/backups-before" >/dev/null
  pod restart -t 20 "$box" >/dev/null
  expect "Sona starts by itself" "back" "$h came_back 60"
  expect "still logged in" '"a"' "$h lessons"
  expect "the missed backup is made" "more" 'for i in $(seq 30); do [ "$(ls /var/backups/sona | wc -l)" -gt "$(cat /root/backups-before)" ] && echo more && break; sleep 1; done'
}

part_backups() {
  echo "Backups"
  expect "now" "Saved sona-" 'sona-admin backup'
  expect "only Sona and the backup user can read it" "640 sona sona-backup" 'stat -c "%a %U %G" /var/backups/sona/*.tar.gz'
  expect "the time is 03:30 every night" "03:30:00" 'systemctl show -P TimersCalendar sona-backup.timer'
  expect "the timer makes one" "new backup" "$h timer_backup"
  expect "a full disk keeps the old backup, and Sona runs" "kept" "$h full_disk"
  echo "Backup key"
  expect "add" "nothing else" 'sona-admin backup-key add < /root/backup_key.pub'
  mkdir -p "$work/config" "$work/folder"
  cp "$work/backup_key" "$work/config/backup_key"
  printf 'SONA_BACKUP_SERVER="ssh://sona-backup@127.0.0.1:2299"\nSONA_BACKUP_FOLDER="%s"\n' "$work/folder" > "$work/config/backup.env"
  ssh-keyscan -p 2299 127.0.0.1 > "$work/config/known_hosts" 2>/dev/null
  out=$(SONA_BACKUP_CONFIG="$work/config" /bin/bash scripts/mac-backup.sh 2>&1)
  if grep -q "Saved sona-" <<< "$out"; then pass "the Mac gets the backup"; else fail "the Mac gets the backup" "$out"; fi
  if node apps/server/dist/backup-command.js open "$work"/folder/sona-*.tar.gz "$work/restored" | grep -q "1 lessons"; then pass "and can open it"; else fail "and can open it"; fi
  key_ssh() { ssh -F /dev/null -i "$work/backup_key" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o "UserKnownHostsFile=$work/config/known_hosts" -p 2299 "$@" 2>&1; }
  refused() { # name, text, output
    if grep -qiE "$2" <<< "$3"; then pass "$1"; else fail "$1" "$3"; fi
  }
  refused "no other command" "can only read backups" "$(key_ssh sona-backup@127.0.0.1 'cat /etc/passwd' < /dev/null)"
  refused "no trick after the word" "can only read backups" "$(key_ssh sona-backup@127.0.0.1 'newest; id' < /dev/null)"
  refused "no shell" "can only read backups" "$(key_ssh sona-backup@127.0.0.1 <<< id)"
  refused "no terminal" "PTY allocation request failed" "$(key_ssh -tt sona-backup@127.0.0.1 < /dev/null)"
  refused "no tunnel" "prohibited|refused|failed" "$(key_ssh -W 127.0.0.1:5003 sona-backup@127.0.0.1 < /dev/null)"
  refused "no file copy" "only read backups|closed|failed" "$(scp -F /dev/null -i "$work/backup_key" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes -o "UserKnownHostsFile=$work/config/known_hosts" -P 2299 sona-backup@127.0.0.1:/etc/hostname "$work/x" 2>&1)"
  refused "no login as another user" "denied" "$(key_ssh root@127.0.0.1 newest < /dev/null)"
  echo "The old clips in the new voice, with a voice service that never answers"
  box_run 'echo "127.0.0.1 southeastasia.tts.speech.microsoft.com" >> /etc/hosts; sona-admin renew-clips > /root/renew 2>&1; echo "exit $?" >> /root/renew' >/dev/null
  expect "it finds the old clip" "1 sentences have an old clip" 'cat /root/renew'
  expect "it can read the key, and says why it stops" "The voice service does not answer" 'cat /root/renew'
  expect "it says that not everything is done" "exit 1" 'cat /root/renew'
  expect "a copy from before is kept, and is not a nightly one" "before-slow-voice.tar.gz" 'ls /var/backups/sona'
  expect "a second run keeps that copy" "same" 'cd /var/backups/sona; stat -c "%i %Y" before-* > /root/kept; sona-admin renew-clips >/dev/null 2>&1; stat -c "%i %Y" before-* | cmp - /root/kept && echo same'
  expect "Sona runs, and the old clip still plays" "/audio/one.mp3" "$h login; call reading/ensureBlockAudio '{\"input\":\"a:1\"}'"
  echo "Undo"
  expect "publish" "goes to Sona" 'sona-admin publish'
  expect "status" "public address: Sona" 'sona-admin status'
  expect "undo" "Sona is gone" 'sona-admin undo'
  expect "coming soon is back" "coming soon" 'curl -s -H "Host: sona.test" http://127.0.0.1/'
  expect "the other site did not change" "other site" 'curl -s -H "Host: other.test" http://127.0.0.1/'
  expect "data, backups and settings are still there" "all" 'test -f /var/lib/sona/sona.db && ls /var/backups/sona/*.tar.gz >/dev/null && test -f /etc/sona/sona.env && echo all'
  expect "nothing of Sona runs" "nothing" 'systemctl list-units --all --no-legend "sona*" | grep . || echo nothing'
}

part_updates() {
  echo "Updates"
  expect "a version that does not start" "Nothing was changed" "$(install broken)"
  expect "a version that only fails when it is live" "The version from before runs again" "$(install only-in-try)"
  expect "a version without a way back" "cannot read the data after" "$(install one-way)"
  expect "still the first version, and logged in" '"a"' "$h readlink /opt/sona/current | grep -q one && lessons"
  expect "a good new version" "runs" "$(install two)"
  expect "going back takes less than a minute and keeps a new word" "kept" "$h known_word; SECONDS=0; sona-admin rollback; echo \"\$SECONDS seconds\" >&2; [ \$SECONDS -lt 60 ] && readlink /opt/sona/current | grep -q one && has_known_word"
  expect "and forward again" "is back" 'sona-admin rollback'
  expect "three more versions, three stay" "3" "$(install three) >/dev/null; $(install four) >/dev/null; ls /opt/sona/releases | wc -l"
  expect "nothing is left over" "clean" 'ls -A /var/lib/sona /opt/sona/releases | grep -E "^\.(try|new|load)" || echo clean'
  expect "other data can replace it, the old stays" "replaced-" "sona-admin load-data /root/data.tar.gz $(sum "$work/data.tar.gz") --replace && ls /var/lib/sona"
}

remove_boxes
pod run -d --name "$box" --privileged --systemd=always sona-test-server >/dev/null || exit 1
for name in one two broken only-in-try one-way three four data; do pod cp "$work/$name.tar.gz" "$box:/root/"; done
pod cp "$work/backup_key.pub" "$box:/root/"
pod cp tests/container/helpers.sh "$box:/root/"
box_run 'mkdir /root/first && tar -xzf /root/one.tar.gz -C /root/first ./deploy'
box_run 'for i in $(seq 40); do systemctl is-active -q nginx ssh && break; sleep 0.5; done; ls -laR /etc/nginx > /root/nginx-before'
h='. /root/helpers.sh;'

{
  echo "First setup"
  expect "a false checksum is refused" "checksum is another one" "bash /root/first/deploy/server.sh install /root/one.tar.gz $(sum "$work/two.tar.gz")"
  expect "setup" "is set up" 'bash /root/first/deploy/server.sh setup sona.test'
  expect "first version, before there is a password" "It does not run yet" "$(install one)"
  expect "setup again" "is set up" 'sona-admin setup sona.test'
  expect "the data needs a password first" "First set the password" "sona-admin load-data /root/data.tar.gz $(sum "$work/data.tar.gz")"
  expect "other text than keys is refused" "Nothing was changed" "echo 'SONA_PUBLIC_URL=\"https://evil.test\"' | sona-admin add-keys"
  expect "the keys are saved" "Saved 2 API keys" "printf 'AZURE_SPEECH_KEY=\"pretend\"\nANTHROPIC_API_KEY=\"sk-ant-pretend_1\"\n' | sona-admin add-keys"
  expect "the password needs a terminal" "Run this in a terminal" 'echo x | sona-admin password'
  expect "the password is not shown" "hidden" "$h set_password > /root/password-screen; grep -q 'Saved in' /root/password-screen && ! grep -q pretend /root/password-screen && echo hidden || cat /root/password-screen"
  expect "the settings file is for root and Sona only" "640 root sona" 'stat -c "%a %U %G" /etc/sona/sona.env'
  expect "the settings file has four lines, keys kept" "4" 'grep -cE "^(SONA_PUBLIC_URL|SONA_PASSWORD_HASH|AZURE_SPEECH_KEY|ANTHROPIC_API_KEY)=" /etc/sona/sona.env'
  expect "only a key can be taken out" "Say which key" "sona-admin remove-key SONA_PASSWORD_HASH"
  expect "a key that is not there is said" "Nothing was changed" "sona-admin remove-key OLD_API_KEY"
  expect "an old key is taken out, the rest stays" "Removed OLD_API_KEY.|4|640 root sona" "echo 'OLD_API_KEY=\"pretend\"' >> /etc/sona/sona.env; sona-admin remove-key OLD_API_KEY | paste -sd '|' | tr -d '\n'; echo \"|\$(grep -c = /etc/sona/sona.env)|\$(stat -c '%a %U %G' /etc/sona/sona.env)\""
  expect "the data is loaded and Sona starts" "Sona runs with this data" "sona-admin load-data /root/data.tar.gz $(sum "$work/data.tar.gz")"
  expect "data is not replaced by accident" "Use --replace" "sona-admin load-data /root/data.tar.gz $(sum "$work/data.tar.gz")"
  expect "logged in, the lesson is there" '"a"' "$h login; lessons"
} | tee "$work/first.log"
if grep -q "^  WRONG" "$work/first.log"; then
  echo "Stopped: without the first setup, the rest says nothing."
  exit 1
fi

pod stop -t 20 "$box" >/dev/null
pod commit -q "$box" sona-test-ready >/dev/null || exit 1
for part in $parts; do
  (
    box=sona-test-$part
    port=()
    [ "$part" = backups ] && port=(-p 127.0.0.1:2299:22)
    pod run -d --name "$box" --privileged --systemd=always ${port[@]+"${port[@]}"} sona-test-ready >/dev/null
    box_run "$h came_back 60; login" >/dev/null
    "part_$part"
  ) > "$work/$part.log" 2>&1 &
done
wait

for part in $parts; do cat "$work/$part.log"; done
echo
count=$(cat "$work"/*.log | grep -c "^  ok")
failed=$(cat "$work"/*.log | grep -c "^  WRONG")
echo "$count ok, $failed wrong"
[ "$failed" = 0 ]
