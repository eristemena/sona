#!/bin/bash
# Copies the newest Sona backup from the server to a folder on this Mac, for
# example in Google Drive. macOS runs it every hour, also after sleep.
#
#   scripts/mac-backup.sh install     make the key and start the hourly job
#   scripts/mac-backup.sh uninstall   stop the job. Backups and key stay
#   scripts/mac-backup.sh             run once
#
# ~/.config/sona/backup.env has the real names:
#   SONA_BACKUP_SERVER="sona-backup@server.example.com"
#   SONA_BACKUP_FOLDER="/path/to/a/folder"
# ~/.config/sona/known_hosts has the public key of the server, so the job never
# talks to another one.
set -uo pipefail

config_dir="${SONA_BACKUP_CONFIG:-$HOME/.config/sona}"
key="$config_dir/backup_key"
state="$config_dir/backup-message-day"
label=dev.sona.backup
home_dir="$HOME/Library/Application Support/sona-backup"
plist="$HOME/Library/LaunchAgents/$label.plist"
name_pattern='^sona-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{6}\.tar\.gz$'
keep=14
max_age_seconds=$((2 * 24 * 60 * 60))

# A window, because a Focus mode hides notifications. It closes after 50 minutes,
# and the next run shows it again, until the owner clicks OK. Then not again that day.
tell() {
  echo "$1" >&2
  local today
  today=$(date +%F)
  [ "$(cat "$state" 2>/dev/null)" = "$today" ] && return
  if [ "$(osascript -e 'on run argv' \
    -e 'gave up of (display alert "Sona backup" message (item 1 of argv) as warning giving up after 3000)' \
    -e 'end run' "$1" 2>/dev/null)" = false ]; then
    echo "$today" > "$state"
  fi
}

ask_server() {
  ssh -n -F /dev/null -T -i "$key" -o IdentitiesOnly=yes -o IdentityAgent=none -o BatchMode=yes \
    -o StrictHostKeyChecking=yes -o "UserKnownHostsFile=$config_dir/known_hosts" -o ConnectTimeout=20 -o ServerAliveInterval=15 \
    "$SONA_BACKUP_SERVER" "$1"
}

newest_here() {
  ls "$SONA_BACKUP_FOLDER" 2>/dev/null | grep -E "$name_pattern" | sort | tail -n 1
}

# Gets the newest backup when it is not here yet.
fetch() {
  local answer name size sum part
  answer=$(ask_server newest) || return 1
  read -r name size sum <<< "$answer"
  [[ "$name" =~ $name_pattern && "$sum" =~ ^[0-9a-f]{64}$ ]] || return 1
  [ -f "$SONA_BACKUP_FOLDER/$name" ] && return 0

  part=$(mktemp "${TMPDIR:-/tmp}/sona-backup.XXXXXX") || return 1
  if ask_server get > "$part" &&
    [ "$(stat -f %z "$part")" = "$size" ] &&
    [ "$(shasum -a 256 "$part" | cut -d ' ' -f 1)" = "$sum" ] &&
    cp "$part" "$SONA_BACKUP_FOLDER/$name.part" &&
    mv "$SONA_BACKUP_FOLDER/$name.part" "$SONA_BACKUP_FOLDER/$name"; then
    rm -f "${part:?}"
    echo "Saved $name"
  else
    rm -f "${part:?}" "${SONA_BACKUP_FOLDER:?}/${name:?}.part"
    return 1
  fi

  # Only after a good new one.
  ls "$SONA_BACKUP_FOLDER" | grep -E "$name_pattern" | sort -r | tail -n "+$((keep + 1))" |
    while read -r old; do rm -f "${SONA_BACKUP_FOLDER:?}/${old:?}"; done
}

run_once() {
  # shellcheck disable=SC1091
  . "$config_dir/backup.env" || exit 1
  mkdir -p "${SONA_BACKUP_FOLDER:?}"
  fetch || echo "Could not get the newest backup now." >&2

  local newest made
  newest=$(newest_here)
  if [ -z "$newest" ]; then
    tell "There is no Sona backup on this Mac yet."
    exit 1
  fi
  made=$(date -j -f "sona-%Y-%m-%d-%H%M%S.tar.gz" "$newest" +%s)
  if [ $(($(date +%s) - made)) -gt "$max_age_seconds" ]; then
    tell "The newest Sona backup is more than 2 days old: ${newest:5:10}."
    exit 1
  fi
  case "$SONA_BACKUP_FOLDER" in
    *GoogleDrive*)
      if ! pgrep -x "Google Drive" >/dev/null; then
        tell "Google Drive is not running, so the Sona backup is only on this Mac."
        exit 1
      fi
      ;;
  esac
}

install_job() {
  mkdir -p "$home_dir" "$config_dir" "$(dirname "$plist")"
  [ -f "$config_dir/backup.env" ] || { echo "First write $config_dir/backup.env" >&2; exit 1; }
  # No pass phrase, because nobody is there to type it. It can only read backups.
  [ -f "$key" ] || ssh-keygen -q -t ed25519 -N "" -C "sona backup" -f "$key"
  # A copy, so the job also works when the disk with the project is not there.
  cp "$0" "$home_dir/mac-backup.sh"
  cat > "$plist" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>$label</string>
  <key>ProgramArguments</key><array><string>/bin/bash</string><string>$home_dir/mac-backup.sh</string></array>
  <key>StartInterval</key><integer>3600</integer>
  <key>RunAtLoad</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>$home_dir/last-run.log</string>
  <key>StandardErrorPath</key><string>$home_dir/last-run.log</string>
</dict></plist>
PLIST
  launchctl bootout "gui/$(id -u)/$label" 2>/dev/null
  launchctl bootstrap "gui/$(id -u)" "$plist" && echo "The hourly job runs."
}

case "${1:-}" in
  "") run_once ;;
  install) install_job ;;
  uninstall)
    launchctl bootout "gui/$(id -u)/$label" 2>/dev/null
    rm -f "${plist:?}"
    echo "The hourly job is gone. The backups and the key are still there."
    ;;
  *)
    echo "Use: mac-backup.sh [install|uninstall]" >&2
    exit 1
    ;;
esac
