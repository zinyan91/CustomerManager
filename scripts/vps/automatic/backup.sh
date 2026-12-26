#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /var/lib/felix-backup
stamp=$(date -u +%Y%m%dT%H%M%SZ)
trap 'rm -f -- "$stamp.tar.gz" "$stamp.part"' EXIT
for project in crm felix; do
  if [[ "$project" == felix ]]; then bash /opt/felix-backup/offline.sh; fi
  file="$project-$stamp.age"
  bash /srv/felix-stage/source/scripts/vps/snapshot.sh "$project" > "$stamp.tar.gz"
  gzip -t "$stamp.tar.gz"
  age -R /etc/felix-backup/recipient -o "$stamp.part" "$stamp.tar.gz"
  rm -f -- "$stamp.tar.gz"
  test -s "$stamp.part"
  IFS= read -r header < "$stamp.part"
  [[ "$header" == 'age-encryption.org/v1' ]]
  mv "$stamp.part" "$file"
  echo "$file verified"
done
systemctl start --no-block felix-upload.service
