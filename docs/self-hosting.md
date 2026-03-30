# Self-Hosting PrismOS

PrismOS ships in two modes:

- **localStorage mode** (default) — zero infrastructure, works offline, no auth
- **DB mode** — SQLite file or Turso cloud, full auth with passkeys + TOTP

---

## 1. Quick Start (local dev)

```bash
git clone https://github.com/your-org/prismos
cd prismos
npm install
npm run setup       # generates .env.local + creates data/ directory
npm run dev         # http://localhost:3000
```

`npm run setup` writes `.env.local` with a random `BETTER_AUTH_SECRET` and enables DB mode pointed at `data/prismos.db`. Migrations run automatically on first boot via `start.js`.

---

## 2. Docker Deployment

```bash
cp .env.example .env
# Edit .env — set BETTER_AUTH_SECRET and BETTER_AUTH_URL
docker compose up -d
```

This starts PrismOS on port 3000 behind a Caddy reverse proxy.

---

## 3. Production with TLS

Set your domain in `.env`:

```bash
BETTER_AUTH_URL=https://prismos.example.com
BETTER_AUTH_SECRET=<output of: openssl rand -base64 32>
BETTER_AUTH_URL=https://prismos.example.com
```

Pass the domain to Caddy:

```bash
DOMAIN=prismos.example.com docker compose up -d
```

Caddy automatically provisions a Let's Encrypt certificate. Point your DNS A record at the server IP before starting.

---

## 4. Environment Variables

| Variable | Required | Description |
|-|-|-|
| `PRISMOS_DB` | DB mode | `file:/data/prismos.db` or `libsql://your-db.turso.io` |
| `PRISMOS_DB_TOKEN` | Turso only | Auth token from Turso dashboard |
| `BETTER_AUTH_SECRET` | DB mode | Random 32-byte base64 string |
| `BETTER_AUTH_URL` | DB mode | Public URL of your deployment (no trailing slash) |
| `NEXT_PUBLIC_AUTH_ENABLED` | DB mode | Must be `true` to show auth UI |

Omitting `PRISMOS_DB` entirely disables DB mode — the app runs in localStorage-only mode with no auth.

---

## 5. Passkeys Require HTTPS

WebAuthn/passkeys only work on secure origins. `BETTER_AUTH_URL` must be `https://` in production. `http://localhost` is the only allowed non-TLS origin (for local dev).

---

## 6. localStorage to DB Migration

When DB mode is first enabled, PrismOS automatically migrates existing localStorage data to the database on the first authenticated session. This happens transparently via `lib/migrate-localstorage.ts` — no manual steps required.

---

## 7. Turso Cloud Option

For a managed SQLite alternative to a self-hosted file:

```bash
# Install Turso CLI
curl -sSfL https://get.tur.so/install.sh | bash

# Create database
turso db create prismos

# Get connection URL and token
turso db show prismos --url
turso db tokens create prismos
```

Then set in `.env`:

```bash
PRISMOS_DB=libsql://prismos-<your-org>.turso.io
PRISMOS_DB_TOKEN=<token>
```

Turso free tier: 500 databases, 9 GB storage, 1 billion row reads/month.

---

## 8. Seed Demo Data

After first boot with DB mode enabled, optionally load the Cooper case-study demo portfolio:

```bash
npm run db:seed
```

This is idempotent — safe to run multiple times.
