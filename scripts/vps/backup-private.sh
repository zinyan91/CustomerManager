set -euo pipefail
umask 077
cd /srv/private-release-20261221
exec 9>backup/private.lock
flock -n 9
t=$(mktemp -d "$PWD/backup/.build-XXXXXXXX")
trap 'find "$t" -xdev -depth -delete' EXIT
out=backup/private-$(date -u +%Y%m%dT%H%M%SZ).age
test ! -e "$out"
for p in crm felix;do
 d=private-$p-db
 test "$(docker inspect -f '{{.Id}}' "$d")" = "$(cat $p/db.id)"
 docker exec "$d" pg_basebackup -U supabase_admin -Ft -X fetch -D - -c fast -r 12M >"$t/$p.tar"
 tar -tf "$t/$p.tar"|grep -x PG_VERSION >/dev/null
 docker exec -i "$d" psql -U supabase_admin -d postgres -XqAt -v ON_ERROR_STOP=1 <counts.sql |sort >"$t/$p.check"
done
for app in site-prod v2site web-prod admin-prod; do
  name=$app
  if [[ $app == v2site ]]; then name=site-v2; fi
  tar -C "$app" -czf "$t/$name.tgz" .
  tar -tzf "$t/$name.tgz" >/dev/null
done
tar -cf "$t/runtime.tar" crm/*.env felix/*.env felix/storage launch.sh gateway.mjs dist counts.sql ingress.conf redirects.inc ai-tls.mjs oauth-tls.mjs start-candidates.sh start-crm-prod.sh tunnel.token -C "$t" site-prod.tgz site-v2.tgz web-prod.tgz admin-prod.tgz
tar -C "$t" -cf - crm.tar felix.tar runtime.tar crm.check felix.check |gzip -1 >"$t/set.tar.gz"
gzip -t "$t/set.tar.gz"
age -R /etc/felix-backup/recipient -o "$t/set.age" "$t/set.tar.gz"
rm -f "$t/set.tar.gz"
test -s "$t/set.age"
head -c 22 "$t/set.age" |grep -Fx "age-encryption.org/v1" >/dev/null
mv "$t/set.age" "$out"
du -h "$out"
