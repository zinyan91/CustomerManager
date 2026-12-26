#!/usr/bin/env bash
set -euo pipefail
umask 077
project=${1:?}
case "$project" in crm|felix) ;; *) exit 2;; esac
cd /srv/felix-stage
work=$(mktemp -d "$PWD/.restore-$project.XXXXXXXX")
name="check-$(basename "$work" | tr -d .)"
cleanup() {
  if [[ -n ${cid:-} ]]; then docker rm -fv "$cid" >/dev/null; fi
  rm -rf -- "$work"
}
trap cleanup EXIT
cd "$work"
tar -xzf - --no-same-owner --no-same-permissions
sha256sum -c checksums --quiet
grep -qx "$project" project
tar -tf files.tar > files.list
grep -qx '.env' files.list
grep -qx 'volumes/storage/' files.list
if grep -q '^volumes/db/data' files.list; then exit 1; fi
tar -tf db-config.tar | grep -x './pgsodium_root.key' >/dev/null
image=$(cat image)
[[ "$image" == "$(docker inspect -f '{{.Config.Image}}' "$project-db")" ]]
openssl rand -hex 32 | sed 's/^/POSTGRES_PASSWORD=/' > env
cid=$(docker run -d --network none --name "$name" --env-file env --pull never --memory 850m "$image" postgres -c config_file=/etc/postgresql/postgresql.conf -c cron.launch_active_jobs=off)
for i in {1..80}; do
  if docker exec "$cid" pg_isready -h 127.0.0.1 -U postgres >/dev/null 2>&1; then break; fi
  sleep 1
done
for db in postgres _supabase; do
  copy="restore$db"
  docker exec "$cid" createdb -U supabase_admin -T template0 "$copy"
  docker exec -i "$cid" pg_restore -U supabase_admin --exit-on-error --no-owner --no-privileges -d "$copy" < "$db.dump" 2>restore.err || {
    head -1 restore.err | cut -c1-140 >&2; exit 1;
  }
done
docker exec "$cid" psql -X -U supabase_admin -d restorepostgres -Atqc "select count(*) from pg_tables where schemaname='public';select count(*) from auth.users;select count(*) from storage.objects" > restored
cmp counts restored
echo "$project verified"
