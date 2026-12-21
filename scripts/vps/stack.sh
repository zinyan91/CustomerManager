#!/usr/bin/env bash
set -euo pipefail
root=${1:?Thiếu thư mục chứa hai dự án}
stack=${2:?Chọn crm hoặc felix}
case "$stack" in crm|felix) ;; *) exit 2 ;; esac
cd "$root/$stack"
grep -qx "STACK_ID=$stack" .env
compose=(docker compose)
if ! docker compose version >/dev/null 2>&1; then compose=(docker-compose); fi
run() {
  env -i PATH="$PATH" HOME="$HOME" "${compose[@]}" -p "$stack" --env-file .env \
    -f base.yml -f isolated.yml "$@"
}
case "${3:-}" in
  check) run --profile admin config -q ;;
  up) run up -d --wait ;;
  status) run --profile admin ps -a ;;
  admin-on) run --profile admin up -d --wait meta studio ;;
  admin-off) run --profile admin stop studio meta ;;
  stop) run --profile admin stop ;;
  *) echo 'Chọn check, up, status, admin-on, admin-off hoặc stop.' >&2; exit 2 ;;
esac
