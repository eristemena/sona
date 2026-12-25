#!/bin/sh
# The only thing the backup key can run. It reads backups and nothing else.
#   newest   gives name, size and SHA-256 of the newest backup
#   get      gives that file
set -eu
cd /var/backups/sona

newest=$(ls | grep -E '^sona-[0-9]{4}-[0-9]{2}-[0-9]{2}-[0-9]{6}\.tar\.gz$' | sort | tail -n 1)
if [ -z "$newest" ]; then
  echo "There is no backup yet." >&2
  exit 1
fi

case "${SSH_ORIGINAL_COMMAND:-}" in
  newest) echo "$newest $(stat -c %s "$newest") $(sha256sum "$newest" | cut -d ' ' -f 1)" ;;
  get) cat "$newest" ;;
  *)
    echo "This key can only read backups." >&2
    exit 1
    ;;
esac
