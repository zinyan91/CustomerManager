#!/usr/bin/env bash
set -euo pipefail
umask 077
project=${1:?}
case "$project" in crm|felix) ;; *) exit 2;; esac
cd /srv/felix-stage
stack="$PWD/stacks/$project"
grep -qx "STACK_ID=$project" "$stack/.env"
db="$project-db"
work=$(mktemp -d "$PWD/.snapshot-$project.XXXXXXXX")
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/content"
cd "$work/content"
for database in postgres _supabase; do
  docker exec "$db" pg_dump -U supabase_admin --lock-wait-timeout=10s -Fc -d "$database" > "$database.dump"
  docker exec -i "$db" pg_restore --list < "$database.dump" >/dev/null
done
docker exec "$db" pg_dumpall -U supabase_admin --roles-only > roles.sql
docker exec "$db" psql -X -U postgres -Atqc "select count(*) from pg_tables where schemaname='public';select count(*) from auth.users;select count(*) from storage.objects" > counts
docker inspect -f '{{.Config.Image}}' "$db" > image
docker exec "$db" tar -C /etc/postgresql-custom -cf - . > db-config.tar
tar -C "$stack" --exclude=volumes/db/data -cf files.tar .env functions.env base.yml isolated.yml volumes
echo "$project" > project
if [[ "$project" == felix ]]; then
  cache=$(docker volume inspect -f '{{.Mountpoint}}' felix_deno-cache)
  test -d "$cache/remote/https/jsr.io"
  tar -C "$cache" -cf deno.tar remote
  web=/srv/felix-stage/web-drill
  test -s "$web/app/package-lock.json"
  test -s "$web/runtime.env"
  tar -C "$web" --exclude=app/node_modules --exclude=app/.next --exclude=app/.git -cf web.tar app build.env runtime.env avatar.csv.age
  docker inspect -f '{{.Config.Image}} {{.Image}}' fcc-web-drill felix-db felix-auth felix-rest felix-storage felix-imgproxy felix-envoy felix-pooler felix-edge-functions realtime-dev.felix-realtime > images.lock
  test "$(wc -l < images.lock)" = 10
  tar -C /opt/felix-backup -cf automation.tar backup.sh upload.py enroll.py restore-felix.sh offline.sh offline_sync.py offline-fonts.py bootstrap.sh -C /srv/felix-stage/source/scripts/vps snapshot.sh restore-check.sh -C /etc/systemd/system felix-{backup,upload}.{service,timer}
  cp /var/lib/felix-backup/offline/offline.lock /var/lib/felix-backup/bootstrap/bootstrap.lock .
  sha256sum offline.lock bootstrap.lock images.lock >> checksums
fi
sha256sum *.dump *.tar roles.sql counts image project >> checksums
tar -czf "$work/snapshot.tar.gz" .
test "$(stat -c %s "$work/snapshot.tar.gz")" -le 134217728 || { echo 'Snapshot exceeds 128 MiB' >&2; exit 1; }
cat "$work/snapshot.tar.gz"
