#!/usr/bin/env bash
set -euo pipefail
umask 077
here=$(cd "$(dirname "$0")" && pwd)
root=${1:?Thiếu thư mục đích}
revision=8b8c6907480dfefbc8a895654081defb1e579a63
for cmd in curl openssl node jq; do command -v "$cmd" >/dev/null; done
mkdir -- "$root"
cd "$root"
mkdir upstream
(
  cd upstream
  printf '%s\n' docker-compose.yml .env.example utils/{generate-keys,add-new-auth-keys}.sh \
    volumes/api/envoy/{envoy.yaml,cds.yaml,lds.template.yaml,docker-entrypoint.sh} \
    volumes/db/{_supabase,jwt,logs,pooler,privileges,realtime,roles,webhooks}.sql \
    volumes/functions/{deno.jsonc,main/{events/index,index,logging,memory-pressure,metrics}.ts} \
    volumes/realtime/docker-entrypoint.sh volumes/pooler/pooler.exs |
    xargs -P 5 -I FILE curl -fsSL --retry 3 --create-dirs \
      "https://raw.githubusercontent.com/supabase/supabase/$revision/docker/FILE" -o FILE
  chmod -R a+rX volumes
  chmod 755 volumes/{api/envoy,realtime}/docker-entrypoint.sh
)

for stack in crm felix; do
  cp -a upstream "$stack"
  (
    cd "$stack"
    chmod -R a+rX volumes
    cp "$here/compose.yml" isolated.yml
    cp .env.example .env
    touch functions.env
    sh utils/generate-keys.sh --update-env >/dev/null
    sh utils/add-new-auth-keys.sh --update-env >/dev/null
    mv docker-compose.yml base.yml
    port=8001
    if [[ $stack == crm ]]; then
      port=8000
      cp -R "$here"/../../supabase/functions/{_shared,admin-users,drive-token,gemini-proxy,username-login} volumes/functions/
      chmod -R a+rX volumes/functions
      main=volumes/functions/main/index.ts
      grep -Fq '&& VERIFY_JWT)' "$main"
      sed -i "s/\&\& VERIFY_JWT)/\&\& VERIFY_JWT \&\& service_name !== 'username-login')/" "$main"
    fi
    sed -i "s/^API_GW_HTTP_PORT=.*/API_GW_HTTP_PORT=$port/;s/^DISABLE_SIGNUP=.*/DISABLE_SIGNUP=true/;s|^SUPABASE_PUBLIC_URL=.*|SUPABASE_PUBLIC_URL=http://localhost:$port|;s|^API_EXTERNAL_URL=.*|API_EXTERNAL_URL=http://localhost:$port/auth/v1|" .env
    printf '\nSTACK_ID=%s\n' "$stack" >> .env
    grep -q "^API_GW_HTTP_PORT=$port$" .env
    grep -q '^SUPABASE_PUBLISHABLE_KEY=sb_publishable_' .env
    grep -q '^DISABLE_SIGNUP=true$' .env
    grep -q '^ *SUPABASE_JWKS:' base.yml
  )
done
