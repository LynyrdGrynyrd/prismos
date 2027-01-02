# Self-Hosting Pippin

Pippin runs in one of two modes:

| Mode | Data | Accounts |
|-|-|-|
| **Browser mode**, the default | In each person's browser | None |
| **Team mode**, an experimental preview | One database on your server | Sign-in, roles, invites, two-factor |

The mode is fixed when the app is built, so each has its own image. `/api/health` calls them `localStorage` and `db`.

**Browser mode.** Build the revision you want from a clone. Open `http://<the machine>:3000` after starting it.

```bash
docker build --build-arg GIT_SHA="$(git rev-parse HEAD)" --build-arg NEXT_PUBLIC_AUTH_ENABLED=false -t pippin-browser .
docker run -d --name pippin --restart unless-stopped -p 3000:3000 -e PIPPIN_HSTS=off pippin-browser
```

The public demo can run newer code than the [published releases](https://github.com/LynyrdGrynyrd/pippin/releases). If you choose a prebuilt image, check that the [release workflow](https://github.com/LynyrdGrynyrd/pippin/actions/workflows/release.yml) published it. For a published version `X.Y.Z`, the browser image is `ghcr.io/lynyrdgrynyrd/pippin:X.Y.Z` and the team image ends in `:X.Y.Z-team`. Both support x86-64 and ARM64. A manual workflow run tests the builds only.

The server stores nothing, so there is nothing on it to back up: each person's backup is Export JSON in Settings, Data Management. The app works without a network once opened, except over plain http. `PIPPIN_HSTS=off` keeps the machine's other pages on http working: over https the app would ask browsers to use only https for that host, on every port.

The rest of this guide is about team mode.

- [Install](#install)
- [Bring in the team and the data](#bring-in-the-team-and-the-data)
- [Back up](#back-up)
- [Restore](#restore)
- [Update](#update), and go back
- [Move to another machine](#move-to-another-machine)
- [Someone cannot sign in](#someone-cannot-sign-in)
- [Keep an eye on it](#keep-an-eye-on-it)
- [Settings](#settings)
- [Without Docker](#without-docker)
- [How team mode behaves](#how-team-mode-behaves)
- [On your own computer, for development](#on-your-own-computer-for-development)

## Install

You need a Linux machine with Docker, a domain whose DNS points at it, and ports 80 and 443 open to the people who will use it. In a test, one core and 1 GB of memory carried 50 people and 300 projects. Building the image takes 2 GB of free memory.

```bash
git clone https://github.com/LynyrdGrynyrd/pippin pippin
cd pippin
cp .env.example .env
```

Set four lines in `.env`:

```bash
BETTER_AUTH_SECRET=<what `openssl rand -base64 32` prints>
BETTER_AUTH_URL=https://pippin.example.com
DOMAIN=pippin.example.com
PIPPIN_OWNER_EMAIL=you@example.com
```

Then start it:

```bash
docker compose up -d --build
```

Open the address and sign up with the email in `PIPPIN_OWNER_EMAIL`. That first account is the director. Then **take `PIPPIN_OWNER_EMAIL` out of `.env`** and run `docker compose up -d` once more: a server that ever starts on an empty database by mistake now stops, instead of offering the first account to whoever holds that address.

- **Keep a copy of `.env` with your backups.** The secret signs every session and encrypts the two-factor secrets. With a new one, everybody is signed out and nobody with two-factor gets in.
- Caddy gets the certificate for `DOMAIN` by itself, and replaces the header that says where a visitor comes from, which the sign-in limits count by.
- To run a published release, swap the `build:` block in `docker-compose.yml` for the `image:` line above it. Substitute the exact version you verified. The floating `:team` tag can change underneath you.
- The data is in the Docker volume `team-portfolio_data`, whatever folder you cloned into.

## Bring in the team and the data

- **People** join by invite. In Settings, Team, pick a role (Evaluator, Viewer or Director) and send the link yourself: there is no mail server. It works once, for 7 days, and is shown once.
- **Make a second director on the first day.** A director can let a locked-out colleague back in, and nobody can do that for the only one, except from the server.
- **Data** you already have in browser mode: export it there (Settings, Data Management, Export JSON) and import the file as a director. A director's first visit also copies what that browser holds for this address, once, and overwrites nothing.
- **To look around first**, choose Load Sample Data on the empty dashboard, and Start Fresh there when you are done.

## Back up

The server copies its database by itself, to `/data/backups` in the volume: every day, before all data is replaced, and before an update changes the database. It keeps 14 of each of the first two. Those copies undo a mistake. They do not survive the disk, so **one copy must leave the machine**.

From another computer that is on every day, on a schedule such as cron:

```bash
ssh you@server 'cd pippin && docker compose exec -T app node team-admin.mjs backup' > new.db && mv new.db pippin-$(date -I).db
```

It is a whole copy, made while people work. Keep the file as you would the data: password hashes and sessions are in it. Never copy `portfolio.db` itself from a running server: its latest changes are in the files beside it.

Look at a copy now and then, on the server:

```bash
docker compose exec -T app node team-admin.mjs check - < pippin-2027-01-15.db
```

It answers "It is whole: 12 accounts and 85 projects." To be sure, restore one on your own computer once a quarter: in a clone with the same `.env`, put `-f docker-compose.dev.yml` after `docker compose` in the commands below, then sign in at `http://localhost:3000`.

## Restore

```bash
docker compose stop app
docker compose run --rm -T --no-deps app node team-admin.mjs restore < pippin-2027-01-15.db
docker compose up -d
```

To take one of the server's own copies, list them and name one:

```bash
docker compose stop app
docker compose run --rm --no-deps app ls -l /data/backups
docker compose run --rm --no-deps app sh -c 'node team-admin.mjs restore < /data/backups/daily-2027-01-15.db'
docker compose up -d
```

`restore` checks the copy first and refuses one that is damaged, empty or from a newer version. The database it replaces stays in the volume as `portfolio-replaced-<time>.db`; delete it once you are sure.

A restore brings back that day's accounts too. Someone you removed since is a member again, with their sessions and API tokens, so look through Settings, Team.

## Update

1. Read the [changelog](../CHANGELOG.md). Record the current commit (`git rev-parse HEAD`) or image digest. The same version number can cover several unreleased builds.
2. Ask everyone to finish saving and close the app. Pause incoming edits while you update. [Back up](#back-up) the database off the server, run `team-admin.mjs check` on the copy and keep it with the matching configuration and commit. A JSON export alone omits the team's accounts.
3. Get the new version with `git pull --ff-only` or change the pinned team version in `docker-compose.yml`.
4. Run `docker compose pull caddy && docker compose up -d --build`, or with an image `docker compose pull && docker compose up -d`.
5. Confirm `https://<your address>/api/ready` returns HTTP 200 with `"mode":"db"`, `"authEnabled":true` and `"backups":"ok"`. Compare the reported revision, if present, with the build you selected. Sign in and verify an existing project, a saved scenario and the oldest and newest portfolio snapshots before reopening access.

**Compatibility.** Migrations 0063–0065 added scenario settings, idea promotion choices and portfolio snapshots. Migration 0066 separates team history from portfolio settings. Pippin runs pending migrations in order on startup.

Browser and team JSON exports use data format 1.12.0, shown in the file's `_version`. The data a browser stores carries the same number. Reload any older tabs before editing. Older builds refuse newer formats. For a browser rollback, keep an export from before the update and use a fresh profile to try the older build.

The [enterprise pilot](enterprise.md) adds weekly staffing and source excerpts to exports. Protect them like the source documents. Team audit history, accounts and access settings require a full database backup. See [hosting several companies](enterprise-hosting.md) for the separate deployments and identity settings.

Before migrating a file database with accounts the server also makes `/data/backups/before-<version>.db`. Allow the size of the database plus 50 MB of free disk space. If the copy fails, migration stops. Check `docker compose logs app`. A later migration using the same package version can replace that file.

**To go back**, stop incoming edits and take a separate copy of the updated database first. Restore the checked backup from immediately before this update only if the database changed and a rollback is needed. A restore discards later edits and brings back the earlier accounts. An older build refuses a database with unknown migrations. Run the restore with the current image before switching back.

```bash
docker compose stop app
docker compose run --rm -T --no-deps app node team-admin.mjs restore < pre-update.db
```

Use the actual filename of your verified copy in place of `pre-update.db`. Return to the recorded commit or image, start it as in step 4 and repeat step 5. Check team members and access tokens before allowing edits again.

## Move to another machine

1. On the old machine, stop people from saving: `docker compose stop caddy`. Then make a backup, as above.
2. On the new one, clone the repository and copy over `.env` and the backup.
3. `docker compose build app`, then the `run … restore` line above, then `docker compose up -d`.
4. Point the domain at the new machine. Keep the same address: passkeys belong to it. A new address needs `BETTER_AUTH_URL` and `DOMAIN` changed, and new passkeys.
5. When it works, `docker compose down` on the old one.

## Someone cannot sign in

| What happened | What to do |
|-|-|
| They forgot the password | A director opens Settings, Team, chooses Password Link on their row, and sends the link privately. It works once, for 24 hours, and a new one replaces it. Two-factor still asks. |
| They lost the phone | They sign in with one of the backup codes shown when they set two-factor up. Without one, a director chooses Turn Off beside their two-factor in Settings, Team. |
| The only director cannot get in | On the server, use the commands below. |
| The only director has left | On the server, `make-director` for someone else, who can then remove them. |
| They fear someone else is in their account | Security, in the user menu: Change Password signs out every other device. Then revoke tokens in Settings, API, and look through the passkeys: a new password does not end those. |

On the server:

```bash
docker compose exec app node team-admin.mjs people
docker compose exec app node team-admin.mjs password-link ann@example.com
docker compose exec app node team-admin.mjs two-factor-off ann@example.com
docker compose exec app node team-admin.mjs make-director ann@example.com
```

A director can take over any account with a password link, so the server logs one line for each link made, two-factor turned off and member removed, with the ids of both accounts.

## Keep an eye on it

- Point an uptime check at `https://<your address>/api/ready`. It answers 503 when the database does not answer, or when under 50 MB is free on its disk; `problem` says which. While it answers 503, `docker compose up` does not start Caddy: free some room first.
- Have it alert on the text `"backups":"failing"` too. That means the last two copies failed; the reason is in the log.
- `docker compose logs app` holds one JSON line for each server error: the route and the message, never what was sent. Docker keeps 30 MB of them.
- Turn on the machine's automatic security updates. For those inside the images, once a month: `docker compose pull caddy && docker compose build --pull && docker compose up -d`, or with an image `docker compose pull && docker compose up -d`.

## Settings

In `.env` for Docker Compose, which sets `PIPPIN_DB`, `PIPPIN_SITE_URL` and `PIPPIN_TRUSTED_IP_HEADER` itself. Put a comment on a line of its own: Compose reads one after an empty value as the value.

| Variable | Needed | What it is |
|-|-|-|
| `BETTER_AUTH_SECRET` | Team mode | At least 32 characters without a space. Never change it (see Install). |
| `BETTER_AUTH_URL` | Team mode | The address people type, with `https://` and no slash at the end. Only `http://localhost` may do without https. |
| `DOMAIN` | Docker Compose | The host in that address, which Caddy serves. |
| `PIPPIN_OWNER_EMAIL` | Until the first account | The only email that can make the first account, the director. |
| `PIPPIN_DB` | Team mode | `file:/data/portfolio.db`. Without it the server keeps no data. |
| `PIPPIN_TRUSTED_IP_HEADER` | Behind a proxy | The header in which your proxy puts the visitor's address, such as `cf-connecting-ip` or `x-real-ip`. The sign-in limits count by it. Unset, the server reads an `x-forwarded-for` that holds one address. |
| `PIPPIN_SITE_URL` | A public site | The address in the cards that links to it show. Unset, it is `http://localhost:3000`. |
| `PIPPIN_HSTS` | A host with other http pages | `off` stops asking browsers to use only https for this host. |
| `NEXT_PUBLIC_AUTH_ENABLED` | Team mode, when building | `true`, exactly. Any other value builds browser mode. |
| `PIPPIN_DB_TOKEN` | A remote database | Its token. |

**A remote database (Turso) is not tested.** The code takes a `libsql://` address in `PIPPIN_DB`, but the copies, the disk check and `team-admin.mjs` work on a file only, an import of a few hundred projects may run past Turso's limit on a transaction, and an open page reads often enough to outgrow a free plan. Use the file.

## Without Docker

Node 22 and a proxy with https in front, such as Caddy with the `Caddyfile` here.

```bash
npm ci
NEXT_PUBLIC_AUTH_ENABLED=true npm run build
PORT=3000 HOSTNAME=127.0.0.1 PIPPIN_DB=file:/var/lib/pippin/portfolio.db \
  BETTER_AUTH_SECRET=<your secret> \
  BETTER_AUTH_URL=https://pippin.example.com \
  PIPPIN_SITE_URL=https://pippin.example.com \
  PIPPIN_TRUSTED_IP_HEADER=x-forwarded-for \
  PIPPIN_OWNER_EMAIL=you@example.com \
  npm start
```

- `npm start` copies the static files beside the standalone server and runs it (`scripts/standalone-assets.mjs`); `next start` does not work with this build.
- Never expose the server without the proxy: a visitor could then name any address in the header, and the sign-in limits would not hold.
- The commands of `team-admin.mjs` are in `scripts/`. Run them as the user the server runs as, so the files stay its own:

```bash
PIPPIN_DB=file:/var/lib/pippin/portfolio.db node scripts/team-admin.mjs backup > pippin-$(date -I).db
```

`password-link` needs `BETTER_AUTH_URL` as well.

## How team mode behaves

**Roles.** A director changes everything and records gate decisions. An evaluator scores: one entry of their own in a project's PRISM evaluation, with the AI runs they add, and one row on a scorecard; the server refuses a change to anyone else's scores or to the rest of the project. A viewer reads and submits ideas. A director can add a rater by name for someone without an account; a member's own scores stay theirs to change. A director cannot change or remove their own account, so one always remains.

**Saving at the same time.** Every save names the version it was made from, and the server refuses one made from an older copy, so nobody writes over a colleague unseen. Two people who change different parts of one project both keep theirs. When both changed the same field, or one of them moved the project, the second is told and shown the first one's version.

**What colleagues do** shows on an open page within about 30 seconds. Nothing moves while a dialog, an edit form, the Fuzzy Pay-Off or Monte Carlo tab or a saved scenario is open, or an amount is typed and not saved. The brief and the charter take in a colleague's text field by field. Leaving a page asks first while a save is on its way, or while text in a brief or a charter is unsaved or waits for a choice.

**Replacing all data** (an import, Start Fresh, Clear All) is refused when a colleague stored something in the meantime. Undo works in that tab until it is closed or you sign out, for you alone. Once anyone has changed the data since, Undo refuses, and Settings, Data Management lists what putting it back would remove.

**Gate decisions** are stored with the project they moved, or not at all, with the account that recorded them. What was decided cannot be edited; a director can undo the latest one. The server refuses a project saved past a gate without one. A review nobody has recorded yet is a draft in its author's browser, and stays there after signing out.

**Sign-in** allows 3 tries in 10 seconds from one address. A password has at least 12 characters. A session lasts 7 days from its last use. Emails are not verified, since there is no mail server. Two-factor is each person's own choice, under Security in the user menu. Passkeys have not been tested since the last update of the sign-in library, so keep a password as well.

**API tokens** are made in Settings, API, for programs and AI agents (`docs/mcp.md`). A token reads what its maker sees. One made with "Read and change" can also add ideas and, while its maker is a director, risks, and change a project's facts; an evaluator's or a director's can also add PRISM scores as an AI rater. Each change is listed there with Undo. A token ends with its maker's account.

**Limits.** A single record or new snapshot may hold 2 MiB. The first copy of a browser portfolio into an empty team, a restore or a CSV update may hold 30 MiB. One idea may hold 32 KiB. A viewer or an evaluator may submit 50 ideas a day, by hand and by agent together, and the agents of one member may make 100 changes a day. Two server processes on one machine may share a database file.

**A record the app cannot read** is left out of its list. The page says how many, and nothing is exported or replaced until the row is repaired in the database; the log names the record and its fields.

## On your own computer, for development

```bash
npm install
npm run setup   # writes .env.local, creates data/
npm run dev     # http://localhost:3000
```

`npm run setup` turns team mode on, with a random secret and the database in `data/portfolio.db`. Skip it for browser mode. The server applies the migrations in `drizzle/` each time it starts. `npm run db:migrate` does it without a server, and `npm run db:seed` adds the Cooper case studies; both read `PIPPIN_DB` from the shell, not from `.env.local`.

`docker compose -f docker-compose.dev.yml up --build` runs the team image on `http://localhost:3000`, without Caddy. CI's `docker-smoke` job builds the same image on an x86 and an ARM machine, signs up an owner, restarts, signs in through Caddy, and restores a backup.
