#!/usr/bin/env bash
set -euo pipefail
umask 077
base=/var/lib/felix-backup/offline
mkdir -p "$base"
work=$(mktemp -d "$base/.make.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
cd /srv/felix-stage/web-drill/app
docker inspect -f '{{.Config.Image}} {{.Image}}' fcc-web-drill felix-db felix-auth felix-rest felix-storage felix-imgproxy felix-envoy felix-pooler felix-edge-functions realtime-dev.felix-realtime > "$work/images.lock"
test "$(wc -l < "$work/images.lock")" = 10
sha256sum package-lock.json src/app/layout.tsx > "$work/source.sha256"
tar --sort=name --mtime=@0 --owner=0 --group=0 -cf - node_modules .next/static/media .next/static/chunks/*.css | sha256sum | cut -d' ' -f1 > "$work/tree"
id=$(cat "$work"/{images.lock,source.sha256,tree} | sha256sum | cut -d' ' -f1)
file="$base/$id.tar.age"
if ! test -s "$file"; then
  mapfile -t refs < <(cut -d' ' -f1 "$work/images.lock")
  docker image save "${refs[@]}" | zstd -T1 -1 -q > "$work/images.tar.zst"
  tar --sort=name --mtime=@0 --owner=0 --group=0 -cf - node_modules .next/static/media .next/static/chunks/*.css | zstd -T1 -1 -q > "$work/modules.tar.zst"
  test "$(zstd -dc "$work/modules.tar.zst"|sha256sum|cut -d' ' -f1)" = "$(cat "$work/tree")"
  cd "$work"
  sha256sum images.tar.zst modules.tar.zst source.sha256 images.lock tree > offline.sha256
  tar cf - images.tar.zst modules.tar.zst source.sha256 images.lock tree offline.sha256 | age -R /etc/felix-backup/recipient -o bundle
  age -d -i /etc/felix-backup/identity bundle | tar tf - >/dev/null
  mv bundle "$file"
fi
cd "$base"
touch "$id.tar.age"
sha256sum "$id.tar.age" > "$work/offline.lock"
mv "$work/offline.lock" offline.lock
du -h "$file"
