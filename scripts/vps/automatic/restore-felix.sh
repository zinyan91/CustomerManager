#!/usr/bin/env bash
set -euo pipefail
umask 077
cd /srv/fcc-dr
dc(){ docker compose -p fccrestore --env-file .env -f base.yml -f isolated.yml "$@"; }
sql(){ docker exec -i fccrestore-db psql -X -U supabase_admin -d template1 -v ON_ERROR_STOP=1 "$@"; }

test "$(pwd -P)" = /srv/fcc-dr
test ! -e app
test ! -e volumes
test -z "$(docker ps -aq --filter name=fccrestore --filter name=fcc-deps --filter name=fcc-rebuild --filter name=fcc-recovered)"
test -z "$(docker volume ls -q --filter name=fccrestore)"
test -z "$(docker network ls -q --filter name=fccrestore)"
sha256sum -c checksums --quiet
grep -qx felix project
tar xf web.tar
tar xf files.tar
test ! -e app/node_modules && test ! -e app/.next || exit 1
sha256sum -c offline.lock
(cd artifacts && sha256sum -c offline.sha256)
cmp images.lock artifacts/images.lock
(cd app && sha256sum -c ../artifacts/source.sha256)
while read -r ref id; do
  if current=$(docker image inspect -f '{{.Id}}' "$ref" 2>/dev/null); then
    test "$current" = "$id" || { echo "image conflict $ref";exit 1; }
  fi
done < images.lock
zstd -dc artifacts/images.tar.zst | docker image load
while read -r ref id; do
  test "$(docker image inspect -f '{{.Id}}' "$ref")" = "$id" || { echo "mismatch $ref";exit 1; }
done < images.lock
zstd -dc artifacts/modules.tar.zst | tar -xf - -C app
python3 offline-fonts.py
sed -i 's/^STACK_ID=felix/STACK_ID=fccrestore/;s/^API_GW_HTTP_PORT=8001/API_GW_HTTP_PORT=18021/;s/localhost:8001/localhost:18021/g' .env
grep -qx STACK_ID=fccrestore .env
sed -i 's/felix-envoy/fccrestore-envoy/;s/127.0.0.1:8001/127.0.0.1:18021/g' build.env runtime.env
chown -R 1000:1000 app

docker run --pull never --network none -d --name fcc-rebuild --memory=1250m --cpus=1.3 --user node -v "$PWD/app:/app" -w /app --env-file build.env node:24-bookworm-slim npm run build
test "$(docker wait fcc-rebuild)" = 0
dc up --pull never -d --wait --wait-timeout 180 db >init.log 2>&1
dc stop db
volume=$(docker volume inspect -f '{{.Mountpoint}}' fccrestore_db-config)
test "$volume" = "$(docker info -f '{{.DockerRootDir}}')/volumes/fccrestore_db-config/_data"
tar xf db-config.tar -C "$volume"
dc start db
for n in {1..40}; do
  if docker exec fccrestore-db psql -U supabase_admin -d template1 -Atc 'select rolname from pg_roles' >existing 2>/dev/null; then break;fi
  sleep 1
done
test -s existing
awk 'NR==FNR{seen[$1]=1;next} /^CREATE ROLE /{name=$3;sub(/;$/,"",name);if(seen[name])next} {print}' existing roles.sql |sql >roles.log 2>roles.err || { head -1 roles.err|cut -c1-90; exit 1; }
sql <<'SQL'
alter database postgres allow_connections false;
select pg_terminate_backend(pid) from pg_stat_activity where datname='postgres';
alter database postgres rename to initial_postgres;
alter database _supabase rename to initial_supabase;
create database postgres owner postgres template template0;
create database _supabase owner supabase_admin template template0;
SQL
for db in postgres _supabase; do
docker exec -i fccrestore-db pg_restore -U supabase_admin --exit-on-error --single-transaction -d "$db" < "$db.dump" 2> "$db.err" || { head -1 "$db.err"|cut -c1-150; exit 1; }
echo "$db restored"
done
docker exec -i fccrestore-db psql -X -U postgres -v ON_ERROR_STOP=1 <<'SQL'
update public.accounts set avatar_path=regexp_replace(avatar_path,'^http://127[.]0[.]0[.]1:8001/','http://127.0.0.1:18021/')
where avatar_path like 'http://127.0.0.1:8001/storage/v1/object/public/avatars/%';
SQL
dc up --pull never -d --wait --wait-timeout 120 auth >auth.log 2>&1 || { tail -5 auth.log;exit 1; }
dc create --no-recreate --pull never functions >edge-init.log 2>&1
cache=$(docker volume inspect -f '{{.Mountpoint}}' fccrestore_deno-cache)
test "$cache" = "$(docker info -f '{{.DockerRootDir}}')/volumes/fccrestore_deno-cache/_data"
tar xf deno.tar -C "$cache"
dc up --pull never -d --wait --wait-timeout 180 >up.log 2>&1 || { tail -6 up.log;exit 1; }
docker run --pull never -d --name fcc-recovered --network fccrestore_default --memory=450m --cpus=1 --user node -v "$PWD/app:/app:ro" -w /app --env-file runtime.env -p 127.0.0.1:13021:3000 node:24-bookworm-slim npm run start -- -H 0.0.0.0
