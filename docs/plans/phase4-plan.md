# Phase 4: Database + Auth — Implementation Plan (v7, final)

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a persistence layer (SQLite via libsql) and authentication (Better Auth with passwords, TOTP 2FA, and passkeys) to PrismOS, enabling self-hosted deployment while preserving the zero-config localStorage demo mode. This replaces the previously planned Clerk + Turso direction with Better Auth + Drizzle/libsql.

**Architecture:** Two-mode persistence with environment-driven switching:
- **localStorage mode** (default): Zustand slices → `dal-client.ts` → `window.localStorage` (zero-config, no auth)
- **DB mode** (`PRISMOS_DB` set): Zustand slices → `dal-api.ts` → Next.js API routes (`app/api/dal/`) → `dal-server.ts` → Drizzle/libsql

The client-side store NEVER imports `@libsql/client` or Drizzle directly. In DB mode, client-side DAL calls go through Next.js API routes (thin wrappers around the server DAL). This is required because `@libsql/client` cannot run in the browser (see `docs/architecture/persistence.md:67-73`).

**Tech Stack:** `better-auth` + `@better-auth/passkey` (auth, replaces Clerk), `@libsql/client` (already installed), `drizzle-orm` + `drizzle-kit` (ORM + migrations, replaces raw Turso client), Zod 3.x (validation), React Hook Form (auth forms), shadcn/ui (auth UI).

**Model routing:** haiku for types/schemas/simple config, sonnet for lib/store/UI/Drizzle schemas, opus for orchestration only.

**Skills used:** `@better-auth/skills/create-auth-skill`, `@martinholovsky/database-design-expert`, `code-simplifier:code-simplifier` (end of each phase).

---

## Review Fixes Applied

### Round 1 — 28 fixes from 4 agents (security, database, architect, docker)

#### Security Engineer (7 fixes)
1. Better Auth plugin imports: use `better-auth/plugins` barrel export for `twoFactor`; passkey is separate `@better-auth/passkey` package
2. `betterAuth()` must include `secret` (from `BETTER_AUTH_SECRET`) and `baseURL` (from `BETTER_AUTH_URL`)
3. Middleware uses `auth.api.getSession({ headers })`, not raw cookie parsing
4. Zod `safeParse` on DAL writes (not just reads) — enforce schema before every `INSERT`/`UPDATE`
5. Auth guard uses `NEXT_PUBLIC_AUTH_ENABLED` flag (not `PRISMOS_DB` which is server-only)
6. Passkey plugin configured with `rpID` (derived from `BETTER_AUTH_URL` hostname) and `rpName: 'PrismOS'`
7. `twoFactors.backupCodes` column is `text`, not JSON — Better Auth serializes internally

#### Database Optimizer (8 fixes)
1. `projects` table: extract `status`, `stage`, `processVariant`, `trackType`, `trl`, `innovationType` as first-class indexed columns (not in JSON blob) — critical for pipeline filtering
2. `gateReviews` table: add `attendees` JSON column
3. `postLaunchReviews`: add `lessonTags` JSON column, verify all PostLaunchReviewSchema fields present
4. `scenarios` table: add `resourceUnit` text column
5. Replace `scenarios.includedProjectIds` JSON with `scenarioProjects` junction table
6. FK constraints: `gateReviews.projectId → projects.id ON DELETE CASCADE`, `postLaunchReviews.projectId → projects.id ON DELETE CASCADE`
7. `db/client.ts`: execute `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA synchronous = NORMAL` on every connection
8. Migrations: use `drizzle-kit generate` only (never `push`); commit generated SQL to version control

#### Architect (6 fixes)
1. Extend existing `repo/types.ts` with PrismOS entity types instead of creating parallel DAL — rename to `lib/dal.ts` for clarity but reuse the `Repository` pattern
2. Separate `create` (generates ID, returns record) from `update` (patches existing) — `upsert` only where client owns ID generation
3. Zustand async pattern: Immer produces sync state update (optimistic), then DAL call outside the producer with `.catch(toast.error)`
4. DAL factory: split into `lib/dal-server.ts` (Drizzle, server-only) and `lib/dal-client.ts` (localStorage, client-only) — prevents `window`/`process.env` collisions in App Router
5. DAL singleton: document testability trade-off; tests can swap via `setDALInstance(mockDal)` before store operations
6. `isFirstVisit()` in DB mode: check `dal.projects.list().length === 0` instead of reading localStorage; auto-seed demo data on first `loadPrismData()` when DB is empty

#### Docker Expert (7 fixes)
1. Dockerfile: explicitly `COPY drizzle ./drizzle` in runtime stage — standalone output doesn't include it
2. `db/client.ts`: `PRAGMA journal_mode = WAL` (also caught by DB reviewer — covered above)
3. Migrations: run in `server.js` custom entry point on container startup (not client-side StoreProvider) — `node db/migrate.js && node server.js`
4. `docker-compose.yml`: add healthcheck (`wget -qO- http://localhost:3000/api/health`) + create `/api/health` route
5. `.env.example`: document `openssl rand -base64 32` for `BETTER_AUTH_SECRET` generation
6. Add `docker-compose.dev.yml` with Compose Watch + source mounts
7. **TLS hard blocker for passkeys**: add Caddy reverse proxy service to docker-compose with automatic Let's Encrypt; `BETTER_AUTH_URL` must be `https://`, not `http://localhost`

### Round 2 — 10 fixes from 3 agents (better-auth validator, chaos engineer, DX optimizer)

#### Better Auth Skill Validator (3 fixes)
1. **`@better-auth/passkey` is a separate npm package** — not in `better-auth/plugins` barrel. Must `npm install @better-auth/passkey` and import `{ passkey }` from `@better-auth/passkey`
2. **Run `npx @better-auth/cli generate`** in Task 1.1 to produce exact auth table schemas matching Better Auth's expected column names — OR hand-code with pinned column names (`emailVerified` not `email_verified`). CLI approach is safer.
3. **Verify `twoFactor` config**: confirm option key is `issuer` (not `appName` or `otpOptions.issuer`) by checking skill docs at implementation time

#### Chaos Engineer (4 fixes)
4. **🔴 localStorage→SQLite migration path**: On first DB-mode boot with empty DB, check localStorage for existing PrismOS keys (`prismos-prism-projects`, `prismos-prism-ideas`, etc.) and import them into SQLite before clearing. Gate on a `prismos-migration-done` flag in DB settings table. Add as Task 3.4.
5. **🔴 Fire-and-forget error handling**: All DAL calls after Immer mutations must use `.catch(err => toast.error('Save failed'))` — not bare `void`. Zustand holds optimistic state; silent failures cause data loss on reload.
6. **🔴 Startup env validation**: In `server.js`, before running migrations or starting Next.js, validate: if `PRISMOS_DB` is set, `BETTER_AUTH_SECRET` must also be set. Throw human-readable error with fix command: `"Run: openssl rand -base64 32"`.
7. **🟡 Docker healthcheck timing**: `start_period: 30s, interval: 5s, retries: 10` — gives migrations time before Docker marks container unhealthy.

#### DX Optimizer (3 fixes)
8. **Add `npm run setup` script** (Task 6.1): Interactive script that scaffolds `.env.local` from `.env.example`, generates `BETTER_AUTH_SECRET` via `openssl rand -base64 32`, writes `PRISMOS_DB=file:./data/prismos.db`, and sets `NEXT_PUBLIC_AUTH_ENABLED=true`. Reduces first-run from 5 manual steps to 1.
9. **Add `docs/self-hosting.md`** (Task 6.3): Covers local dev → Docker → production path, env var reference, Caddy/TLS setup, passkey domain binding caveat.
10. **Passkey enrollment localhost warning**: `PasskeyEnrollDialog` shows banner when `window.location.hostname === 'localhost'`: "Passkeys registered here will only work on localhost."

### Round 3 — 10 fixes from 3 agents (drizzle compat, zustand migration, next.js auth)

#### Drizzle/libsql Compatibility (3 fixes)
1. **`scenarioProjects` junction table missing CASCADE** — add `ON DELETE CASCADE` to both `scenarioProjects.scenarioId` and `scenarioProjects.projectId` FKs. Deleting a scenario or project must clean up junction rows.
2. **Drizzle SQLite does NOT auto-serialize JSON** — `text()` columns are raw strings. DAL must explicitly `JSON.stringify()` on write and `JSON.parse()` on read for every JSON column (financials, prismEvaluations, gateDecisions, canvas, attendees, deliverables, lessonTags, settings.value, portfolios.settings). Document this in Task 2.3.
3. **`Scenario.includedProjectIds` type mismatch** — TypeScript type is `string[]`, plan replaces with junction table. DAL `scenarios.list()` must reconstruct `includedProjectIds` array from junction table query. localStorage DAL must also handle existing scenarios that carry the raw array field.

#### Zustand Migration Pattern (5 fixes)
4. **`loadPrismData` race condition** — add `isLoading` deduplication flag. If `loadPrismData` is already in progress, skip the second call. Prevents two components calling it simultaneously from causing last-write-wins on `set()`.
5. **DAL singleton is client-only** — module-level singleton won't be initialized in server components (separate module instance in RSC). The DAL provider must be scoped to client-side only (`'use client'` in `store/dal-provider.ts`). Server-side code (API routes, server actions) must create its own DAL instance via `createDrizzleDAL()` directly, not via the singleton.
6. **`prism-storage.ts` migration order** — migrate `prism-storage.ts` LAST (after all individual slices are migrated in Tasks 3.1-3.2) to avoid partial-migration window where slices still calling `saveProjectsToStorage` trigger full `bulkCreate` rewrites instead of single-record updates.
7. **`migrateLocalStorageToDb()` async lifecycle** — add mounted-flag guard to the `useEffect` in StoreProvider. Check `isMounted` ref before calling `toast.success()` or `loadPrismData()` to prevent setState-after-unmount.
8. **Array-save→single-record migration completeness** — ensure ALL mutation paths in `prism-project-slice.ts` are migrated: `addProject` → `dal.projects.create()`, `importProjects` → `dal.projects.bulkCreate()`, `updateProject` → `dal.projects.update()`, `deleteProject` → `dal.projects.delete()`. No path should fall through to the old full-array save pattern.

#### Next.js Middleware + Auth (2 fixes)
9. **Auth middleware self-referential fetch** — `auth.api.getSession()` internally hits `/api/auth/get-session`, which loops back through middleware. Fix: middleware must bypass ALL `/api/auth/*` paths BEFORE calling `getSession()`. The matcher config must exclude `/api/auth(.*)` so the middleware function is never invoked for auth endpoints.
10. **`next.config.ts` missing `output: 'standalone'`** — Docker plan requires standalone output but the config doesn't set it. Add `output: 'standalone'` to `next.config.ts` in Task 6.1. Also rename custom entry from `server.js` to `start.js` to avoid naming conflict with Next.js standalone's own `server.js`.

---

## Architectural Clarifications (v5)

Four architectural blockers identified during final review and resolved below.

### AC-1: Client→Server DB Transport

**Problem:** `@libsql/client` cannot run in the browser. The plan defined `dal-client.ts` (localStorage) and `dal-server.ts` (Drizzle), but the browser Zustand store calls the DAL directly from `StoreProvider` — which is a `'use client'` component. In DB mode, there's no way for the client to reach the server DAL.

**Resolution:** Add a third DAL implementation: `dal-api.ts` — a client-side adapter that calls Next.js API routes. These API routes are thin wrappers around `dal-server.ts`.

```
localStorage mode:  StoreProvider → dal-client.ts → window.localStorage
DB mode:            StoreProvider → dal-api.ts → fetch('/api/dal/...') → dal-server.ts → Drizzle/libsql
```

New files:
- `lib/dal-api.ts` — client-side DAL that calls `fetch('/api/dal/projects')`, etc.
- `app/api/dal/projects/route.ts` — GET (list), POST (create)
- `app/api/dal/projects/[id]/route.ts` — GET, PATCH, DELETE
- `app/api/dal/ideas/route.ts` + `[id]/route.ts`
- `app/api/dal/gate-reviews/route.ts` + `[id]/route.ts`
- `app/api/dal/scenarios/route.ts` + `[id]/route.ts`
- `app/api/dal/post-launch-reviews/route.ts` + `[id]/route.ts`
- `app/api/dal/portfolio/route.ts`
- `app/api/dal/settings/route.ts`

All API routes require auth session in DB mode. Added as Task 2.4.

The factory becomes:
```typescript
// lib/dal-factory.ts (client-side only)
export function createDAL(): DataAccessLayer {
  if (typeof window === 'undefined') throw new Error('Use createDrizzleDAL() on server');
  const dbMode = process.env.NEXT_PUBLIC_AUTH_ENABLED;
  if (!dbMode) return createLocalStorageDAL();   // dal-client.ts
  return createApiDAL();                          // dal-api.ts
}
```

### AC-2: Replaces Clerk + Turso (Explicit Stack Decision)

**Decision:** Phase 4 **replaces** the previously planned Clerk + raw Turso direction with Better Auth + Drizzle ORM.

**Rationale:**
- Clerk is SaaS-only — incompatible with self-hosted deployment goal
- Better Auth is self-hosted, OSS, and supports passkeys + TOTP natively
- Drizzle ORM over raw `@libsql/client` gives schema management + migrations
- The underlying libsql transport is unchanged (still SQLite, still supports Turso URLs)

**Cleanup tasks added to Layer 0 (new, runs first):**
- Remove `@clerk/nextjs` from `package.json`
- Remove Clerk CSP rules from `next.config.ts`
- Delete `lib/use-permission.ts` (Clerk-specific `getUserRole` from `publicMetadata`)
- Delete `components/providers/sign-out-cleanup.tsx` (Clerk-specific)
- Replace `middleware.ts` Clerk passthrough with clean stub
- Update `CLAUDE.md` tech stack table: Clerk → Better Auth, Turso → Drizzle/libsql
- Update `docs/ROADMAP.md` to reflect stack change
- Update `docs/architecture/persistence.md` to reflect Drizzle DAL + API route pattern

### AC-3: Legacy Slice / Data Model Resolution

**Current state:** The store mounts BOTH legacy PIC fork slices (`createProjectSlice`, `createIdeasSlice`, etc.) and PrismOS slices (`createPrismProjectSlice`, etc.). They coexist:
- `state.projects` (legacy `Project[]` from `repo/types.ts`, used by `use-filtered-projects.ts`)
- `state.prismProjects` (PrismOS `PrismProject[]`, used by PrismOS UI)

**Decision for Phase 4:** PrismOS slices are the migration target. Legacy slices are **left untouched** — they still work via localStorage through the existing repo abstraction. Phase 4 only migrates PrismOS slices to the DAL.

**Why not delete legacy slices now:**
- Some UI components (`use-filtered-projects.ts`, dashboard widgets from the PIC fork) still read `state.projects`
- Full legacy cleanup is a separate initiative (tracked as "legacy slice deprecation" in Phase 5)
- Drizzle schema only covers PrismOS entity types, not legacy `Project`/`Idea`/`FundingOpportunity`

**Naming clarity in Drizzle schema:**
- DB table `projects` stores PrismOS `PrismProject` objects (not legacy `Project`)
- DB table `ideas` stores PrismOS `IdeaModel` objects (not legacy `Idea`)
- This is fine because DB mode is PrismOS-only; legacy slices only run in localStorage mode

### AC-4: Auth Bootstrap / Access Control

**Problem:** The plan adds sign-up UI but defers roles/teams/orgs. The existing `lib/permissions.ts` assumes director/evaluator/viewer roles read from Clerk `publicMetadata`. Questions: who creates the first admin? Are sign-ups open? What happens to role-based permissions?

**Resolution — Single-user-first model:**

**Sign-up policy: first-user bootstrap, then invite-only forever.**

Single rule, evaluated server-side on every sign-up attempt:

```
if (userCount === 0) → allow, assign role: 'director'
else if (validInviteToken) → allow, assign role from token
else → reject: "Registration requires an invite link."
```

No `allowSignUp` flag. No public registration. No exceptions.

1. **First user is admin.** When the `user` table is empty, the first person to sign up is automatically assigned `role: 'director'`. No invite token required.

2. **All subsequent users require an invite token.** The admin creates invite tokens via a settings panel. Each token specifies a role (`evaluator` or `viewer`). Tokens are single-use and have an optional expiration.

3. **`/sign-up` always shows the full form** (email, password, name, invite token field) with helper text: "Leave blank if you are the first user. Otherwise, paste the invite link from your administrator." `/sign-up?token=xxx` pre-fills the token field. Server-side validation is the single source of truth — the form itself does no preflight checks.

4. **`lib/permissions.ts` migration:**
   - Replace `getUserRole(publicMetadata)` (Clerk-specific) with `getUserRole(session.user)` (reads `role` from Better Auth user table)
   - The `UserRole` type and `ROLE_PERMISSIONS` map remain unchanged
   - Admin assigns roles via invite tokens (Phase 4 MVP)
   - Default role for invited users: `'evaluator'`

5. **Scope for Phase 4:** Admin (first user) + invite-only sign-up + role assignment. Full org/team hierarchy deferred to Phase 5.

New files:
- `app/api/dal/invites/route.ts` — POST (admin creates invite), GET (list)
- `components/auth/InviteForm.tsx` — admin-only invite token generator
- `db/schema.ts` adds `inviteTokens` table: `id`, `token`, `role`, `createdBy`, `usedBy`, `expiresAt`

---

## Scope

### What's In

1. **Drizzle schema** for all PrismOS entities with first-class filterable columns + JSON for complex nested objects
2. **Better Auth tables** via CLI-generated schema OR hand-coded with pinned column names
3. **Data-access layer (3 implementations):** localStorage (client), API-route proxy (client→server), Drizzle (server)
4. **DAL API routes** — thin Next.js route handlers wrapping server DAL, auth-gated
5. **localStorage→SQLite migration** — one-time import on first DB-mode boot
6. **Better Auth** — email/password, TOTP 2FA, passkeys, session management (replaces Clerk)
7. **Auth UI** — sign-in, sign-up (invite-only), MFA setup, passkey enrollment, protected routes
8. **Auth bootstrap** — first user = admin (auto-director), invite-only forever after, no public registration
9. **Clerk cleanup** — remove all Clerk dependencies, CSP rules, permission hooks
10. **Environment switching** — `PRISMOS_DB=localStorage|file:./data/prismos.db|libsql://turso-url`
11. **Migration tooling** — Drizzle Kit generate + server-side migration runner + env validation
12. **Docker compose** for self-hosted deployment with Caddy TLS reverse proxy
13. **Self-hosting guide** — `docs/self-hosting.md`
14. **Setup script** — `npm run setup` for first-run DX

### What's NOT In (deferred to Phase 5)

- Multi-user organizations / teams / org switching
- Full user management panel (Phase 4 has invite tokens only)
- Legacy PIC fork slice migration to DB (they continue using localStorage via repo abstraction)
- Real-time collaborative gate reviews
- Multi-portfolio management
- API for external integrations

---

## File Structure

### New Files

| File | Responsibility | Model |
|-|-|-|
| `drizzle.config.ts` | Drizzle Kit config | haiku |
| `db/schema.ts` | All Drizzle tables: PrismOS entities (first-class columns) + Better Auth tables (from CLI or hand-coded) + junction tables | sonnet |
| `db/client.ts` | libsql client factory with SQLite PRAGMAs (WAL, FK, sync) | haiku |
| `db/migrate.ts` | Server-side migration runner (called from `server.js`, NOT client-side) | haiku |
| `db/seed.ts` | Seed demo data — idempotent, checks `projects.list().length === 0` | sonnet |
| `start.js` | Custom Node.js entry: validates env → runs migrations → starts Next.js (renamed from server.js to avoid standalone conflict) | haiku |
| `scripts/setup.ts` | Interactive first-run setup: scaffolds `.env.local`, generates secret, sets DB path | haiku |
| `lib/auth.ts` | Better Auth server config: `secret`, `baseURL`, `rpID`, `rpName`, `twoFactor`, passkey from `@better-auth/passkey` | sonnet |
| `lib/auth-client.ts` | Better Auth client config | haiku |
| `lib/env-check.ts` | Startup validation: required env vars when DB mode active | haiku |
| `lib/dal.ts` | DAL interface — new file, inspired by `repo/types.ts` Repository pattern but independent. Separate `create`/`update`, Zod safeParse on writes | sonnet |
| `lib/dal-client.ts` | DAL implementation: localStorage (client-only, uses `window`) | sonnet |
| `lib/dal-api.ts` | DAL implementation: API-route proxy for DB mode (client-side, calls `fetch('/api/dal/...')`) | sonnet |
| `lib/dal-server.ts` | DAL implementation: Drizzle/libsql (server-only, uses `process.env`) | sonnet |
| `lib/dal-factory.ts` | Factory: returns `dal-client` or `dal-api` based on `NEXT_PUBLIC_AUTH_ENABLED` (client-only) | haiku |
| `app/api/dal/projects/route.ts` | DAL API: GET (list), POST (create) — auth-gated | sonnet |
| `app/api/dal/projects/[id]/route.ts` | DAL API: GET, PATCH, DELETE — auth-gated | sonnet |
| `app/api/dal/ideas/route.ts` + `[id]/route.ts` | DAL API for ideas | sonnet |
| `app/api/dal/gate-reviews/route.ts` + `[id]/route.ts` | DAL API for gate reviews | sonnet |
| `app/api/dal/scenarios/route.ts` + `[id]/route.ts` | DAL API for scenarios | sonnet |
| `app/api/dal/post-launch-reviews/route.ts` + `[id]/route.ts` | DAL API for post-launch reviews | sonnet |
| `app/api/dal/portfolio/route.ts` | DAL API for portfolio (GET, PUT) | sonnet |
| `app/api/dal/settings/route.ts` | DAL API for settings (GET, PUT) | haiku |
| `app/api/dal/invites/route.ts` | Invite token CRUD (admin-only) | sonnet |
| `lib/migrate-localstorage.ts` | One-time localStorage→SQLite importer (reads browser localStorage, writes via DAL) | sonnet |
| `lib/__tests__/dal-server.test.ts` | DAL Drizzle tests (in-memory SQLite) | sonnet |
| `lib/__tests__/dal-client.test.ts` | DAL localStorage tests | sonnet |
| `app/api/auth/[...all]/route.ts` | Better Auth API route handler (GET/POST via `toNextJsHandler(auth)`) | haiku |
| `app/api/health/route.ts` | Health check endpoint for Docker | haiku |
| `components/auth/SignInForm.tsx` | Email/password sign-in + passkey button | sonnet |
| `components/auth/SignUpForm.tsx` | Registration form | sonnet |
| `components/auth/MfaSetupDialog.tsx` | TOTP QR + verify + backup codes display | sonnet |
| `components/auth/PasskeyEnrollDialog.tsx` | Passkey registration + list + delete + localhost warning banner | sonnet |
| `components/auth/UserMenu.tsx` | Sidebar footer avatar dropdown | sonnet |
| `components/auth/AuthGuard.tsx` | Route protection — reads `NEXT_PUBLIC_AUTH_ENABLED`, not `PRISMOS_DB` | haiku |
| `components/auth/InviteForm.tsx` | Admin-only invite token generator | sonnet |
| `app/sign-in/page.tsx` | Sign-in route | haiku |
| `app/sign-up/page.tsx` | Sign-up route | haiku |
| `app/auth/mfa-setup/page.tsx` | MFA setup route | haiku |
| `middleware.ts` | Auth session check via `auth.api.getSession({ headers })` | haiku |
| `Dockerfile` | Multi-stage standalone build, copies `drizzle/` explicitly | haiku |
| `docker-compose.yml` | PrismOS + Caddy reverse proxy + healthcheck (start_period: 30s) | haiku |
| `docker-compose.dev.yml` | Dev mode with Compose Watch + source mounts | haiku |
| `.env.example` | All env vars documented with generation commands | haiku |
| `docs/self-hosting.md` | Local dev → Docker → production guide, env var reference, TLS/passkey caveats | sonnet |
| `e2e/auth.spec.ts` | Auth E2E tests | sonnet |

### Modified Files

| File | Changes | Model |
|-|-|-|
| `repo/types.ts` | **Not modified** — legacy PIC fork interface, left untouched. PrismOS DAL interface is the new `lib/dal.ts`. |
| `store/prism-project-slice.ts` | Replace localStorage with DAL; fix `isFirstVisit()` for DB mode; `.catch(toast.error)` on all DAL calls | sonnet |
| `store/prism-storage.ts` | Delegate to DAL singleton | haiku |
| `store/scenario-slice.ts` | Replace localStorage with DAL; `.catch(toast.error)` | sonnet |
| `store/post-launch-review-slice.ts` | Replace localStorage with DAL; `.catch(toast.error)` | sonnet |
| `store/gate-review-slice.ts` | Replace localStorage with DAL; `.catch(toast.error)` | sonnet |
| `store/prism-portfolio-slice.ts` | Replace localStorage with DAL; portfolio config (strategic buckets, discount rate, Ps model) is shared data | sonnet |
| `store/settings-slice.ts` | **NOT migrated** — stays in localStorage. UI prefs (theme, tourCompleted) are device-local, not shared data. |
| `components/providers/StoreProvider.tsx` | DAL init + localStorage migration check + auth session check (conditional) | sonnet |
| `components/shared/Sidebar.tsx` | Add UserMenu to footer | haiku |
| `components/shared/AppShell.tsx` | Wrap with AuthGuard when `NEXT_PUBLIC_AUTH_ENABLED` | haiku |
| `CLAUDE.md` | Phase 4 shipped features | haiku |
| `docs/ROADMAP.md` | Mark Phase 4 shipped | haiku |
| `next.config.ts` | Add `output: 'standalone'`, remove Clerk CSP rules | haiku |
| `package.json` | Add better-auth, @better-auth/passkey, drizzle-orm, drizzle-kit, @simplewebauthn/*; REMOVE @clerk/nextjs | haiku |
| `lib/permissions.ts` | Replace `getUserRole(publicMetadata)` (Clerk) with `getUserRole(session.user)` (Better Auth) | sonnet |
| `middleware.ts` | Replace Clerk passthrough with Better Auth session check | haiku |
| `docs/architecture/persistence.md` | Update to reflect Drizzle DAL + API route pattern | haiku |

### Deleted Files (Clerk cleanup — Layer 0)

| File | Reason |
|-|-|
| `lib/use-permission.ts` | Clerk-specific, replaced by `lib/permissions.ts` migration |
| `components/providers/sign-out-cleanup.tsx` | Clerk-specific sign-out handler |

---

## Key Architecture Decisions

### 1. Zustand + Async DAL Pattern (with error handling)

```typescript
// Immer produce is synchronous (optimistic update)
set(produce((state: AppStore) => {
  state.prismProjects.push(project);
}));
// DAL call outside the producer — catch errors, toast on failure
getDAL().projects.create(project).catch(err => {
  console.error('DAL write failed:', err);
  toast.error('Save failed — your changes may not persist. Refresh to recover.');
});
```

### 2. Three-DAL Architecture

```
lib/dal-client.ts  → window.localStorage       → localStorage mode (default)
lib/dal-api.ts     → fetch('/api/dal/...')      → DB mode, client-side (StoreProvider, Zustand slices)
lib/dal-server.ts  → drizzle/libsql            → DB mode, server-side (API routes only)
lib/dal-factory.ts → NEXT_PUBLIC_AUTH_ENABLED?  → returns dal-client or dal-api (client-only)

API route layer (app/api/dal/):
  → Validates auth session
  → Calls dal-server.ts
  → Returns JSON
```

### 3. Auth Conditional on NEXT_PUBLIC_AUTH_ENABLED

```
PRISMOS_DB not set → localStorage mode → no auth → NEXT_PUBLIC_AUTH_ENABLED absent
PRISMOS_DB set     → DB mode           → auth required → NEXT_PUBLIC_AUTH_ENABLED=true
```

### 4. Projects Table: Hybrid Columns

```sql
-- First-class columns (indexed, filterable)
status TEXT NOT NULL, stage TEXT NOT NULL, processVariant TEXT, trackType TEXT,
trl INTEGER, innovationType TEXT, gateNumber INTEGER

-- JSON columns (complex nested objects, loaded as blob)
financials TEXT, prismEvaluations TEXT, gateDecisions TEXT, canvas TEXT
```

### 5. Docker with Caddy for TLS (passkey requirement)

```yaml
services:
  caddy:
    image: caddy:2-alpine
    ports: ["80:80", "443:443"]
    volumes: ["./Caddyfile:/etc/caddy/Caddyfile", "caddy-data:/data"]
  prismos:
    build: .
    expose: ["3000"]  # internal only, Caddy fronts it
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 5s
      retries: 10
      start_period: 30s
    environment:
      - PRISMOS_DB=file:/data/prismos.db
      - BETTER_AUTH_URL=https://your-domain.com  # MUST be https for passkeys
```

### 6. localStorage→SQLite Migration (one-time)

```
First DB-mode boot → StoreProvider detects DB empty + localStorage has data →
  calls migrateLocalStorageToDb() → reads all prismos-* keys →
  writes via DAL.create() → sets 'prismos-migration-done' in DB settings →
  never runs again
```

### 7. Startup Env Validation

```javascript
// start.js — before migrations or Next.js
if (process.env.PRISMOS_DB && process.env.PRISMOS_DB !== 'localStorage') {
  if (!process.env.BETTER_AUTH_SECRET) {
    console.error('ERROR: BETTER_AUTH_SECRET is required when PRISMOS_DB is set.');
    console.error('Generate one: openssl rand -base64 32');
    process.exit(1);
  }
}
```

### 8. JSON Column Serialization (Drizzle SQLite)

```typescript
// DAL write — must stringify before Drizzle insert/update
await db.insert(projects).values({
  ...project,
  financials: JSON.stringify(project.financials),
  prismEvaluations: JSON.stringify(project.prismEvaluations),
  // ... all JSON columns
});

// DAL read — must parse after Drizzle select
const row = await db.select().from(projects).where(eq(projects.id, id));
return {
  ...row,
  financials: row.financials ? JSON.parse(row.financials) : null,
  // ... all JSON columns, then Zod safeParse
};
```

### 9. loadPrismData Deduplication

```typescript
// In prism-project-slice.ts
let _isLoading = false;
loadPrismData: async () => {
  if (_isLoading) return; // skip concurrent calls
  _isLoading = true;
  try {
    const dal = getDAL();
    const [projects, ideas, portfolio] = await Promise.all([...]);
    set(produce((state) => { /* ... */ }));
  } finally {
    _isLoading = false;
  }
}
```

### 10. DAL Singleton Scope

```
Client-side (Zustand slices, StoreProvider):
  → store/dal-provider.ts ('use client') → getDAL() singleton

Server-side (API routes, server actions):
  → createDrizzleDAL(getDbClient()) — fresh instance per request
  → Do NOT import from dal-provider.ts
```

---

## File Ownership Rules

| Hot File | Owned By Tasks | Constraint |
|-|-|-|
| `db/schema.ts` | 1.1 | Single owner |
| `lib/dal.ts` | 2.1 | Single owner |
| `store/prism-project-slice.ts` | 3.1 | Single owner |
| `store/index.ts` | 3.1, 3.2 | Sequential |
| `components/providers/StoreProvider.tsx` | 3.4, 5.4 | Sequential |
| `components/shared/Sidebar.tsx` | 5.4 | Single owner |
| `middleware.ts` | 4.2 | Single owner |

### Safe Parallel Groups

- **Layer 0**: Task 0.1 — single (must complete before all other layers)
- **Layer 1**: Tasks 1.1, 1.2 are in separate files — parallel-safe
- **Layer 2**: Tasks 2.1, 2.2, 2.3 parallel; Task 2.4 depends on 2.1 + 2.3 (sequential after)
- **Layer 3**: Tasks 3.1 → 3.2 → 3.3 → 3.4 — sequential (shared store + StoreProvider)
- **Layer 4**: Tasks 4.1, 4.2 parallel; Task 4.3 sequential after (depends on 4.1 for `lib/auth.ts`)
- **Layer 5**: Tasks 5.1, 5.2 parallel; 5.3, 5.4 sequential after
- **Layer 6**: Tasks 6.1, 6.2, 6.3 — parallel-safe
- **Layer 7**: Task 7.1 — single

---

## Layer 0: Clerk Cleanup + Stack Alignment

> Remove Clerk dependencies and align docs to the new Better Auth + Drizzle stack. Runs before any new code.

### Task 0.1 — Remove Clerk + Update Docs (haiku)

**Files:**
- Delete: `lib/use-permission.ts`
- Delete: `components/providers/sign-out-cleanup.tsx`
- Modify: `package.json` — remove `@clerk/nextjs`
- Modify: `next.config.ts` — remove Clerk CSP domains (`*.clerk.accounts.dev`, `*.clerk.com`)
- Modify: `middleware.ts` — replace Clerk passthrough stub with empty export (will be replaced in Task 4.2)
- Modify: `CLAUDE.md` — update tech stack table: `Auth (opt-in): Better Auth` (was Clerk), `Persistence (opt-in): Drizzle/libsql` (was raw Turso)
- Modify: `docs/ROADMAP.md` — update Phase 4 description
- Modify: `docs/architecture/persistence.md` — update Turso migration path to reflect Drizzle DAL + API route pattern

- [ ] **Step 1: Remove Clerk package**

```bash
npm uninstall @clerk/nextjs
```

- [ ] **Step 2: Delete Clerk-specific files**

Delete `lib/use-permission.ts` and `components/providers/sign-out-cleanup.tsx`. Verify no other files import them.

- [ ] **Step 3: Clean next.config.ts**

Remove Clerk domains from CSP header. Add `output: 'standalone'` for Docker.

- [ ] **Step 4: Update docs**

- `CLAUDE.md`: Auth row → `Better Auth (self-hosted, passkeys, TOTP)`; Persistence row → `Drizzle ORM + libsql (SQLite/Turso)`
- `docs/ROADMAP.md`: Phase 4 description reflects Better Auth + Drizzle
- `docs/architecture/persistence.md`: Update "Future: Turso Migration Path" to describe the three-DAL architecture (dal-client, dal-api, dal-server) and API route intermediary pattern

- [ ] **Step 5: `npx tsc --noEmit`** — verify no broken imports

- [ ] **Step 6: Commit** (`refactor: remove Clerk, align docs to Better Auth + Drizzle stack`)

---

## BUILD GATE 0

```bash
npx tsc --noEmit
```

---

## Layer 1: Database Schema + Client

> Drizzle schema definitions and libsql client factory. No auth yet.

### Task 1.1 — Drizzle Schema (sonnet)

**Files:**
- Create: `db/schema.ts`
- Create: `drizzle.config.ts`

- [ ] **Step 1: Install dependencies**

```bash
npm install drizzle-orm @better-auth/passkey
npm install -D drizzle-kit
```

- [ ] **Step 2: Generate Better Auth schema**

```bash
npx @better-auth/cli generate --output db/auth-schema.ts
```

Review output for exact table/column names. If CLI fails, hand-code with pinned names: `user` (not `users`), `session`, `account`, `verification`, with exact column names like `emailVerified`, `expiresAt`.

- [ ] **Step 3: Create Drizzle config**

`drizzle.config.ts` — point at `db/schema.ts`, dialect `sqlite`, out `drizzle/`.

- [ ] **Step 4: Define all tables**

`db/schema.ts` — Drizzle table definitions. Merge auth tables from Step 2 with PrismOS tables:

| Table | Key columns | Notes |
|-|-|-|
| `user` | id, email, name, emailVerified, image, **role** (`text`, default `'viewer'`), createdAt, updatedAt | Better Auth managed + custom `role` column. Use Better Auth's `additionalFields` plugin to add `role` to the user schema. This makes `session.user.role` available automatically. |
| `session` | id, userId, token, expiresAt, ipAddress, userAgent | Better Auth managed |
| `account` | id, userId, providerId, providerAccountId, ... | Better Auth managed |
| `verification` | id, identifier, value, expiresAt | Better Auth managed |
| `passkey` | id, userId, publicKey, credentialId, counter, ... | From `@better-auth/passkey` — check CLI output |
| `twoFactor` | id, userId, secret, backupCodes (`text`, not JSON) | Better Auth TOTP plugin |
| `projects` | id, portfolioId, name, description, **status**, **stage**, **processVariant**, **trackType**, **trl**, **innovationType**, **gateNumber**, financials (JSON), prismEvaluations (JSON), gateDecisions (JSON), canvas (JSON) | First-class filterable columns bolded |
| `ideas` | id, title, description, status, submittedBy, submittedAt | |
| `portfolios` | id, name, description, settings (JSON) | |
| `gateReviews` | id, **projectId (FK CASCADE)**, gateNumber, decision, rationale, reviewDate, **attendees** (JSON), deliverables (JSON) | FK to projects |
| `scenarios` | id, name, **resourceUnit**, resourceConstraint | |
| `scenarioProjects` | scenarioId (FK CASCADE), projectId (FK CASCADE) | Junction table — replaces `includedProjectIds` JSON, CASCADE on both FKs |
| `postLaunchReviews` | id, **projectId (FK CASCADE)**, actualRevenue12m, projectedRevenue12m, metFinancialObjectives, **lessonTags** (JSON), ... | FK to projects, verify all PostLaunchReviewSchema fields |
| `settings` | id, key (unique), value (JSON) | App settings + migration flags |
| `inviteTokens` | id, token (unique), role (`UserRole`), createdBy (FK user), usedBy (FK user, nullable), expiresAt | Admin-generated invite tokens for closed sign-up |

**Design decisions:**
- Complex nested objects (financials, evaluations, gateDecisions, canvas) stored as JSON columns
- Filterable fields (`status`, `stage`, `trl`, etc.) are first-class indexed columns
- Better Auth tables use their exact expected naming convention
- All tables use `text` primary keys (UUIDs)
- FKs with `ON DELETE CASCADE` on gateReviews, postLaunchReviews, and both scenarioProjects FKs
- `scenarioProjects` junction table replaces JSON array
- All JSON TEXT columns require manual `JSON.stringify`/`JSON.parse` in DAL — Drizzle SQLite does NOT auto-serialize

- [ ] **Step 5: Verify with `npx drizzle-kit generate`** — commit generated SQL

- [ ] **Step 6: Commit**

### Task 1.2 — Database Client Factory (haiku)

**Files:**
- Create: `db/client.ts`
- Create: `db/migrate.ts`
- Create: `lib/env-check.ts`

- [ ] **Step 1: Create env validation**

`lib/env-check.ts` — validates required env vars. Called by `server.js` before anything else:
- If `PRISMOS_DB` is set and not `'localStorage'`: require `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`
- On failure: `console.error` with human-readable message + fix command, then `process.exit(1)`

- [ ] **Step 2: Create client factory**

`db/client.ts` — reads `PRISMOS_DB` env var:
- `undefined` or `localStorage` → return `null` (signals localStorage mode)
- `file:./path` → `createClient({ url: 'file:./path' })`
- `libsql://...` → `createClient({ url, authToken: PRISMOS_DB_TOKEN })`

After creating client, execute PRAGMAs:
```sql
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;
PRAGMA synchronous = NORMAL;
```

- [ ] **Step 3: Create migration runner**

`db/migrate.ts` — calls `drizzle-orm/libsql/migrator` with the generated migration folder. Called from `start.js` on container startup, NOT from client-side StoreProvider.

- [ ] **Step 4: Create start.js entry point**

`start.js` — custom Node.js entry for Docker (named `start.js` to avoid conflict with Next.js standalone's own `server.js`):
```javascript
// 1. Validate env (lib/env-check.ts compiled output)
// 2. Run migrations (db/migrate.ts compiled output)
// 3. Start Next.js (require('.next/standalone/server.js'))
```

- [ ] **Step 5: Commit**

---

## BUILD GATE 1

```bash
npx tsc --noEmit && npx drizzle-kit generate
```

---

## Layer 2: Data Access Layer

> Backend-agnostic CRUD interface with two implementations.

### Task 2.1 — DAL Interface + Types (sonnet)

**Files:**
- Create: `lib/dal.ts`

- [ ] **Step 1: Define the DAL interface**

New DAL interface inspired by `repo/types.ts` Repository pattern but independent (legacy repo is left untouched). Uses PrismOS types: `PrismProject`, `IdeaModel`, `GateReviewRecord`, `Scenario`, `PostLaunchReview`, `PortfolioSettings`. Separate `create` (generates ID, returns record) from `update` (patches existing):

```typescript
export interface DataAccessLayer {
  projects: {
    list(): Promise<PrismProject[]>;
    get(id: string): Promise<PrismProject | null>;
    create(project: PrismProject): Promise<PrismProject>;
    update(id: string, project: Partial<PrismProject>): Promise<void>;
    delete(id: string): Promise<void>;
    bulkCreate(projects: PrismProject[]): Promise<void>;
  };
  ideas: {
    list(): Promise<IdeaModel[]>;
    create(idea: IdeaModel): Promise<IdeaModel>;
    update(id: string, idea: Partial<IdeaModel>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  gateReviews: {
    list(): Promise<GateReviewRecord[]>;
    listByProject(projectId: string): Promise<GateReviewRecord[]>;
    create(review: GateReviewRecord): Promise<GateReviewRecord>;
    update(id: string, review: Partial<GateReviewRecord>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  scenarios: {
    list(): Promise<Scenario[]>;
    create(scenario: Scenario): Promise<Scenario>;
    update(id: string, scenario: Partial<Scenario>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  postLaunchReviews: {
    list(): Promise<PostLaunchReview[]>;
    listByProject(projectId: string): Promise<PostLaunchReview[]>;
    create(review: PostLaunchReview): Promise<PostLaunchReview>;
    update(id: string, review: Partial<PostLaunchReview>): Promise<void>;
    delete(id: string): Promise<void>;
  };
  portfolio: {
    get(): Promise<Portfolio | null>;
    upsert(portfolio: Portfolio): Promise<void>;
  };
  settings: {
    get(key: string): Promise<unknown>;
    set(key: string, value: unknown): Promise<void>;
  };
}
```

Document testability: tests swap via `setDALInstance(mockDal)` before store operations.

- [ ] **Step 2: Commit**

### Task 2.2 — localStorage DAL Implementation (sonnet)

**Files:**
- Create: `lib/dal-client.ts`
- Create: `lib/__tests__/dal-client.test.ts`

- [ ] **Step 1: Implement all DAL methods using existing localStorage patterns**

Reuse the existing Zod safeParse-on-read pattern from `store/prism-storage.ts`. Keys match existing: `prismos-prism-projects`, `prismos-prism-ideas`, etc.

**NEW: Zod safeParse on writes too** — validate before `localStorage.setItem()`.

- [ ] **Step 2: Write tests** (jsdom environment, mock localStorage)

- [ ] **Step 3: Run tests, commit**

### Task 2.3 — Drizzle DAL Implementation (sonnet)

**Files:**
- Create: `lib/dal-server.ts`
- Create: `lib/__tests__/dal-server.test.ts`

Note: `lib/dal-factory.ts` is created in Task 2.4 (not here).

- [ ] **Step 1: Implement DAL using Drizzle queries**

Maps each DAL method to Drizzle `select`, `insert`, `update`, `delete` against `db/schema.ts` tables.

**JSON column handling (critical):** Drizzle SQLite `text()` columns are raw strings — NO auto-serialization. Every JSON column must:
- On write: `JSON.stringify(value)` before passing to Drizzle `insert`/`update`
- On read: `JSON.parse(rawString)` then Zod `safeParse` for validation
- Affected columns: `financials`, `prismEvaluations`, `gateDecisions`, `canvas`, `attendees`, `deliverables`, `lessonTags`, `settings.value`, `portfolios.settings`

Zod safeParse on writes before INSERT/UPDATE.

Handle `scenarioProjects` junction table for scenario create/update (replace all project associations on update). On `scenarios.list()`, reconstruct `includedProjectIds: string[]` from junction table JOIN.

- [ ] **Step 2: Write tests** (in-memory SQLite via `createClient({ url: ':memory:' })`)

Note: `dal-factory.ts` is created in Task 2.4, not here. Task 2.3 only produces `dal-server.ts` (the Drizzle implementation used by API routes).

- [ ] **Step 4: Run tests, commit**

### Task 2.4 — API Route DAL + Client Proxy (sonnet)

**Files:**
- Create: `lib/dal-api.ts`
- Create: `app/api/dal/projects/route.ts`
- Create: `app/api/dal/projects/[id]/route.ts`
- Create: `app/api/dal/ideas/route.ts` + `[id]/route.ts`
- Create: `app/api/dal/gate-reviews/route.ts` + `[id]/route.ts`
- Create: `app/api/dal/scenarios/route.ts` + `[id]/route.ts`
- Create: `app/api/dal/post-launch-reviews/route.ts` + `[id]/route.ts`
- Create: `app/api/dal/portfolio/route.ts`
- Create: `app/api/dal/settings/route.ts`
- Create: `app/api/dal/invites/route.ts`
- Modify: `lib/dal-factory.ts`

- [ ] **Step 1: Create API route handlers (unauthenticated scaffold)**

**Auth enforcement is added later in Task 4.3** (after Better Auth is created in Layer 4). In this step, routes are built WITHOUT auth checks — they call `dal-server.ts` directly. This allows Layer 2 to typecheck and test independently.

Pattern for each entity (projects shown as example):

```typescript
// app/api/dal/projects/route.ts
import { createDrizzleDAL } from '@/lib/dal-server';
import { getDbClient } from '@/db/client';

// TODO: Auth enforcement added in Task 4.3
export async function GET() {
  const dal = createDrizzleDAL(getDbClient()!);
  const projects = await dal.projects.list();
  return Response.json(projects);
}

export async function POST(req: Request) {
  const dal = createDrizzleDAL(getDbClient()!);
  const body = await req.json();
  const project = await dal.projects.create(body);
  return Response.json(project, { status: 201 });
}
```

- [ ] **Step 2: Create dal-api.ts**

Client-side DAL that calls the API routes:

```typescript
// lib/dal-api.ts
export function createApiDAL(): DataAccessLayer {
  return {
    projects: {
      list: () => fetch('/api/dal/projects').then(r => r.json()),
      get: (id) => fetch(`/api/dal/projects/${id}`).then(r => r.json()),
      create: (p) => fetch('/api/dal/projects', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p)
      }).then(r => r.json()),
      // ... update, delete, bulkCreate
    },
    // ... ideas, gateReviews, scenarios, postLaunchReviews, portfolio, settings
  };
}
```

- [ ] **Step 3: Update dal-factory.ts**

```typescript
export function createDAL(): DataAccessLayer {
  if (typeof window === 'undefined') throw new Error('Use createDrizzleDAL() on server');
  const dbMode = process.env.NEXT_PUBLIC_AUTH_ENABLED;
  if (!dbMode) return createLocalStorageDAL();
  return createApiDAL();
}
```

- [ ] **Step 4: Write tests** — mock fetch for dal-api.ts, verify route contracts (request/response shape, status codes). Auth enforcement tests go in Task 4.3.

- [ ] **Step 5: Commit**

---

## BUILD GATE 2

```bash
npx tsc --noEmit && npx vitest run lib/__tests__/dal-*.test.ts
```

---

## Layer 3: Slice Migration

> Migrate all Zustand slices from raw localStorage to the DAL. **Migrate one slice at a time** — run `npx tsc --noEmit` after each to catch regressions early.

### Task 3.1 — Migrate Project + Evaluation + Financial Slices (sonnet)

**Files:**
- Modify: `store/prism-project-slice.ts`
- Modify: `store/prism-storage.ts`
- Modify: `store/prism-financial-slice.ts`
- Modify: `store/prism-evaluation-slice.ts`
- Create: `store/dal-provider.ts`

- [ ] **Step 1: Add DAL instance to store**

Create `store/dal-provider.ts` (`'use client'`) — singleton that holds the DAL instance, initialized by StoreProvider. Exports `getDAL()` and `setDALInstance(dal)` (for tests). This singleton is client-only; server-side code (API routes, server actions) must create its own DAL via `createDrizzleDAL()` directly.

- [ ] **Step 2: Replace project-slice localStorage with DAL calls**

In `prism-project-slice.ts`:
- `loadPrismData` → `dal.projects.list()`, `dal.ideas.list()`, `dal.portfolio.get()`
- **Add `isLoading` deduplication guard** — if `loadPrismData` is already in progress, skip. Prevents race condition when two components mount simultaneously.
- All mutations → Immer produce (sync), then `getDAL().projects.update(id, project).catch(err => toast.error(...))`
- **Ensure ALL mutation paths migrated**: `addProject` → `dal.projects.create()`, `importProjects` → `dal.projects.bulkCreate()`, `updateProject` → `dal.projects.update()`, `deleteProject` → `dal.projects.delete()`. No path should fall through to old full-array save.
- Fix `isFirstVisit()`: in DB mode, check `dal.projects.list().length === 0` instead of localStorage

- [ ] **Step 3: Migrate financial + evaluation slices**

Replace `saveProjectsToStorage(state.prismProjects)` with `getDAL().projects.update(project.id, project).catch(toast.error)` (single project, not full array)

- [ ] **Step 4: Migrate prism-storage.ts LAST**

`saveProjectsToStorage` → delegate to `dal.projects.bulkCreate()` with `.catch(toast.error)`. **Must be migrated after all slices** to avoid partial-migration window where slices still calling the old function trigger full rewrites.

- [ ] **Step 5: `npx tsc --noEmit` + run existing tests**

- [ ] **Step 6: Commit**

### Task 3.2 — Migrate Remaining Slices (sonnet)

**Files:**
- Modify: `store/prism-portfolio-slice.ts`
- Modify: `store/gate-review-slice.ts`
- Modify: `store/scenario-slice.ts`
- Modify: `store/post-launch-review-slice.ts`

**Scope decisions:**
- `store/settings-slice.ts` is **NOT migrated** — UI preferences (theme, tourCompleted) are device-local under key `prismos-ui-settings`. Must remain in localStorage.
- `store/prism-portfolio-slice.ts` **IS migrated** — portfolio-level scoring config (strategic buckets, discount rate, Ps model) is shared data, not device-local. In multi-user DB mode, all users must see the same scoring parameters. The slice comment "per-installation configuration" predates multi-user scope and is superseded by this plan. Stored via `dal.portfolio.upsert()` using the existing `portfolios` table.

- [ ] **Step 1: Migrate prism-portfolio-slice** — `loadPortfolioSettings()` → `dal.portfolio.get()`, mutations → `dal.portfolio.upsert().catch(toast.error)`, then `npx tsc --noEmit`

- [ ] **Step 2: Migrate gate-review-slice** — DAL calls + `.catch(toast.error)`, then `npx tsc --noEmit`

- [ ] **Step 3: Migrate scenario-slice** — DAL calls + `.catch(toast.error)`, then `npx tsc --noEmit`

- [ ] **Step 4: Migrate post-launch-review-slice** — DAL calls + `.catch(toast.error)`, then `npx tsc --noEmit`

- [ ] **Step 5: Run full test suite**

- [ ] **Step 6: Commit**

### Task 3.3 — Update StoreProvider (sonnet)

**Files:**
- Modify: `components/providers/StoreProvider.tsx`

- [ ] **Step 1: Initialize DAL before hydration**

Must call ALL existing loaders — not just `loadPrismData()`. The current StoreProvider hydrates 6 loaders (see `StoreProvider.tsx:47-53`). The DAL-aware version must preserve this:

```typescript
useEffect(() => {
  async function init() {
    const dal = createDAL();
    setDALInstance(dal);
    // If DB mode, migrations already ran in start.js
    const state = useStore.getState();
    // PrismOS data (migrated to DAL in Tasks 3.1-3.2)
    await state.loadPrismData();          // projects, ideas, portfolio
    await state.loadPortfolioSettings();  // portfolio config
    // Phase 2+ slices (migrated to DAL in Task 3.2)
    await state.loadGateReviews();
    await state.loadScenarios();
    await state.loadPostLaunchReviews();
    // UI settings — always from localStorage, NOT from DAL
    state.loadUiSettings();
    useStore.setState({ isHydrated: true });
  }
  init().catch(err => {
    console.error('Failed to hydrate store:', err);
    toast.error('Failed to load saved data. Starting fresh.');
    useStore.setState({ isHydrated: true });
  });
}, []);
```

- [ ] **Step 2: Commit**

### Task 3.4 — localStorage→SQLite Migration Utility (sonnet)

**Files:**
- Create: `lib/migrate-localstorage.ts`
- Modify: `components/providers/StoreProvider.tsx`

- [ ] **Step 1: Create migration function**

`lib/migrate-localstorage.ts`:
- Reads `prismos-prism-projects`, `prismos-prism-ideas`, `prismos-prism-portfolio`, `prismos-portfolio-settings`, `prismos-gate-reviews`, `prismos-scenarios`, `prismos-post-launch-reviews` from `window.localStorage`
- **Does NOT migrate** `prismos-ui-settings` — UI preferences (theme, tourCompleted) stay in localStorage as device-local state
- Parses each with Zod safeParse
- Writes valid records via DAL `create()`
- Sets `prismos-migration-done` flag in DB settings table
- Returns count of migrated records

- [ ] **Step 2: Wire into StoreProvider**

In StoreProvider, after DAL init and before hydration. **Must use mounted-flag guard** to prevent setState/toast after unmount:

```typescript
const isMountedRef = useRef(true);
useEffect(() => {
  return () => { isMountedRef.current = false; };
}, []);

// In the async init:
if (isDbMode() && typeof window !== 'undefined') {
  const migrationDone = await dal.settings.get('prismos-migration-done');
  if (!migrationDone) {
    const localStorageHasData = localStorage.getItem('prismos-prism-projects');
    if (localStorageHasData) {
      const count = await migrateLocalStorageToDb(dal);
      if (isMountedRef.current && count > 0) {
        toast.success(`Migrated ${count} records from localStorage to database`);
      }
    }
    await dal.settings.set('prismos-migration-done', true);
  }
}
```

- [ ] **Step 3: Write tests** — mock localStorage with demo data, verify DAL receives correct calls

- [ ] **Step 4: Commit**

---

## BUILD GATE 3

```bash
npx tsc --noEmit && npx vitest run
```

All existing tests must still pass with localStorage (default mode).

---

## Layer 4: Better Auth Setup

> Auth server config, API route, client. No UI yet.

### Task 4.1 — Better Auth Server Config (sonnet)

**Files:**
- Create: `lib/auth.ts`
- Create: `lib/auth-client.ts`
- Create: `app/api/auth/[...all]/route.ts`

- [ ] **Step 1: Install Better Auth**

```bash
npm install better-auth @simplewebauthn/browser @simplewebauthn/server
```

Note: `@better-auth/passkey` already installed in Task 1.1.

- [ ] **Step 2: Create server auth config**

`lib/auth.ts`:
```typescript
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins';
import { passkey } from '@better-auth/passkey';  // Separate package!

const url = new URL(process.env.BETTER_AUTH_URL!);

export const auth = betterAuth({
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: process.env.BETTER_AUTH_URL!,
  database: drizzleAdapter(db, { provider: 'sqlite' }),
  emailAndPassword: { enabled: true },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        defaultValue: 'viewer',
        input: false,  // not settable via sign-up — only via admin or bootstrap hook
      },
    },
  },
  plugins: [
    passkey({
      rpID: url.hostname,
      rpName: 'PrismOS',
    }),
    twoFactor({ issuer: 'PrismOS' }),  // Verify option key name at implementation time
  ],
});
```

**Auth bootstrap hooks (single sign-up rule):**

```
if (userCount === 0) → allow, set role: 'director'
else if (validInviteToken) → allow, set role from token, mark token usedBy
else → reject with "Registration requires an invite link"
```

- On `user.create` event: if `users` table had zero rows before this insert, set `role: 'director'`
- On sign-up attempt: count users. If > 0, require valid invite token (unexpired, unused). No `allowSignUp` flag — invite-only is the permanent policy.
- When invite token is consumed: set `role` from the token's `role` field, set `usedBy` to the new user's ID

- [ ] **Step 2b: Migrate permissions.ts**

Replace `getUserRole(publicMetadata)` (Clerk-specific) with:
```typescript
export function getUserRole(user: { role?: string }): UserRole {
  const role = user.role;
  if (role === 'director' || role === 'evaluator' || role === 'viewer') return role;
  return 'viewer';
}
```

- [ ] **Step 3: Create client config**

`lib/auth-client.ts`:
```typescript
import { createAuthClient } from 'better-auth/react';
import { passkeyClient } from '@better-auth/passkey/client';
import { twoFactorClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  plugins: [passkeyClient(), twoFactorClient()],
});
```

- [ ] **Step 4: Create API route handler**

`app/api/auth/[...all]/route.ts`:
```typescript
import { toNextJsHandler } from 'better-auth/next-js';
import { auth } from '@/lib/auth';

export const { GET, POST } = toNextJsHandler(auth);
```

- [ ] **Step 5: Commit**

### Task 4.2 — Auth Middleware (haiku)

**Files:**
- Create: `middleware.ts`

- [ ] **Step 1: Create middleware**

Only active when `NEXT_PUBLIC_AUTH_ENABLED` is set. Uses `auth.api.getSession({ headers: request.headers })` — NOT raw cookie parsing. Redirect to `/sign-in` for protected routes.

**Critical: middleware matcher must EXCLUDE `/api/auth(.*)`** to prevent self-referential fetch loop (`getSession()` internally hits `/api/auth/get-session`). The bypass must happen at the matcher level, not inside the function body.

```typescript
export const config = {
  matcher: [
    // Skip auth API, static files, sign-in/up pages, health
    '/((?!api/auth|api/health|sign-in|sign-up|_next|favicon.ico).*)',
  ],
};
```

- [ ] **Step 2: Commit**

### Task 4.3 — Add Auth Enforcement to DAL API Routes (sonnet)

**Files:**
- Modify: all `app/api/dal/*/route.ts` files (created in Task 2.4)
- Modify: `app/api/dal/invites/route.ts` (add director-only check)

- [ ] **Step 1: Add auth session checks to all DAL API routes**

Now that `lib/auth.ts` exists (from Task 4.1), add auth enforcement to every route:

```typescript
// Pattern for all DAL routes
import { auth } from '@/lib/auth';

export async function GET(req: Request) {
  const session = await auth.api.getSession({ headers: req.headers });
  if (!session) return Response.json({ error: 'Unauthorized' }, { status: 401 });
  // ... existing dal-server call
}
```

Invite routes additionally check `session.user.role === 'director'`.

- [ ] **Step 2: Write auth enforcement tests**

- Unauthenticated request → 401 on all DAL routes
- Authenticated non-director → 403 on invite routes
- Authenticated director → 200 on invite routes

- [ ] **Step 3: `npx tsc --noEmit`**

- [ ] **Step 4: Commit**

---

## BUILD GATE 4

```bash
npx tsc --noEmit
```

---

## Layer 5: Auth UI Components

> Sign-in, sign-up, MFA, passkey enrollment, route protection.

### Task 5.1 — Sign-In + Sign-Up Forms (sonnet)

**Files:**
- Create: `components/auth/SignInForm.tsx`
- Create: `components/auth/SignUpForm.tsx`
- Create: `app/sign-in/page.tsx`
- Create: `app/sign-up/page.tsx`

- [ ] **Step 1: Build SignInForm**

React Hook Form + Zod. Email + password fields. "Sign in with passkey" button (calls `authClient.passkey.authenticate()`). Link to sign-up. Error toast on failure.

- [ ] **Step 2: Build SignUpForm**

Two states, determined server-side by `userCount === 0`:

Sign-up form always shows email + password + name + invite token field. The server enforces the single rule — the form does not need to detect first-user state.

- **First user** arrives at `/sign-up`, fills in email/password/name, leaves token blank. Server sees `userCount === 0`, accepts, assigns `role: 'director'`.
- **Subsequent users** arrive via `/sign-up?token=xxx` (pre-fills token field). Server validates token. Missing/invalid/expired → error: "Registration requires an invite link."
- **No preflight API call needed.** The token field is always visible with helper text: "Leave blank if you are the first user. Otherwise, paste the invite link from your administrator." Server-side validation is the single source of truth.

- [ ] **Step 3: Create route pages** (thin wrappers)

- [ ] **Step 4: Write component tests**

- [ ] **Step 5: Commit**

### Task 5.2 — MFA + Passkey Enrollment (sonnet)

**Files:**
- Create: `components/auth/MfaSetupDialog.tsx`
- Create: `components/auth/PasskeyEnrollDialog.tsx`
- Create: `app/auth/mfa-setup/page.tsx`

- [ ] **Step 1: Build MfaSetupDialog**

Shows TOTP QR code from `authClient.twoFactor.getTOTP()`. User enters 6-digit code to verify. Shows backup codes after verification.

- [ ] **Step 2: Build PasskeyEnrollDialog**

Calls `authClient.passkey.register()`. Shows success/failure. Lists enrolled passkeys with delete option.

**Localhost warning banner**: When `window.location.hostname === 'localhost'`, show:
> "Passkeys registered here will only work on localhost. Configure your production domain in BETTER_AUTH_URL before enrolling real credentials."

- [ ] **Step 3: Write component tests**

- [ ] **Step 4: Commit**

### Task 5.3 — UserMenu + AuthGuard (sonnet)

**Files:**
- Create: `components/auth/UserMenu.tsx`
- Create: `components/auth/AuthGuard.tsx`
- Modify: `components/shared/Sidebar.tsx`
- Modify: `components/shared/AppShell.tsx`

- [ ] **Step 1: Build UserMenu**

Avatar dropdown in sidebar footer. Shows user name/email, links to MFA setup, sign-out button.

- [ ] **Step 2: Build AuthGuard**

Wrapper component. When `NEXT_PUBLIC_AUTH_ENABLED` is set, checks `authClient.useSession()`. Shows loading skeleton while checking. Redirects to `/sign-in` if no session.

When `NEXT_PUBLIC_AUTH_ENABLED` is NOT set (localStorage mode), renders children directly — no auth required.

- [ ] **Step 3: Wire into Sidebar + AppShell**

- [ ] **Step 4: Commit**

### Task 5.4 — Conditional Auth in StoreProvider + Layout Fix (sonnet)

**Files:**
- Modify: `components/providers/StoreProvider.tsx`
- Modify: `app/layout.tsx`

- [ ] **Step 1: Auth page bypass in StoreProvider**

**Critical deadlock prevention:** StoreProvider currently wraps the entire app in `layout.tsx` and withholds children until hydration completes. In DB mode, hydration requires an auth session → but `/sign-in` and `/sign-up` pages are children of StoreProvider → deadlock.

Fix: StoreProvider must detect auth pages and skip the hydration gate:

```typescript
// In StoreProvider
const pathname = usePathname();
const isAuthPage = pathname?.startsWith('/sign-in') || pathname?.startsWith('/sign-up');

// If DB mode + auth page, render children immediately (no hydration needed)
if (isDbMode && isAuthPage) return <>{children}</>;

// If DB mode + not auth page, check session first
if (isDbMode && !isAuthPage) {
  // wait for auth session, then hydrate
}
```

- [ ] **Step 2: Add auth check to hydration**

When DB mode is active and NOT on an auth page, wait for auth session before loading data. In localStorage mode, skip auth entirely.

- [ ] **Step 3: Commit**

---

## BUILD GATE 5

```bash
npx tsc --noEmit && npx vitest run && npm run build
```

---

## Layer 6: Deployment + Docs

### Task 6.1 — Docker + Setup Script (haiku)

**Files:**
- Create: `Dockerfile`
- Create: `docker-compose.yml`
- Create: `docker-compose.dev.yml`
- Create: `Caddyfile`
- Create: `.env.example`
- Create: `scripts/setup.ts`
- Modify: `package.json` (add `setup` script)

- [ ] **Step 1: Create Dockerfile**

Multi-stage: install → build (`next build --standalone`) → runtime (node:22-slim, copy standalone + static + public + `drizzle/` directory + `start.js`). Expose port 3000. Entry: `node start.js`.

**Prerequisite**: Add `output: 'standalone'` to `next.config.ts` (required for Docker standalone build).

- [ ] **Step 2: Create docker-compose.yml**

```yaml
services:
  caddy:
    image: caddy:2-alpine
    ports: ["80:80", "443:443"]
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile
      - caddy-data:/data
    depends_on:
      prismos:
        condition: service_healthy

  prismos:
    build: .
    expose: ["3000"]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/api/health"]
      interval: 5s
      retries: 10
      start_period: 30s
    environment:
      - PRISMOS_DB=file:/data/prismos.db
      - BETTER_AUTH_SECRET=${BETTER_AUTH_SECRET}
      - BETTER_AUTH_URL=${BETTER_AUTH_URL}
      - NEXT_PUBLIC_AUTH_ENABLED=true
    volumes:
      - prismos-data:/data

volumes:
  prismos-data:
  caddy-data:
```

- [ ] **Step 3: Create docker-compose.dev.yml** with Compose Watch + source mounts

- [ ] **Step 4: Create Caddyfile** (template with `{$DOMAIN}` placeholder)

- [ ] **Step 5: Create .env.example**

```bash
# Required for DB mode
PRISMOS_DB=file:/data/prismos.db
BETTER_AUTH_SECRET=  # Generate: openssl rand -base64 32
BETTER_AUTH_URL=https://your-domain.com  # Must be https for passkeys
NEXT_PUBLIC_AUTH_ENABLED=true

# Optional: Turso cloud
# PRISMOS_DB=libsql://your-db.turso.io
# PRISMOS_DB_TOKEN=your-token
```

- [ ] **Step 6: Create setup script**

`scripts/setup.ts` — interactive first-run:
1. Copies `.env.example` to `.env.local` if not exists
2. Generates `BETTER_AUTH_SECRET` via `crypto.randomBytes(32).toString('base64')`
3. Sets `PRISMOS_DB=file:./data/prismos.db`
4. Sets `BETTER_AUTH_URL=http://localhost:3000`
5. Sets `NEXT_PUBLIC_AUTH_ENABLED=true`
6. Creates `data/` directory

Add to `package.json`: `"setup": "npx tsx scripts/setup.ts"`

- [ ] **Step 7: Create health route** — `app/api/health/route.ts` returns `{ status: 'ok', mode: 'db' | 'localStorage' }`

- [ ] **Step 8: Commit**

### Task 6.2 — Demo Data Seeder (sonnet)

**Files:**
- Create: `db/seed.ts`
- Modify: `package.json` (add `db:seed` script)

- [ ] **Step 1: Create seeder**

Reads `DEMO_PROJECTS`, `DEMO_IDEAS`, `DEMO_PORTFOLIO` from `data/demo-portfolio.ts` and inserts into database via DAL. Idempotent (checks if data exists first).

- [ ] **Step 2: Add npm script**: `"db:seed": "npx tsx db/seed.ts"`

- [ ] **Step 3: Commit**

### Task 6.3 — Update Docs (sonnet)

**Files:**
- Modify: `CLAUDE.md`
- Modify: `docs/ROADMAP.md`
- Create: `docs/self-hosting.md`

- [ ] **Step 1: Create self-hosting guide**

`docs/self-hosting.md` — covers:
- Quick start: `npm run setup && npm run dev`
- Docker: `docker compose up` (after editing `.env`)
- Production: Caddy TLS config, domain setup, secret generation
- Environment variable reference (all 5 vars, which can be derived)
- Passkey TLS requirement + domain binding caveat
- localStorage→DB migration (automatic on first boot)
- Turso cloud option

- [ ] **Step 2: Add Phase 4 shipped features to CLAUDE.md**

- [ ] **Step 3: Mark Phase 4 items shipped in ROADMAP.md**

- [ ] **Step 4: Commit**

---

## BUILD GATE 6 (FINAL)

```bash
npx tsc --noEmit && npx vitest run && npm run build
```

Then run `code-simplifier:code-simplifier` on all modified files.

---

## Layer 7: E2E Tests

### Task 7.1 — Auth E2E Tests (sonnet)

**Files:**
- Create: `e2e/auth.spec.ts`

- [ ] **Step 1: Write E2E tests**

- Sign-up → sign-in → dashboard access
- Wrong password → error displayed
- Sign-out → redirected to sign-in
- Passkey enrollment (simulated, Playwright `cdp.send('WebAuthn.enable')`)
- TOTP setup → verify with authenticator code
- localStorage mode → no auth required, all pages accessible

- [ ] **Step 2: Run tests**

- [ ] **Step 3: Commit**

---

## Execution Summary

| Layer | Tasks | Parallel | Est. LOC | Model |
|-|-|-|-|-|
| 0: Clerk Cleanup | 0.1 | Single | ~50 | haiku |
| 1: Schema + Client | 1.1, 1.2 | Parallel | ~400 | sonnet + haiku |
| 2: DAL | 2.1, 2.2, 2.3 parallel; 2.4 after | Mixed | ~1,200 | sonnet |
| 3: Slice Migration | 3.1 → 3.2 → 3.3 → 3.4 | Sequential | ~550 | sonnet |
| 4: Better Auth | 4.1, 4.2 parallel; 4.3 after | Mixed | ~350 | sonnet + haiku |
| 5: Auth UI | 5.1, 5.2 parallel; 5.3, 5.4 seq | Mixed | ~700 | sonnet |
| 6: Deploy + Docs | 6.1, 6.2, 6.3 | Parallel | ~350 | sonnet + haiku |
| 7: E2E | 7.1 | Single | ~200 | sonnet |
| **Total** | **21 tasks** | | **~3,850 LOC** | |

**Code-simplifier checkpoints:** After Layer 5, after Layer 7, before final commit.

**Build gates:** After each layer — `npx tsc --noEmit` minimum, full `npx vitest run` at Layers 3, 5, 7.
