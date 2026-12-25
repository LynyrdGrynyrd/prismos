# Self-Hosting PrismOS

**DB mode, the one with accounts and shared data, is an experimental preview.** Keep your own backups (section 8). The sign-in pages, Security and Settings say so too.

PrismOS ships in two modes:

- **localStorage mode** (default): no infrastructure, works offline, no auth. This is the supported mode. A copy on your own network also works over plain http (`http://nas:3000`), except offline; each browser keeps its own data.
- **DB mode** (experimental preview): a SQLite file or Turso database, with sign-in, passkeys and TOTP. It needs HTTPS.

## DB mode status

- The first account must use the email in `PRISMOS_OWNER_EMAIL`, and it becomes the director; the server will not start on an empty database without that variable. After it, people join by invite: a director opens Settings › Team, picks a role (Evaluator, Viewer or Director) and copies the link, which works once and for 7 days. Only a hash of the link's token is stored, so the link is shown once; an open invite can be revoked. The same tab lists the members with their role and whether two-factor is on: a director changes another member's role or removes them (their sessions end with the account, and the open invites they made are revoked), never their own, so a director always remains, even when two directors change each other at once. Once the first account exists, /sign-up without a link says "Sign-up is by invitation." (the server refuses such a sign-up with "Sign-up is closed."), a used, expired or revoked link shows "This invite is not valid.", and a signed-in visitor to sign-in or sign-up is sent on to the app. Email addresses are not verified (there is no mail server), so send the link yourself.
- Roles: a director changes everything and records gate decisions; an evaluator scores; a viewer reads and submits ideas. An evaluator has one entry of their own in a project's PRISM evaluation, under their account's name, with the AI runs they add, and one row on a scorecard; the server refuses a change to anyone else's scores, to the rest of the project or to the results, which it works out itself. A director can add a rater by name for someone without an account and score for them; a member's own scores stay the member's to change. Shared settings take a director.
- Saving at once: every save names the version of the record it was made from (`x-prismos-base-version`; without it a 428), and the server refuses one made from an older copy with a 409, so a second person's save never silently overwrites the first. People who score one project at the same time all keep their scores. Two people who change different parts of one project both keep theirs: the browser puts its change on top of the stored copy and saves again. When both changed the same field, or one of them moved the project, the second is told and shown the first one's version. Settings are refused also when an import or Clear All has replaced the portfolio since.
- A gate decision is stored with the project it moved, or not at all, with the name of the account that recorded it, and what it decided cannot be edited afterwards; a director can undo the latest decision, and only that one, which removes it and puts the project back. Attendees are signed off by a director, and each sign-off keeps its date and the account that ticked it. A review nobody has recorded yet is a draft in its author's browser: colleagues do not see it, and signing out leaves it there, under the author's account.
- A page on screen shows a colleague's change within about 30 seconds. While a dialog, an edit form, the Fuzzy Pay-Off or Monte Carlo tab or a saved scenario is open, or an amount is typed and not saved, nothing on it moves, and a save that meets a colleague's change is refused as above. The brief and the charter take in a colleague's text field by field.
- The copy that Undo puts back after an import, Start Fresh or Clear All is held by the page that replaced the data. Once anyone has changed the data since, Undo refuses, and Settings, Data Management lists what putting it back would remove. Undo of Add and Update refuses only when one of its projects has changed since.
- Sign-in, sign-up and password changes are limited to 3 tries in 10 seconds per client address (session reads are not limited: every page checks the session), counted in the database so every instance shares the count. The address comes from `PRISMOS_TRUSTED_IP_HEADER` when it is set (Caddy in `docker-compose.yml` sets `x-forwarded-for`), otherwise from a single-address `X-Forwarded-For`. Put the server behind a proxy that replaces that header: one exposed directly would let a client name any address and dodge the limits (the server warns at start). A password has at least 12 characters; one set before that rule still works.
- Every DAL write checks its body: one that is not JSON, a record that does not parse, an empty id, a date that is not one, a project that is not stored, or a PATCH whose record id differs from its URL gets a 400 naming the problem, and a write to a record that is not stored a 404. A body over 2 MB gets a 413 (30 MB for a replace-all or a CSV update, 64 KB for sign-in and the other auth requests, 32 KB for an idea). A viewer or an evaluator may submit 50 ideas a day (counted by each server, from its start); there is no limit on what a director adds. Sign-in returns only to a page of the app.
- Two server processes may share one database file on one machine: a write waits up to 5 seconds for the other's.
- A director's first DB-mode boot copies their browser's data, once. It adds what the database does not hold and changes nothing that it does. What a deleted project left behind is left out, and a record the server refuses stays in the browser; a message counts both.
- A save whose answer was lost is checked against the stored copy before it is called failed, and leaving a page with a save on its way asks first.
- A stored record the app cannot read is left out of its list; the page says how many, and no export or replace runs until the row is repaired or deleted in the database. The server's log names the record and its fields, never their values. An export reads the server first.
- Two-factor sign-in: turn it on from the user menu's Security page (it asks for the account password, then shows a QR code and the secret to add to an authenticator app), then sign-in asks for a code from the app, or one of the backup codes shown once at setup, and returns to the page you were going to. The Security page says whether it is on; with the password it makes new backup codes (the old ones stop working) or turns it off.
- Members make tokens in Settings, API, for programs and AI agents that read the portfolio (`docs/mcp.md`). A token only reads, belongs to its maker and ends with their account; only its hash is stored.
- Passkeys have not been tested since the Better Auth 1.7 upgrade.
- Every field of a project, idea, gate review, post-launch review and scenario has its own column (migrations 0017 to 0051 in `drizzle/`), so a record reads back as it was saved. Portfolio settings are kept, revenue and the gridlock threshold among them, and objectives with their key results are stored as their own records; the migrations move OKRs an older version kept in the settings into them (`drizzle/0012_move_legacy_okrs.sql`). Value-Based Scorecards are stored in their own tables (migrations 0014 to 0016).

---

## The ready-made image

Each release publishes an image for Intel, AMD and ARM machines, a NAS or a Raspberry Pi 4 among them (`.github/workflows/release.yml`), from 0.6.0 on. Next fixes the mode when the app is built, so each mode has a tag:

| Tag | Mode |
|-|-|
| `ghcr.io/lynyrdgrynyrd/prismos:latest`, `:0.6.0` | localStorage mode |
| `ghcr.io/lynyrdgrynyrd/prismos:team`, `:0.6.0-team` | DB mode, the preview |

localStorage mode needs one command and no settings; open `http://<the machine>:3000`:

```bash
docker run -d --name prismos --restart unless-stopped -p 3000:3000 -e PRISMOS_HSTS=off ghcr.io/lynyrdgrynyrd/prismos:latest
```

The data stays in each person's browser, so there is no volume to back up: Export JSON is the backup. For DB mode, use `docker-compose.yml` with `image: ghcr.io/lynyrdgrynyrd/prismos:team` in place of its `build:` block.

`PRISMOS_HSTS=off` matters on a machine that serves other pages. Over https the app asks browsers to use https for its host from then on, and that covers every port, so the machine's own http admin page would stop opening.

---

## 1. Quick Start (local dev)

```bash
git clone https://github.com/your-org/prismos
cd prismos
npm install
npm run setup   # writes .env.local, creates data/
npm run dev     # http://localhost:3000
```

`npm run setup` writes `.env.local` with a random `BETTER_AUTH_SECRET` and points DB mode at `data/prismos.db`. In DB mode the server checks `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` and applies the migrations in `drizzle/` each time it starts, before it answers (`register()` in `instrumentation.ts`); when either step fails it logs the reason and exits. `npm run db:migrate` applies them without a server, and it and `npm run db:seed` read `PRISMOS_DB` from the shell, not from `.env.local`.

For localStorage mode, skip `setup`.

---

## 2. Production

### Docker

`docker-compose.yml` builds the image, keeps the database in the `prismos-data` volume, and puts Caddy in front for TLS.

```bash
cp .env.example .env   # set BETTER_AUTH_SECRET, BETTER_AUTH_URL=https://prismos.example.com and PRISMOS_OWNER_EMAIL
DOMAIN=prismos.example.com docker compose up -d --build
```

- The build turns auth on: `NEXT_PUBLIC_AUTH_ENABLED` is a build argument, since Next fixes it when the app is built.
- The build needs network access, for npm and for the Google Fonts that `next/font` downloads.
- The server migrates the database before it answers, as in section 1. The health check polls `/api/ready`, and Caddy starts once it passes.
- The app runs as the image's `node` user (uid 1000), which owns `/data`.
- `docker-compose.dev.yml` runs the same image on port 3000, without Caddy.
- CI's `docker-smoke` job builds the image on an x86 and an ARM machine, signs up the owner, creates a project, restarts, and finds it again (`scripts/docker-smoke.mjs`).

### Node

```bash
npm ci
NEXT_PUBLIC_AUTH_ENABLED=true npm run build
PORT=3000 HOSTNAME=0.0.0.0 PRISMOS_DB=file:/var/lib/prismos/prismos.db \
  BETTER_AUTH_SECRET=<your secret> \
  BETTER_AUTH_URL=https://prismos.example.com \
  PRISMOS_SITE_URL=https://prismos.example.com \
  PRISMOS_OWNER_EMAIL=you@example.com \
  npm start
```

The build is standalone (`next.config.ts`), so `next start` is not supported. `npm start` copies `public/` and `.next/static/` beside the standalone server (`scripts/standalone-assets.mjs`) and runs it. The server binds to `HOSTNAME`, which containers set to their own name, so set it to `0.0.0.0`.

Generate the secret once (`openssl rand -base64 32`) and keep it: a new one ends every session. Put a TLS proxy in front; `Caddyfile` is a starting point.

Point an external uptime check at `/api/health` and have it alert unless it answers 200 with `"mode":"localStorage"` (or `"db"` in DB mode). Server errors log one JSON line each (`instrumentation.ts`): route, route type, digest and message, never headers, cookies or bodies. A failed database call logs SQLite's code and the table, never the values.

---

## 3. Environment Variables

| Variable | Required | Description |
|-|-|-|
| `PRISMOS_DB` | DB mode | `file:/data/prismos.db` or `libsql://your-db.turso.io` |
| `PRISMOS_DB_TOKEN` | Turso only | Auth token from Turso dashboard |
| `BETTER_AUTH_SECRET` | DB mode | Random 32-byte base64 string |
| `BETTER_AUTH_URL` | DB mode | Public URL of your deployment (no trailing slash), `https://` except on localhost. The server will not start without it; passkeys are bound to its host. |
| `PRISMOS_OWNER_EMAIL` | DB mode, until the first account | The email the first account must use; that account becomes the director. |
| `PRISMOS_TRUSTED_IP_HEADER` | Behind a proxy | The header your proxy sets to the client's address, such as `cf-connecting-ip` or `x-real-ip`, for sign-in rate limits. Unset, a single-address `x-forwarded-for` is read. |
| `PRISMOS_HSTS` | A host with other http pages | `off` leaves out the header that tells browsers to use only https for this host. Read at run time. |
| `PRISMOS_SITE_URL` | Public deploy | Public URL of the deployment, with `https://` and no trailing slash, for share-card links. Read at run time. Unset, it is `http://localhost:3000`; a value that is not an http(s) URL is logged and ignored. |
| `NEXT_PUBLIC_AUTH_ENABLED` | DB mode | `true` at build time. It switches the UI to sign-in and the API data layer. Any other value, `false` included, leaves auth off and the auth pages answer 404. |

Omitting `PRISMOS_DB` entirely disables DB mode: the app runs in localStorage-only mode with no auth. `.env.example` ships with `PRISMOS_DB` and `NEXT_PUBLIC_AUTH_ENABLED` commented out, so a copy of it runs the localStorage demo.

---

## 4. Passkeys Require HTTPS

WebAuthn/passkeys only work on secure origins. `BETTER_AUTH_URL` must be `https://` in production. `http://localhost` is the only allowed non-TLS origin (for local dev).

---

## 5. localStorage to DB Migration

When DB mode is first enabled, a director's first signed-in session copies the localStorage data of that browser into the database (`composition/data/migrate-localstorage.ts`). It runs once: to bring in another browser's data, export it there as JSON and import the file, which replaces the team's data.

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

DB mode starts empty. After the first start, optionally load the Cooper case-study demo portfolio:

```bash
PRISMOS_DB=file:./data/prismos.db npm run db:seed
```

This is idempotent — safe to run multiple times.

---

## 8. Backups

A file database holds the whole deployment. Copy it daily with SQLite's `VACUUM INTO`, which writes a consistent copy while the app runs, and keep the copies off the server.

On a Node install:

```bash
sqlite3 /var/lib/prismos/prismos.db "VACUUM INTO '/backup/prismos-$(date +%F).db'"
```

With Docker, where the image has no `sqlite3`:

```bash
day=$(date +%F)
docker compose exec -T prismos node -e "require('@libsql/client').createClient({ url: 'file:/data/prismos.db' }).execute(\"VACUUM INTO '/data/backup-$day.db'\").then(() => process.exit(0))"
docker compose cp prismos:/data/backup-$day.db ./backups/
docker compose exec -T prismos rm /data/backup-$day.db
```

Turso keeps its own history: restore to a new database at a point in time with `turso db create prismos-restored --from-db prismos --timestamp 2026-01-01T00:00:00Z`, then point `PRISMOS_DB` at it. How far back depends on the Turso plan.

Restore drill, monthly: copy a backup into an empty folder as `prismos.db`, start a second instance on it on another port, check that `/api/ready` answers and that the owner can sign in and see the portfolio, then stop it. To restore for real, stop the app, replace `prismos.db` (and delete `prismos.db-wal` and `prismos.db-shm` beside it), and start it again.
