#!/usr/bin/env bash
# DB-mode e2e as CI's db-e2e job runs it: build with auth on, start the production server on an
# empty SQLite file, run the auth and DB-mode specs, stop the server. Extra arguments go to
# Playwright; E2E_DB_PORT picks another port than 3015. The build left in .next is the auth build afterwards.
set -euo pipefail

port="${E2E_DB_PORT:-3015}"
if curl -s -o /dev/null "http://localhost:$port"; then
  echo "Port $port is busy: stop the server on it first." >&2
  exit 1
fi

dir=$(mktemp -d)
server=''
cleanup() {
  if [ -n "$server" ]; then kill "$server" 2>/dev/null || true; fi
  rm -rf "$dir"
}
trap cleanup EXIT

export NEXT_PUBLIC_AUTH_ENABLED=true
export BETTER_AUTH_URL="http://localhost:$port"
export PLAYWRIGHT_BASE_URL="http://localhost:$port"

npm run build
node scripts/standalone-assets.mjs
PRISMOS_DB="file:$dir/e2e.db" BETTER_AUTH_SECRET="$(openssl rand -base64 32)" PRISMOS_OWNER_EMAIL=owner@example.test \
  HOSTNAME=localhost PORT=$port node .next/standalone/server.js > "$dir/server.log" 2>&1 &
server=$!

for _ in $(seq 1 60); do
  if curl -sf "http://localhost:$port/api/ready" > /dev/null; then break; fi
  sleep 1
done
if ! curl -sf "http://localhost:$port/api/ready" > /dev/null; then
  cat "$dir/server.log"
  exit 1
fi

if ! npx playwright test e2e/auth.spec.ts e2e/db-mode.spec.ts "$@"; then
  cat "$dir/server.log"
  exit 1
fi
