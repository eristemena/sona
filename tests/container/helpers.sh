# Small helpers inside the pretend server.
sona=http://127.0.0.1:5003
jar=/root/cookies
json='content-type: application/json'
password=a-long-pretend-password

own_address() { ip -4 -o addr show scope global | awk '{ print $4 }' | cut -d / -f 1 | head -n 1; }
gateway() { ip route | awk '/default/ { print $3 }'; }

set_password() {
  (sleep 3; for line in "$password" "$password" "" ""; do echo "$line"; sleep 1; done) |
    script -qec "stty -echo; sona-admin password" /dev/null
}

login() { curl -s -c "$jar" -H "$json" -d "{\"password\":\"$password\"}" "$sona/api/login"; }
call() { curl -s -b "$jar" -H "$json" -d "$2" "$sona/api/$1"; }
lessons() { call content/listLibraryItems '{}'; }

wrong() { # visitor, two addresses the visitor invents
  curl -s -o /dev/null -w '%{http_code}\n' -H 'Host: sona.test' -H "$json" -H "CF-Connecting-IP: $1" \
    -H "X-Real-IP: $2" -H "X-Forwarded-For: $2" -d '{"password":"wrong"}' http://127.0.0.1/api/login
}
wrong_passwords() { for i in $(seq 12); do wrong "$1" "198.51.100.$i"; done; }
one_wrong_password() { wrong "$1" 198.51.100.99; }

# nginx goes on with the old site for a moment after a reload.
new_site_answers() {
  local i
  for i in $(seq 50); do
    curl -s -H 'Host: sona.test' http://127.0.0.1/login | grep -q "Sona - Log in" && return 0
    sleep 0.2
  done
  return 1
}

# One wrong password from each visitor, all at the same moment.
attack() { # first visitor, last visitor
  local i
  (sleep 0.5; lessons > /root/while-attack) &
  for i in $(seq "$1" "$2"); do wrong "203.0.113.$i" "198.51.100.$i" & done | sort | uniq -c | sed 's/^ *//'
  wait
}
same_process() {
  [ "$(main_pid)" = "$(cat /root/pid)" ] && [ "$(systemctl show -P NRestarts sona.service)" = 0 ] && echo same ||
    journalctl -u sona -o cat -n 5
}
memory_peak() {
  local peak=$(($(cat /sys/fs/cgroup/system.slice/sona.service/memory.peak) / 1048576))
  echo "$peak MB"
  [ "$peak" -lt 400 ] && echo less
}

main_pid() { systemctl show -P MainPID sona.service; }
# As Sona's user, in what the service can see.
inside() { nsenter -t "$(main_pid)" -m -- setpriv --reuid sona --regid sona --clear-groups "$@"; }
# From the group of the service, so its network rules count.
reach() {
  (
    echo "$BASHPID" > /sys/fs/cgroup/system.slice/sona.service/cgroup.procs
    # A closed port answers "refused" at once. A blocked address never answers.
    curl -s -o /dev/null -m 4 "http://$1/"
    case $? in 0 | 7 | 52) echo reached ;; *) echo blocked ;; esac
  )
}
# How many new connections ask for smaller packets.
small_packets() {
  local user count
  for user in sona root; do
    nft "table inet look { chain out { type filter hook postrouting priority 0; tcp flags & (syn | ack) == syn tcp option maxseg size 1360 counter; }; }"
    setpriv --reuid "$user" --regid "$user" --clear-groups curl -s -o /dev/null -m 5 http://1.1.1.1/
    count=$(nft list table inet look | sed -nE 's/.*packets ([0-9]+).*/\1/p')
    nft delete table inet look
    echo -n "$user $count "
  done
  echo
}
eat_memory() {
  (
    echo "$BASHPID" > /sys/fs/cgroup/system.slice/sona.service/cgroup.procs
    /opt/node/v26*/bin/node --max-old-space-size=4000 -e 'const all=[]; for(;;) all.push(Buffer.alloc(2e7, 1))'
  ) >/dev/null 2>&1
}
came_back() {
  for _ in $(seq "$1"); do
    sleep 1
    curl -fs -o /dev/null -m 1 "$sona/login" && echo back && return
  done
}

timer_backup() {
  local before
  before=$(ls /var/backups/sona | wc -l)
  mkdir -p /run/systemd/system/sona-backup.timer.d
  printf '[Timer]\nOnCalendar=\nOnCalendar=*:*:0/4\nAccuracySec=1s\n' > /run/systemd/system/sona-backup.timer.d/test.conf
  systemctl daemon-reload && systemctl restart sona-backup.timer
  sleep 9
  rm -r /run/systemd/system/sona-backup.timer.d
  systemctl daemon-reload && systemctl restart sona-backup.timer
  [ "$(ls /var/backups/sona | wc -l)" -gt "$before" ] && echo "new backup"
}

full_disk() {
  local old
  mount -t tmpfs -o "size=16k,mode=2750,uid=$(id -u sona),gid=$(id -g sona-backup)" none /var/backups/sona
  old=/var/backups/sona/sona-2020-01-01-033000.tar.gz
  echo old > "$old"
  sona-admin backup
  if [ -f "$old" ] && [ "$(ls -A /var/backups/sona)" = "$(basename "$old")" ] && curl -fs -o /dev/null "$sona/login"; then
    echo kept
  fi
  umount /var/backups/sona
}

known_word() {
  call review/markKnownWord '{"input":{"canonicalForm":"새말","surface":"새말","source":"manual"}}'
}
has_known_word() {
  call reading/getWordStudyStatus '{"input":{"canonicalForm":"새말","surface":"새말"}}' | grep -q '"known-word"' && echo kept
}
