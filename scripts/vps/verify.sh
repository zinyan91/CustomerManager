#!/usr/bin/env bash
set -euo pipefail
root=${1:?Thiếu thư mục chứa hai dự án}
cd "$root"
for key in JWT_SECRET POSTGRES_PASSWORD SUPABASE_PUBLISHABLE_KEY SERVICE_ROLE_KEY; do
  grep -q "^$key=." crm/.env
  grep -q "^$key=." felix/.env
  if cmp -s <(grep "^$key=" crm/.env) <(grep "^$key=" felix/.env); then
    echo "Hai dự án đang dùng chung $key" >&2
    exit 1
  fi
done
for stack in crm felix; do
  port=8000
  if [[ $stack == felix ]]; then port=8001; fi
  mapfile -t containers < <(docker ps --filter "label=com.docker.compose.project=$stack" -q)
  [[ ${#containers[@]} == 9 ]] || { echo "$stack cần 9 container đang chạy" >&2; exit 1; }
  docker inspect -f '{{.Name}} {{.RestartCount}}' "${containers[@]}" |
    awk '$2 != 0 {print $1, "đã khởi động lại", $2, "lần"}'
  docker inspect "${containers[@]}" | jq -e --arg port "$port" '
    all(.[]; .State.Health.Status == "healthy" and (.State.OOMKilled | not))
    and ([.[].NetworkSettings.Ports[]? | .[]? | [.HostIp,.HostPort]] == [["127.0.0.1",$port]])
  ' >/dev/null || { echo "Kiểm tra sức khỏe và cổng $stack thất bại" >&2; exit 1; }
  docker exec "$stack-db" psql -X -U postgres -d postgres -Atc 'select 1' | grep -qx 1
  sed -n 's/^SUPABASE_PUBLISHABLE_KEY=/apikey: /p' "$stack/.env" |
    curl -fsS --max-time 10 -H @- "http://127.0.0.1:$port/auth/v1/health" >/dev/null
  echo "$stack OK"
done
