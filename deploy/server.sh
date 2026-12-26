#!/bin/bash
# Everything Sona needs on a server with Ubuntu, systemd and nginx. After
# `setup` it is also there as `sona-admin`. Without a command it shows a list.
set -euo pipefail

root=/opt/sona
releases=$root/releases
data=/var/lib/sona
backups=/var/backups/sona
env_file=/etc/sona/sona.env
units=/etc/systemd/system
backup_home=/var/lib/sona-backup
admin=/usr/local/sbin/sona-admin
keep_releases=3
here=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

say() { echo "$*"; }
stop() {
  echo "$*" >&2
  exit 1
}

usage() {
  cat <<'TEXT'
Use: sona-admin <command>
  setup <public name>              services, folders and the backup user. Can run again
  add-keys                         reads API keys from standard input
  remove-key <name>                takes one key out, for example an old one
  password                         asks for the password, hidden
  install <archive> <sha256>       tries a new version on a copy of the data, then uses it
  rollback                         the previous version comes back. The data stays
  load-data <archive> <sha256> [--replace]
                                   puts study data or a backup in place
  backup                           makes a backup now
  renew-clips                      makes the clips of the old voice again. Can stop and start again
  backup-key add | remove          the key that may read backups. add reads it from standard input
  publish | unpublish              the public address goes to Sona, or back to what it was
  status
  undo                             takes setup back. The data, the backups and the keys stay
TEXT
}

find_node() {
  local found
  found=$(ls -d /opt/node/v26.*/bin/node 2>/dev/null | sort -V | tail -n 1)
  "$found" --version >/dev/null || stop "Node 26 is missing in /opt/node, or it does not start."
  echo "$found"
}

public_name() { sed -nE 's#^SONA_PUBLIC_URL="https://([^"/]+)"$#\1#p' "$env_file" 2>/dev/null; }
has_password() { grep -q '^SONA_PASSWORD_HASH="..*"$' "$env_file" 2>/dev/null; }
has_data() { [ -f "$data/sona.db" ]; }
is_live() { systemctl is-enabled --quiet sona.service 2>/dev/null; }

# Runs a program of a release as Sona's user, without a network, on some folders.
as_sona() {
  local writable=$1
  shift
  systemd-run --quiet --wait --collect --pipe \
    -p User=sona -p Group=sona -p UMask=0077 -p PrivateNetwork=yes -p PrivateTmp=yes \
    -p ProtectSystem=strict -p ProtectHome=yes -p NoNewPrivileges=yes -p MemoryMax=512M \
    -p InaccessiblePaths=-/etc/sona -p ReadWritePaths="$writable" \
    -- "$@"
}

check_sum() {
  [ -f "$1" ] || stop "There is no file $1"
  echo "$2  $1" | sha256sum --check --status || stop "The file is not complete: the checksum is another one."
}

# The services and this script, from the folder of a release.
place_files() {
  local from=$1 file address node
  node=$(find_node)
  [ -f "$from/sona.service" ] || stop "First install a version."
  for file in sona.service sona-backup.service sona-backup.timer; do
    sed "s#@NODE@#$node#" "$from/$file" > "$units/$file"
    chmod 644 "$units/$file"
  done

  # An article import must not reach other programs on this server.
  mkdir -p "$units/sona.service.d"
  {
    echo "[Service]"
    ip -o addr show scope global | awk '{ print $4 }' | cut -d / -f 1 |
      while read -r address; do echo "IPAddressDeny=$address"; done
  } > "$units/sona.service.d/own-addresses.conf"

  install -d -m 755 "$root/bin"
  install -m 755 "$from/send-backup.sh" "$root/bin/send-backup.sh"
  install -m 700 "$from/server.sh" "$admin.new"
  mv "$admin.new" "$admin"
  systemctl daemon-reload
}

healthy() {
  local try
  for try in $(seq 60); do
    if systemctl is-active --quiet sona.service &&
      curl -fs -o /dev/null -m 2 http://127.0.0.1:5003/login; then
      return 0
    fi
    sleep 0.5
  done
  return 1
}

restart_sona() {
  systemctl restart sona.service && healthy
}

point() { # link, release folder
  ln -sfn "$2" "$1.new"
  mv -T "$1.new" "$1"
}

setup() {
  local name=${1:-$(public_name)} from=$here
  [[ "$name" =~ ^[a-z0-9-]+(\.[a-z0-9-]+)+$ ]] || stop "Give the public name, like: setup sona.example.com"

  id sona >/dev/null 2>&1 ||
    useradd --system --user-group --home-dir "$data" --no-create-home --shell /usr/sbin/nologin sona
  id sona-backup >/dev/null 2>&1 ||
    useradd --system --user-group --home-dir "$backup_home" --no-create-home --shell /bin/sh sona-backup
  install -d -m 755 -o root -g root "$root" "$releases" "$backup_home" "$backup_home/.ssh"
  install -d -m 750 -o root -g sona /etc/sona
  install -d -m 750 -o sona -g sona "$data"
  # New backups get the group of this folder, so the backup user can read them.
  install -d -m 2750 -o sona -g sona-backup "$backups"

  if [ ! -f "$env_file" ]; then
    install -m 640 -o root -g sona /dev/null "$env_file"
  fi
  if [ "$(public_name)" != "$name" ]; then
    set_values "$(printf 'SONA_PUBLIC_URL="https://%s"' "$name")"
  fi
  # As `sona-admin` it is alone. Then the files of the version of now are used.
  [ -f "$from/sona.service" ] || from=$root/current/deploy
  place_files "$from"
  say "Sona is set up for $name. This did not start Sona or change the public address."
}

# Adds or changes lines in the settings file. The values are never shown.
set_values() {
  local new=$1 names
  names=$(echo "$new" | cut -d = -f 1 | paste -sd '|')
  install -m 640 -o root -g sona /dev/null "$env_file.new"
  {
    grep -vE "^($names)=" "$env_file" || true
    echo "$new"
  } > "$env_file.new"
  mv "$env_file.new" "$env_file"
}

add_keys() {
  local lines
  [ -f "$env_file" ] || stop "First run: sona-admin setup"
  lines=$(cat)
  [ -n "$lines" ] || stop "No key came in."
  if echo "$lines" | grep -qvE '^(AZURE_SPEECH_KEY|ANTHROPIC_API_KEY)="[A-Za-z0-9_-]+"$'; then
    stop "Something else than API keys came in. Nothing was changed."
  fi
  set_values "$lines"
  say "Saved $(echo "$lines" | wc -l) API keys."
  if is_live; then restart_sona && say "Sona started again."; fi
}

remove_key() {
  local name=${1:-}
  [[ "$name" =~ ^[A-Z_]+_KEY$ ]] || stop "Say which key, like remove-key AZURE_SPEECH_KEY"
  grep -q "^$name=" "$env_file" || stop "There is no $name. Nothing was changed."
  install -m 640 -o root -g sona /dev/null "$env_file.new"
  grep -v "^$name=" "$env_file" > "$env_file.new" || true
  mv "$env_file.new" "$env_file"
  say "Removed $name."
  if is_live; then restart_sona && say "Sona started again."; fi
}

password() {
  [ -t 0 ] || stop "Run this in a terminal, so nobody sees what you type."
  [ -e "$root/current" ] || stop "First install a version."
  # Without a data folder, so an administrator never leaves files in Sona's data.
  SONA_ENV_FILE=$env_file SONA_DATA_DIR=/nonexistent \
    "$(find_node)" "$root/current/apps/server/dist/setup-command.js"
  if is_live; then
    restart_sona || stop "Sona does not start. Look at: journalctl -u sona"
    say "Sona started again."
  else
    say "Sona does not run yet. It starts when the study data is loaded."
  fi
}

backup() {
  has_data || stop "There is no study data yet."
  [ -e "$root/current" ] || stop "First install a version."
  systemctl start sona-backup.service || stop "The backup failed. Look at: journalctl -u sona-backup"
  say "Saved $(newest_backup)"
}

newest_backup() {
  find "$backups" -maxdepth 1 -name 'sona-*.tar.gz' -printf '%f\n' 2>/dev/null | sort | tail -n 1
}

renew_clips() {
  local kept=$backups/before-slow-voice.tar.gz unit=sona-renew-clips
  is_live || stop "Sona does not run."
  # The nightly backup never removes this name. A second run keeps the first copy.
  if [ ! -f "$kept" ]; then
    backup
    cp -p "$backups/$(newest_backup)" "$kept.new"
    mv "$kept.new" "$kept"
  fi
  say "Everything from before is kept in $kept"

  # Like Sona itself: with a network, and with the settings file to read the key.
  trap 'systemctl stop "$unit.service" 2>/dev/null || true; stop "Stopped. Run this again to go on."' INT TERM HUP
  systemd-run --quiet --wait --collect --pipe --unit="$unit" \
    -p User=sona -p Group=sona -p UMask=0077 -p PrivateTmp=yes \
    -p ProtectSystem=strict -p ProtectHome=yes -p NoNewPrivileges=yes -p MemoryMax=256M \
    -p ReadWritePaths="$data" \
    -- /usr/bin/env NODE_ENV=production SONA_DATA_DIR="$data" SONA_ENV_FILE="$env_file" \
    "$(find_node)" "$(readlink -f "$root/current")/apps/server/dist/renew-clips-command.js" ||
    stop "Not everything is done. The old clips still play."
}

install_version() {
  local archive=${1:-} sum=${2:-} name release try before="" before_previous=""
  check_sum "$archive" "$sum"
  [ -d "$releases" ] || stop "First run: setup"

  # Left over from an install that was stopped halfway.
  find "$releases" -maxdepth 1 -name '.new.*' -exec rm -rf {} +
  find "$data" -maxdepth 1 -name '.try.*' -exec rm -rf {} +
  release=$(mktemp -d "$releases/.new.XXXXXX")
  tar -xzf "$archive" -C "$release" --no-same-owner --no-same-permissions
  chmod -R u=rwX,go=rX "$release"
  name=$(cat "$release/release.txt")
  [[ "$name" =~ ^[0-9]{8}-[0-9]{6}-[a-z0-9-]+$ ]] || stop "This is not a Sona version."
  [ ! -e "$releases/$name" ] || stop "Version $name is here already."
  mv "$release" "$releases/$name"
  release=$releases/$name

  [ -L "$root/current" ] && before=$(readlink "$root/current")
  [ -L "$root/previous" ] && before_previous=$(readlink "$root/previous")

  # Try it on a copy, and then the version of now on the same copy. If that
  # does not work, there would be no way back.
  if has_data && [ -n "$before" ]; then
    backup
  fi
  try=$(mktemp -d "$data/.try.XXXXXX")
  chown sona:sona "$try"
  if has_data; then
    as_sona "$data" /usr/bin/env SONA_DATA_DIR="$data" "$(find_node)" \
      "$release/apps/server/dist/backup-command.js" create "$try" >/dev/null &&
      as_sona "$try" "$(find_node)" "$release/apps/server/dist/backup-command.js" \
        open "$(ls "$try"/sona-*.tar.gz)" "$try/data" >/dev/null ||
      give_up "$release" "$try" "The copy for the try did not work."
  else
    install -d -m 700 -o sona -g sona "$try/data"
  fi
  say "Trying $name on a copy of the data"
  as_sona "$try" "$(find_node)" "$release/deploy/try-release.mjs" "$release" "$try/data" ||
    give_up "$release" "$try" "The new version does not work. Nothing was changed."
  if [ -n "$before" ]; then
    say "Trying the version of now on the same copy, for the way back"
    as_sona "$try" "$(find_node)" "$release/deploy/try-release.mjs" "$before" "$try/data" ||
      give_up "$release" "$try" "The version of now cannot read the data after the new one. Nothing was changed."
  fi
  rm -rf "${try:?}"

  [ -n "$before" ] && point "$root/previous" "$before"
  point "$root/current" "$release"
  place_files "$release/deploy"

  if is_live && ! restart_sona; then
    point "$root/current" "$before"
    if [ -n "$before_previous" ]; then
      point "$root/previous" "$before_previous"
    else
      rm -f "$root/previous"
    fi
    place_files "$before/deploy"
    restart_sona || stop "The new version did not start, and the old one does not start now. Look at: journalctl -u sona"
    rm -rf "${release:?}"
    stop "The new version did not start. The version from before runs again."
  fi

  clean_releases
  if is_live; then say "Version $name runs."; else say "Version $name is ready. It does not run yet."; fi
}

give_up() { # release, try folder, reason
  rm -rf "${1:?}" "${2:?}"
  stop "$3"
}

# Keeps the newest ones, and always the two that are in use.
clean_releases() {
  local name
  find "$releases" -mindepth 1 -maxdepth 1 -type d -printf '%f\n' | sort -r |
    tail -n "+$((keep_releases + 1))" | while read -r name; do
      case "$releases/$name" in
        "$(readlink "$root/current")" | "$(readlink "$root/previous" || true)") ;;
        *) rm -rf "${releases:?}/${name:?}" ;;
      esac
    done
}

rollback() {
  local now before
  [ -L "$root/previous" ] || stop "There is no previous version."
  now=$(readlink "$root/current")
  before=$(readlink "$root/previous")
  point "$root/current" "$before"
  point "$root/previous" "$now"
  place_files "$before/deploy"
  if is_live && ! restart_sona; then
    point "$root/current" "$now"
    point "$root/previous" "$before"
    place_files "$now/deploy"
    restart_sona || true
    stop "The previous version does not start. The version of now stays."
  fi
  say "Version $(basename "$before") is back. The data did not change."
}

load_data() {
  local archive=${1:-} sum=${2:-} replace=${3:-} work old name
  check_sum "$archive" "$sum"
  [ -e "$root/current" ] || stop "First install a version."
  has_password || stop "First set the password: sona-admin password"
  if has_data && [ "$replace" != --replace ]; then
    stop "There is study data already. Use --replace to put it aside and use the new data."
  fi

  work=$(mktemp -d "$data/.load.XXXXXX")
  install -m 600 -o sona -g sona "$archive" "$work/data.tar.gz"
  chown sona:sona "$work"
  if ! as_sona "$work" "$(find_node)" "$root/current/apps/server/dist/backup-command.js" \
    open "$work/data.tar.gz" "$work/new"; then
    rm -rf "${work:?}"
    stop "Nothing was changed."
  fi

  if has_data; then
    if is_live; then backup; fi
    systemctl stop sona.service
    old=$data/replaced-$(date +%Y%m%d-%H%M%S)
    install -d -m 700 -o sona -g sona "$old"
    for name in sona.db sona.db-wal sona.db-shm audio; do
      if [ -e "$data/$name" ]; then mv "$data/$name" "$old/"; fi
    done
    say "The data from before is in $old"
  fi
  mv "$work/new/sona.db" "$work/new/audio" "$data/"
  rm -rf "${work:?}"

  systemctl enable --quiet sona.service sona-backup.timer
  systemctl start sona-backup.timer
  restart_sona || stop "Sona does not start. Look at: journalctl -u sona"
  say "Sona runs with this data. It starts by itself with the server, and makes a backup every night."
}

backup_key() {
  local key file=$backup_home/.ssh/authorized_keys
  case "${1:-}" in
    add)
      key=$(cat)
      [[ "$key" =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+(\ [A-Za-z0-9\ ._@-]*)?$ ]] || stop "This is not one public key."
      echo "restrict,command=\"$root/bin/send-backup.sh\" $key" > "$file"
      chmod 644 "$file"
      say "This key can read backups, and nothing else."
      ;;
    remove)
      rm -f "$file"
      say "The key is gone."
      ;;
    *) stop "Use: backup-key add | remove" ;;
  esac
}

# The site of nginx. Always its own check first, then a reload, never a restart.
site_file() { echo "/etc/nginx/sites-available/$(public_name).conf"; }

change_site() { # new file
  local site link kept
  site=$(site_file)
  link=/etc/nginx/sites-enabled/$(basename "$site")
  nginx -t -q || stop "nginx has another problem already. Nothing was changed."
  kept=$(mktemp)
  if [ -f "$site" ]; then cp "$site" "$kept"; fi
  install -m 644 "$1" "$site"
  [ -e "$link" ] || ln -s "$site" "$link"
  if ! nginx -t -q; then
    install -m 644 "$kept" "$site"
    rm -f "${kept:?}"
    stop "nginx refuses the new site. The old one is back, and nginx was not touched."
  fi
  rm -f "${kept:?}"
  systemctl reload nginx.service
}

publish() {
  local new
  healthy || stop "Sona does not run."
  [ -f "$(site_file)" ] || stop "First make a simple site for $(public_name) in nginx."
  if [ ! -f "$root/site-before.conf" ]; then
    install -m 644 "$(site_file)" "$root/site-before.conf"
  fi
  new=$(mktemp)
  sed "s#@NAME@#$(public_name)#" "$root/current/deploy/nginx.conf" > "$new"
  change_site "$new"
  rm -f "${new:?}"
  say "https://$(public_name) goes to Sona."
}

unpublish() {
  [ -f "$root/site-before.conf" ] || stop "The public address does not go to Sona."
  change_site "$root/site-before.conf"
  rm -f "$root/site-before.conf"
  say "https://$(public_name) shows what it showed before."
}

status() {
  local link
  for link in current previous; do
    say "$link: $(basename "$(readlink "$root/$link" || echo none)")"
  done
  say "service: $(systemctl is-active sona.service || true), starts with the server: $(systemctl is-enabled sona.service 2>/dev/null || true)"
  say "nightly backup: $(systemctl is-active sona-backup.timer || true), last result: $(systemctl show -P Result sona-backup.service)"
  say "newest backup: $(newest_backup)"
  say "public address: $([ -f "$root/site-before.conf" ] && echo Sona || echo "not Sona")"
}

undo() {
  if [ -f "$root/site-before.conf" ]; then unpublish; fi
  systemctl disable --quiet --now sona.service sona-backup.timer 2>/dev/null || true
  rm -f "$units/sona.service" "$units/sona-backup.service" "$units/sona-backup.timer"
  rm -f "$units/sona.service.d/own-addresses.conf"
  rmdir "$units/sona.service.d" 2>/dev/null || true
  systemctl daemon-reload
  systemctl reset-failed sona.service sona-backup.service 2>/dev/null || true
  rm -f "$root/current" "$root/previous"
  rm -rf "/opt/sona/releases" "/opt/sona/bin"
  if id sona-backup >/dev/null 2>&1; then userdel sona-backup; fi
  rm -rf "/var/lib/sona-backup"
  rm -f "$admin"
  say "Sona is gone. Still there: the data in $data, the backups in $backups, and the keys and password in $env_file."
}

[ "$(id -u)" = 0 ] || stop "Run this as administrator, with sudo."
command=${1:-}
shift || true
if [ "$command" != status ]; then
  # Never two of these at the same time.
  exec 9> /run/lock/sona-admin.lock
  flock -n 9 || stop "Another sona-admin is running."
fi

case "$command" in
  setup | password | backup | rollback | publish | unpublish | status | undo) "$command" "$@" ;;
  add-keys) add_keys ;;
  remove-key) remove_key "$@" ;;
  install) install_version "$@" ;;
  load-data) load_data "$@" ;;
  backup-key) backup_key "$@" ;;
  renew-clips) renew_clips ;;
  *)
    usage
    exit 1
    ;;
esac
