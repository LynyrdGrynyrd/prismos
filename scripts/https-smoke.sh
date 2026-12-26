#!/usr/bin/env bash
# What a team's browser meets on a server set up from docker-compose.yml: the way through Caddy and HTTPS.
# Needs the owner that `docker-smoke.mjs seed` signs up. Usage: scripts/https-smoke.sh [address]
set -euo pipefail
address="${1:-https://localhost}"
jar=$(mktemp)
trap 'rm -f "$jar"' EXIT
# On localhost Caddy signs with its own authority, which only its container trusts.
ask() { curl -sS --insecure --cookie "$jar" --cookie-jar "$jar" -H "origin: $address" "$@"; }
fail() { echo "https-smoke: $1" >&2; exit 1; }

# Caddy makes its certificate as it starts.
ask -o /dev/null --retry 30 --retry-delay 1 --retry-all-errors "$address/sign-in"

signed_out=$(ask -o /dev/null -w '%{http_code} %{redirect_url}' "$address/dashboard")
[[ "$signed_out" == 30?" $address/sign-in"* ]] || fail "signed out, /dashboard answered: $signed_out"

ask -o /dev/null --fail -H 'content-type: application/json' \
  -d '{"email":"owner@example.test","password":"docker-smoke-password-9"}' "$address/api/auth/sign-in/email" || fail 'the owner could not sign in'
grep -q '__Secure-' "$jar" || fail 'the session cookie is not kept to HTTPS'

signed_in=$(ask -o /dev/null -w '%{http_code}' "$address/dashboard")
[ "$signed_in" = 200 ] || fail "signed in, /dashboard answered $signed_in"
ask "$address/api/dal/projects" | grep -q docker-smoke-project || fail 'the stored project is missing'
echo 'https-smoke: ok'
