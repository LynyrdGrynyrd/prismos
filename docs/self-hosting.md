# Self-Hosting PrismOS

PrismOS ships in two modes:

- **localStorage mode** (default): no infrastructure, works offline, no auth. This is the supported mode.
- **DB mode** (experimental): a SQLite file or Turso database, with sign-in, passkeys and TOTP.

## DB mode status

- The first account to sign up becomes the director. Every later sign-up gets "Sign-up is closed.": invites are not built yet, so a deployment has one account.
- Two-factor setup does not work: the setup dialog does not ask for the account password, which Better Auth requires.
- Passkeys have not been tested since the Better Auth 1.7 upgrade.
- The Docker image does not build or start (section 2).
- A project keeps only its core fields: name, description, stage, gate, status, TRL, process variant, track, innovation type, team, tags, financials, PRISM evaluations and canvas. Sponsor, lead, stakeholders, newness, charter, dates, customer qualifications, MRL, scale-up stage, end markets and sustainability are lost on save; OKR and key-result links are kept (S-04, S-07). Portfolio settings are kept, and objectives with their key results are stored as their own records; `npm run db:migrate` moves OKRs an older version kept in the settings into them (`drizzle/0012_move_legacy_okrs.sql`). Value-Based Scorecards are stored in their own tables (migrations 0014 to 0016 in `drizzle/`).

---

## 1. Quick Start (local dev)

```bash
git clone https://github.com/your-org/prismos
cd prismos
npm install
npm run setup                                         # writes .env.local, creates data/
PRISMOS_DB=file:./data/prismos.db npm run db:migrate  # next dev does not migrate
npm run dev                                           # http://localhost:3000
```

`npm run setup` writes `.env.local` with a random `BETTER_AUTH_SECRET` and points DB mode at `data/prismos.db`. `npm run db:migrate` and `npm run db:seed` read `PRISMOS_DB` from the shell, not from `.env.local`. Run `db:migrate` again after pulling changes to `drizzle/`.

For localStorage mode, skip `setup` and `db:migrate`.

---

## 2. Production

### Docker (broken)

`docker compose up` does not work yet:

- The `deps` stage runs `npm ci --omit=dev`, but `next build` needs devDependencies (`@tailwindcss/postcss`, `typescript`).
- `start.js` requires `platform/runtime/env-check.ts` and `db/migrate.ts`, which plain Node cannot load and the image does not contain.
- `NEXT_PUBLIC_AUTH_ENABLED` is fixed when the app is built, so setting it in `docker-compose.yml` at run time does nothing.

### Node

```bash
npm ci
NEXT_PUBLIC_AUTH_ENABLED=true npm run build
PRISMOS_DB=file:/var/lib/prismos/prismos.db npm run db:migrate
PORT=3000 HOSTNAME=0.0.0.0 PRISMOS_DB=file:/var/lib/prismos/prismos.db \
  BETTER_AUTH_SECRET=<your secret> \
  BETTER_AUTH_URL=https://prismos.example.com \
  PRISMOS_SITE_URL=https://prismos.example.com \
  npm start
```

The build is standalone (`next.config.ts`), so `next start` is not supported. `npm start` copies `public/` and `.next/static/` beside the standalone server (`scripts/standalone-assets.mjs`) and runs it. The server binds to `HOSTNAME`, which containers set to their own name, so set it to `0.0.0.0`.

Generate the secret once (`openssl rand -base64 32`) and keep it: a new one ends every session. Put a TLS proxy in front; `Caddyfile` is a starting point.

Point an external uptime check at `/api/health` and have it alert unless it answers 200 with `"mode":"localStorage"` (or `"db"` in DB mode). Server errors log one JSON line each (`instrumentation.ts`): route, route type, digest and message, never headers, cookies or bodies.

---

## 3. Environment Variables

| Variable | Required | Description |
|-|-|-|
| `PRISMOS_DB` | DB mode | `file:/data/prismos.db` or `libsql://your-db.turso.io` |
| `PRISMOS_DB_TOKEN` | Turso only | Auth token from Turso dashboard |
| `BETTER_AUTH_SECRET` | DB mode | Random 32-byte base64 string |
| `BETTER_AUTH_URL` | DB mode | Public URL of your deployment (no trailing slash) |
| `PRISMOS_SITE_URL` | Public deploy | Public URL of the deployment, with `https://` and no trailing slash, for share-card links. Read at run time. Unset, it is `http://localhost:3000`; a value that is not an http(s) URL is logged and ignored. |
| `NEXT_PUBLIC_AUTH_ENABLED` | DB mode | `true` at build time. It switches the UI to sign-in and the API data layer. Any other value, `false` included, leaves auth off and the auth pages answer 404. |

Omitting `PRISMOS_DB` entirely disables DB mode: the app runs in localStorage-only mode with no auth. `.env.example` ships with `PRISMOS_DB` and `NEXT_PUBLIC_AUTH_ENABLED` commented out, so a copy of it runs the localStorage demo.

---

## 4. Passkeys Require HTTPS

WebAuthn/passkeys only work on secure origins. `BETTER_AUTH_URL` must be `https://` in production. `http://localhost` is the only allowed non-TLS origin (for local dev).

---

## 5. localStorage to DB Migration

When DB mode is first enabled, PrismOS automatically migrates existing localStorage data to the database on the first authenticated session. This happens transparently via `composition/data/migrate-localstorage.ts` — no manual steps required.

---

## 6. Turso Cloud Option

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

## 7. Seed Demo Data

DB mode starts empty. After `npm run db:migrate`, optionally load the Cooper case-study demo portfolio:

```bash
PRISMOS_DB=file:./data/prismos.db npm run db:seed
```

This is idempotent — safe to run multiple times.
