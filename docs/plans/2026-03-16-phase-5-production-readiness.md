> **Historical plan.** Tech references below (Clerk, Turso, `src/` paths)
> reflect the original architecture. See phase4-plan.md for the current
> stack (Better Auth, Drizzle/libsql, repo-root layout).

# Phase 5: Production Readiness — Implementation Plan

> **For agentic workers:** REQUIRED: Use superpowers:subagent-driven-development (if subagents available) or superpowers:executing-plans to implement this plan. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform PIC InnovationOS from a feature-complete prototype (localStorage, no CI/CD, no E2E tests) into a production-ready tool suitable for the Greater Akron Chamber's Polymer Industry Consortium.

**Architecture:** Four sub-phases ordered by deployment criticality. Sub-phase A (CI/CD + security) gates all subsequent work. Sub-phase B (Turso persistence) replaces the localStorage repo with a server-side database behind the existing `Repository` abstraction — zero UI changes. Sub-phase C (error UX + data export) adds operational confidence. Sub-phase D (E2E tests + accessibility + roles) adds quality and governance polish. Each sub-phase is independently deployable.

**Tech Stack:**
- Existing: Next.js 15, React 19, TypeScript (strict), Zustand, Zod, Clerk v7, shadcn/ui, Recharts, Sonner, Vitest
- New in Phase 5: `@libsql/client` (Turso), Playwright (E2E), GitHub Actions (CI/CD)

**Key inputs:**
- `repo/types.ts` — Repository interface (13 entity collections + portfolioConfig)
- `repo/local-storage.ts` — current localStorage implementation (247 lines)
- `store/repo-ref.ts` — singleton repo injection (`setRepo` / `getRepo`)
- `components/providers/StoreProvider` — hydration flow
- `next.config.ts` — security headers
- `middleware.ts` — Clerk auth (already production-ready)

**Current state:** Phases 1-4 complete. 234 unit tests passing. Zero TS errors. Clerk middleware with `auth.protect()` on all non-public routes. Zod validation at repo boundary on all reads and writes.

---

## Sub-phase A: CI/CD Pipeline + Security Hardening

**Why first:** Every subsequent change needs automated quality gates. CSP header blocks a major XSS vector.

### Task 1: GitHub Actions CI Pipeline

**Files:**
- Create: `.github/workflows/ci.yml`

- [ ] **Step 1: Create CI workflow**

```yaml
name: CI

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm
      - run: npm ci
      - run: npm run lint
      - run: npx tsc --noEmit
      - run: npm test
      - run: npm run build
        env:
          NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: ${{ secrets.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY }}
          CLERK_SECRET_KEY: ${{ secrets.CLERK_SECRET_KEY }}
```

- [ ] **Step 2: Verify workflow syntax**

Run: `npx yaml-lint .github/workflows/ci.yml` (or just review manually — YAML linting is optional)

- [ ] **Step 3: Commit**

```bash
git add .github/workflows/ci.yml
git commit -m "ci: add GitHub Actions pipeline for lint, typecheck, test, build"
```

---

### Task 2: Content Security Policy Header

**Files:**
- Modify: `next.config.ts`

The CSP must allow Clerk's auth scripts, Next.js inline styles, and Recharts SVG rendering. Clerk v7 loads scripts from `*.clerk.accounts.dev` and `clerk.*.com`.

- [ ] **Step 1: Add CSP header to `next.config.ts`**

Add a `Content-Security-Policy` entry to the existing headers array:

```typescript
{
  key: 'Content-Security-Policy',
  value: [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.clerk.accounts.dev",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://*.clerk.com",
    "font-src 'self' data:",
    "connect-src 'self' https://*.clerk.accounts.dev https://*.clerk.com",
    "frame-src 'self' https://*.clerk.accounts.dev",
    "worker-src 'self' blob:",
  ].join('; '),
},
```

Note: `'unsafe-inline'` for scripts is required by Next.js for inline script tags. `'unsafe-eval'` may be removable after testing — try without first.

- [ ] **Step 2: Verify build succeeds**

Run: `npm run build`
Expected: Build completes without errors.

- [ ] **Step 3: Manual test — verify Clerk auth and app load**

Run: `npm run dev`
Check: Sign in works, dashboard loads, no console CSP violation errors.
If CSP violations appear: adjust the policy domains accordingly.

- [ ] **Step 4: Tighten CSP — remove `unsafe-eval` if possible**

Try removing `'unsafe-eval'` from `script-src`. If the app still loads and functions, keep it removed. If React/Next.js breaks, add it back.

- [ ] **Step 5: Commit**

```bash
git add next.config.ts
git commit -m "security: add Content-Security-Policy header with Clerk allowlist"
```

---

## Sub-phase B: Turso Persistence

**Why second:** The single biggest production blocker. localStorage is per-browser, has a 5-10MB limit, and can't be shared across devices or users. Turso (LibSQL) is an edge SQLite database with a generous free tier (9GB storage, 500 databases) that runs server-side.

**Strategy:** Create a new `repo/turso.ts` implementing the same `Repository` interface. The `StoreProvider` switches between localStorage (development) and Turso (production) based on an env var. No UI changes needed.

### Task 3: Install Turso dependencies + create schema

**Files:**
- Modify: `package.json` (via npm install)
- Create: `repo/schema.sql`

- [ ] **Step 1: Install `@libsql/client`**

```bash
npm install @libsql/client
```

- [ ] **Step 2: Create SQL schema**

Create `repo/schema.sql` with tables for all 13 entity collections + portfolio config. Each entity table mirrors the Zod schema fields. Use TEXT for JSON fields (arrays, nested objects), TEXT for dates/IDs, REAL for numbers.

```sql
-- repo/schema.sql
-- PIC InnovationOS — Turso/LibSQL schema

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,  -- JSON blob validated by Zod on read
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ideas (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS funding_opportunities (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS impact_entries (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS cost_share_entries (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS gate_decisions (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS membership_records (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS revenue_entries (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS workforce_placements (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ip_disclosures (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS regional_assets (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS partners (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS portfolio_config (
  id TEXT PRIMARY KEY DEFAULT 'singleton',
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
```

Design decision: JSON blob per row (`data TEXT`) rather than fully normalized columns. This matches the existing pattern where Zod validates the full entity on read/write. Avoids 50+ ALTER TABLE migrations as the schema evolves. Trade-off: no SQL-level queries on individual fields — acceptable for a <100 user consortium app where all filtering happens client-side in Zustand.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json repo/schema.sql
git commit -m "feat: add Turso dependency and SQL schema for all 13 entities"
```

---

### Task 4: Implement Turso repository

**Files:**
- Create: `repo/turso.ts`
- Create: `repo/turso-client.ts`

- [ ] **Step 1: Create Turso client singleton**

```typescript
// repo/turso-client.ts
import { createClient, type Client } from '@libsql/client';

let client: Client | null = null;

export function getTursoClient(): Client {
  if (client) return client;

  const url = process.env.TURSO_DATABASE_URL;
  const authToken = process.env.TURSO_AUTH_TOKEN;

  if (!url) throw new Error('TURSO_DATABASE_URL is not set');

  client = createClient({ url, authToken });
  return client;
}
```

- [ ] **Step 2: Create Turso repository implementation**

Create `repo/turso.ts` implementing the `Repository` interface. Pattern for each entity collection:

```typescript
// repo/turso.ts
import { z } from 'zod';
import type { Client } from '@libsql/client';
import type { Repository } from './types';
import { getTursoClient } from './turso-client';
// ... import all entity types and schemas ...

function createTursoCollection<T extends { id: string }>(
  client: Client,
  table: string,
  schema: z.ZodType<T>,
  timestamps: 'createdAt-updatedAt' | 'timestamp' | 'none',
) {
  return {
    async list(): Promise<T[]> {
      const result = await client.execute(`SELECT data FROM ${table}`);
      return result.rows
        .map((row) => schema.safeParse(JSON.parse(row.data as string)))
        .filter((r) => r.success)
        .map((r) => r.data);
    },
    async create(input: Record<string, unknown>): Promise<T> {
      const now = new Date().toISOString();
      let entity: Record<string, unknown>;
      if (timestamps === 'createdAt-updatedAt') {
        entity = { ...input, id: crypto.randomUUID(), createdAt: now, updatedAt: now };
      } else if (timestamps === 'timestamp') {
        entity = { ...input, id: crypto.randomUUID(), timestamp: now };
      } else {
        entity = { ...input, id: crypto.randomUUID() };
      }
      const parsed = schema.parse(entity);
      await client.execute({
        sql: `INSERT INTO ${table} (id, data) VALUES (?, ?)`,
        args: [parsed.id, JSON.stringify(parsed)],
      });
      return parsed;
    },
    async update(id: string, patch: Partial<T>): Promise<T> {
      const result = await client.execute({
        sql: `SELECT data FROM ${table} WHERE id = ?`,
        args: [id],
      });
      if (result.rows.length === 0) throw new Error(`Entity ${id} not found in ${table}`);
      const existing = schema.parse(JSON.parse(result.rows[0].data as string));
      const updated = schema.parse({
        ...existing,
        ...patch,
        ...(timestamps === 'createdAt-updatedAt' ? { updatedAt: new Date().toISOString() } : {}),
      });
      await client.execute({
        sql: `UPDATE ${table} SET data = ? WHERE id = ?`,
        args: [JSON.stringify(updated), id],
      });
      return updated;
    },
    async delete(id: string): Promise<void> {
      await client.execute({
        sql: `DELETE FROM ${table} WHERE id = ?`,
        args: [id],
      });
    },
  };
}

export function createTursoRepo(): Repository {
  const client = getTursoClient();

  return {
    projects: {
      ...createTursoCollection(client, 'projects', ProjectSchema, 'createdAt-updatedAt'),
      async get(id: string) {
        const result = await client.execute({
          sql: 'SELECT data FROM projects WHERE id = ?',
          args: [id],
        });
        if (result.rows.length === 0) return null;
        return ProjectSchema.parse(JSON.parse(result.rows[0].data as string));
      },
    },
    ideas: createTursoCollection(client, 'ideas', IdeaSchema, 'timestamp'),
    fundingOpportunities: {
      ...createTursoCollection(client, 'funding_opportunities', FundingOpportunitySchema, 'createdAt-updatedAt'),
      async get(id: string) {
        const result = await client.execute({
          sql: 'SELECT data FROM funding_opportunities WHERE id = ?',
          args: [id],
        });
        if (result.rows.length === 0) return null;
        return FundingOpportunitySchema.parse(JSON.parse(result.rows[0].data as string));
      },
    },
    impactEntries: createTursoCollection(client, 'impact_entries', ImpactEntrySchema, 'createdAt-updatedAt'),
    costShareEntries: createTursoCollection(client, 'cost_share_entries', CostShareEntrySchema, 'createdAt-updatedAt'),
    gateDecisions: createTursoCollection(client, 'gate_decisions', GateDecisionSchema, 'none'),
    membershipRecords: createTursoCollection(client, 'membership_records', MembershipRecordSchema, 'none'),
    revenueEntries: createTursoCollection(client, 'revenue_entries', RevenueEntrySchema, 'none'),
    workforcePlacements: createTursoCollection(client, 'workforce_placements', WorkforcePlacementSchema, 'createdAt-updatedAt'),
    ipDisclosures: createTursoCollection(client, 'ip_disclosures', IPDisclosureSchema, 'createdAt-updatedAt'),
    regionalAssets: createTursoCollection(client, 'regional_assets', RegionalAssetSchema, 'createdAt-updatedAt'),
    partners: createTursoCollection(client, 'partners', PartnerSchema, 'none'),
    portfolioConfig: {
      async get() {
        const result = await client.execute("SELECT data FROM portfolio_config WHERE id = 'singleton'");
        if (result.rows.length === 0) throw new Error('Portfolio config not found');
        return PortfolioConfigSchema.parse(JSON.parse(result.rows[0].data as string));
      },
      async update(patch) {
        const config = await this.get();
        const updated = PortfolioConfigSchema.parse({ ...config, ...patch });
        await client.execute({
          sql: "UPDATE portfolio_config SET data = ?, updated_at = datetime('now') WHERE id = 'singleton'",
          args: [JSON.stringify(updated)],
        });
        return updated;
      },
    },
  };
}
```

- [ ] **Step 3: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Zero errors. `createTursoRepo()` satisfies the `Repository` interface.

- [ ] **Step 4: Commit**

```bash
git add repo/turso-client.ts repo/turso.ts
git commit -m "feat: implement Turso repository behind existing Repository interface"
```

---

### Task 5: Seed data migration script + repo factory

**Files:**
- Create: `repo/seed-turso.ts`
- Create: `repo/index.ts`
- Modify: `.env.local.example`

- [ ] **Step 1: Create repo factory**

```typescript
// repo/index.ts
import type { Repository } from './types';

export async function createRepo(seedData: Parameters<typeof import('./local-storage').createLocalStorageRepo>[0]): Promise<Repository> {
  if (process.env.TURSO_DATABASE_URL) {
    const { createTursoRepo } = await import('./turso');
    return createTursoRepo();
  }
  const { createLocalStorageRepo } = await import('./local-storage');
  return createLocalStorageRepo(seedData);
}
```

- [ ] **Step 2: Create seed script for Turso**

```typescript
// repo/seed-turso.ts
// Run: npx tsx repo/seed-turso.ts
// Seeds the Turso database with initial PIC data from data/seed*.ts

import { readFileSync } from 'fs';
import { getTursoClient } from './turso-client';

async function seed() {
  const client = getTursoClient();

  // Run schema
  const schema = readFileSync('repo/schema.sql', 'utf-8');
  const statements = schema.split(';').filter((s) => s.trim());
  for (const sql of statements) {
    await client.execute(sql);
  }

  // Import seed data (dynamic import for TS path aliases)
  // Note: actual implementation will need to import from compiled data/seed*.ts
  // or use tsx which handles path aliases
  console.log('Schema created. Seed data import requires running through Next.js context.');
  console.log('Use the /api/admin/seed endpoint (Task 6) for data seeding.');
}

seed().catch(console.error);
```

- [ ] **Step 3: Add Turso env vars to `.env.local.example`**

Append to `.env.local.example`:

```
# Turso Database (production persistence — omit for localStorage dev mode)
TURSO_DATABASE_URL=
TURSO_AUTH_TOKEN=
```

- [ ] **Step 4: Commit**

```bash
git add repo/index.ts repo/seed-turso.ts .env.local.example
git commit -m "feat: add repo factory (localStorage/Turso) and seed migration script"
```

---

### Task 6: Wire Turso into StoreProvider + seed API route

**Files:**
- Modify: `components/providers/StoreProvider` (or wherever repo is created)
- Create: `app/api/admin/seed/route.ts`

- [ ] **Step 1: Update StoreProvider to use repo factory**

Replace the direct `createLocalStorageRepo(seedData)` call with the factory:

```typescript
import { createRepo } from '@/repo';
// ...
const repo = await createRepo(seedData);
```

Since `createRepo` is async and StoreProvider runs on mount, wrap in a useEffect that handles the async initialization. The existing `isHydrated` flag already gates the UI.

- [ ] **Step 2: Create admin seed API route**

```typescript
// app/api/admin/seed/route.ts
import { auth } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';
import { getTursoClient } from '@/repo/turso-client';
import { readFileSync } from 'fs';
import path from 'path';

export async function POST() {
  const { userId } = await auth();
  if (!userId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  // Only allow seeding if TURSO_DATABASE_URL is set
  if (!process.env.TURSO_DATABASE_URL) {
    return NextResponse.json({ error: 'Turso not configured' }, { status: 400 });
  }

  const client = getTursoClient();

  // Run schema
  const schemaPath = path.join(process.cwd(), 'repo/schema.sql');
  const schema = readFileSync(schemaPath, 'utf-8');
  const statements = schema.split(';').filter((s) => s.trim());
  for (const sql of statements) {
    await client.execute(sql);
  }

  // Check if already seeded
  const existing = await client.execute('SELECT COUNT(*) as count FROM projects');
  if ((existing.rows[0].count as number) > 0) {
    return NextResponse.json({ message: 'Already seeded', count: existing.rows[0].count });
  }

  // Import and insert seed data
  // This runs in Node.js context where path aliases work
  const { seedProjects } = await import('@/data/seed-projects');
  const { seedPortfolioConfig } = await import('@/data/seed-portfolio-config');
  // ... import other seed collections ...

  // Insert each entity
  for (const project of seedProjects) {
    await client.execute({
      sql: 'INSERT INTO projects (id, data) VALUES (?, ?)',
      args: [project.id, JSON.stringify(project)],
    });
  }

  // Insert portfolio config singleton
  await client.execute({
    sql: "INSERT INTO portfolio_config (id, data) VALUES ('singleton', ?)",
    args: [JSON.stringify(seedPortfolioConfig)],
  });

  return NextResponse.json({ message: 'Seeded successfully' });
}
```

- [ ] **Step 3: Verify build + test**

Run: `npx tsc --noEmit && npm test && npm run build`
Expected: Everything passes. In dev mode (no TURSO_DATABASE_URL), app still uses localStorage.

- [ ] **Step 4: Commit**

```bash
git add components/providers/ app/api/admin/seed/ repo/index.ts
git commit -m "feat: wire Turso into StoreProvider with localStorage fallback + seed API"
```

---

### Task 7: Turso integration test

**Files:**
- Create: `repo/__tests__/turso.test.ts`

- [ ] **Step 1: Write integration test using in-memory libsql**

`@libsql/client` supports `:memory:` for testing — no network needed.

```typescript
// repo/__tests__/turso.test.ts
import { describe, it, expect, beforeEach } from 'vitest';
import { createClient } from '@libsql/client';
import { readFileSync } from 'fs';
import path from 'path';

// Test that the schema creates all tables and basic CRUD works
describe('turso schema', () => {
  let client: ReturnType<typeof createClient>;

  beforeEach(async () => {
    client = createClient({ url: ':memory:' });
    const schema = readFileSync(path.join(process.cwd(), 'repo/schema.sql'), 'utf-8');
    const statements = schema.split(';').filter((s) => s.trim());
    for (const sql of statements) {
      await client.execute(sql);
    }
  });

  it('creates all 13 entity tables + portfolio_config', async () => {
    const result = await client.execute(
      "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name"
    );
    const tables = result.rows.map((r) => r.name);
    expect(tables).toContain('projects');
    expect(tables).toContain('ideas');
    expect(tables).toContain('portfolio_config');
    expect(tables.length).toBeGreaterThanOrEqual(13);
  });

  it('CRUD on projects table', async () => {
    const data = JSON.stringify({ id: 'p1', name: 'Test' });
    await client.execute({ sql: 'INSERT INTO projects (id, data) VALUES (?, ?)', args: ['p1', data] });

    const result = await client.execute('SELECT data FROM projects WHERE id = ?', ['p1']);
    expect(result.rows).toHaveLength(1);
    expect(JSON.parse(result.rows[0].data as string).name).toBe('Test');

    await client.execute({ sql: 'DELETE FROM projects WHERE id = ?', args: ['p1'] });
    const after = await client.execute('SELECT data FROM projects');
    expect(after.rows).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test**

Run: `npx vitest run repo/__tests__/turso.test.ts`
Expected: All tests pass.

- [ ] **Step 3: Commit**

```bash
git add repo/__tests__/turso.test.ts
git commit -m "test: add Turso schema integration tests with in-memory libsql"
```

---

## Sub-phase C: Error UX + Data Export

**Why third:** Users need to know when saves fail, and admins need a way to export/backup data.

### Task 8: Toast notifications on store errors

**Files:**
- Create: `lib/toast-errors.ts`
- Modify: All 13 store slice files in `store/`

Currently all store slice `catch` blocks log to `console.error` only. Sonner v1.7.4 is already installed and wired in the layout.

- [ ] **Step 1: Create toast error helper**

```typescript
// lib/toast-errors.ts
import { toast } from 'sonner';

export function toastError(action: string, error: unknown) {
  const message = error instanceof Error ? error.message : 'Unknown error';
  toast.error(`Failed to ${action}`, { description: message });
}
```

- [ ] **Step 2: Add toast calls to each store slice catch block**

For each of the 13 store slice files, import `toastError` and add a `toastError('load projects', error)` call alongside the existing `console.error`. Do NOT remove the `console.error` — keep both.

Pattern per slice (example from `project-slice.ts`):

```typescript
import { toastError } from '@/lib/toast-errors';

// In each catch block:
catch (error) {
  console.error('Failed to load projects:', error);
  toastError('load projects', error);
}
```

Repeat for all CRUD operations in all 13 slices. Each slice has 4-6 catch blocks (load, add, update, delete, plus any custom actions).

- [ ] **Step 3: Run tests**

Run: `npm test`
Expected: All 234 tests still pass. Tests don't render toasts (they run in jsdom without Sonner provider), so the toast calls are effectively no-ops in test context.

If tests fail due to `toast` import in non-browser context: mock `sonner` in test setup.

- [ ] **Step 4: Commit**

```bash
git add lib/toast-errors.ts store/
git commit -m "feat: add toast notifications on all store error paths via Sonner"
```

---

### Task 9: Data export/import for backup

**Files:**
- Create: `lib/data-export.ts`
- Create: `components/settings/DataManagement.tsx`
- Modify: `app/settings/page.tsx` (or settings client component)

- [ ] **Step 1: Create export/import utilities**

```typescript
// lib/data-export.ts
import { getRepo } from '@/store/repo-ref';

export async function exportAllData(): Promise<string> {
  const repo = getRepo();
  const data = {
    exportedAt: new Date().toISOString(),
    version: '1.0',
    projects: await repo.projects.list(),
    ideas: await repo.ideas.list(),
    fundingOpportunities: await repo.fundingOpportunities.list(),
    impactEntries: await repo.impactEntries.list(),
    costShareEntries: await repo.costShareEntries.list(),
    gateDecisions: await repo.gateDecisions.list(),
    membershipRecords: await repo.membershipRecords.list(),
    revenueEntries: await repo.revenueEntries.list(),
    workforcePlacements: await repo.workforcePlacements.list(),
    ipDisclosures: await repo.ipDisclosures.list(),
    regionalAssets: await repo.regionalAssets.list(),
    partners: await repo.partners.list(),
    portfolioConfig: await repo.portfolioConfig.get(),
  };
  return JSON.stringify(data, null, 2);
}

export function downloadJson(jsonString: string, filename: string) {
  const blob = new Blob([jsonString], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
```

- [ ] **Step 2: Create DataManagement settings component**

A card in Settings with "Export Data" and "Import Data" buttons. Export downloads a timestamped JSON file. Import reads a JSON file and writes all entities back through the repo (with Zod validation at the boundary).

- [ ] **Step 3: Wire into settings page**

Add `<DataManagement />` to the settings page.

- [ ] **Step 4: Verify manually**

Run: `npm run dev`
Navigate to Settings, click Export. Verify JSON file downloads with all entity data.

- [ ] **Step 5: Commit**

```bash
git add lib/data-export.ts components/settings/DataManagement.tsx app/settings/
git commit -m "feat: add data export/import for backup in settings"
```

---

## Sub-phase D: E2E Tests + Accessibility + Roles

**Why last:** These add quality confidence and governance polish. They're important but don't block initial deployment.

### Task 10: Playwright setup + first E2E test

**Files:**
- Modify: `package.json` (via npm install)
- Create: `playwright.config.ts`
- Create: `e2e/smoke.spec.ts`

- [ ] **Step 1: Install Playwright**

```bash
npm install -D @playwright/test
npx playwright install chromium
```

- [ ] **Step 2: Create Playwright config**

```typescript
// playwright.config.ts
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  retries: 1,
  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  webServer: {
    command: 'npm run dev',
    port: 3000,
    reuseExistingServer: true,
  },
});
```

- [ ] **Step 3: Create smoke test**

```typescript
// e2e/smoke.spec.ts
import { test, expect } from '@playwright/test';

// Note: Clerk auth in E2E requires either:
// 1. Clerk testing tokens (recommended)
// 2. Bypassing auth in test env
// For now, test the public routes only

test('sign-in page loads', async ({ page }) => {
  await page.goto('/sign-in');
  await expect(page).toHaveTitle(/sign in/i);
});
```

- [ ] **Step 4: Add npm script**

Add to `package.json` scripts:

```json
"test:e2e": "playwright test"
```

- [ ] **Step 5: Run E2E test**

Run: `npm run test:e2e`
Expected: Smoke test passes.

- [ ] **Step 6: Commit**

```bash
git add playwright.config.ts e2e/ package.json package-lock.json
git commit -m "test: add Playwright E2E setup with smoke test"
```

---

### Task 11: E2E test — authenticated critical path

**Files:**
- Create: `e2e/auth.setup.ts`
- Create: `e2e/critical-path.spec.ts`

This requires Clerk testing tokens. See: https://clerk.com/docs/testing/playwright

- [ ] **Step 1: Set up Clerk test auth**

Follow Clerk's Playwright integration guide to create a test user and auth setup file that stores session state for reuse across tests.

- [ ] **Step 2: Write critical path E2E**

Test flow: Sign in → Dashboard loads → Navigate to Pipeline → Create project → Open project detail → Advance stage → Navigate to Impact → Add impact entry → Navigate to Reports → Generate report.

This covers the primary user journey for a consortium administrator.

- [ ] **Step 3: Run E2E**

Run: `npm run test:e2e`
Expected: All tests pass.

- [ ] **Step 4: Add E2E to CI pipeline**

Add a separate job in `.github/workflows/ci.yml` for Playwright tests (runs after the `quality` job).

- [ ] **Step 5: Commit**

```bash
git add e2e/ .github/workflows/ci.yml
git commit -m "test: add authenticated E2E critical path test with Clerk"
```

---

### Task 12: Accessibility audit + fixes

**Files:**
- Modify: `app/layout.tsx` (skip-nav)
- Modify: Various components as needed

- [ ] **Step 1: Add skip-navigation link**

Add a visually-hidden skip link as the first focusable element in `app/layout.tsx`:

```tsx
<a
  href="#main-content"
  className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:p-4 focus:bg-background focus:text-foreground"
>
  Skip to main content
</a>
```

Add `id="main-content"` to the main content area.

- [ ] **Step 2: Run automated accessibility scan**

Use Playwright's accessibility testing:

```typescript
// e2e/accessibility.spec.ts
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('dashboard has no critical accessibility violations', async ({ page }) => {
  // Requires authenticated state from auth.setup.ts
  await page.goto('/dashboard');
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter((v) => v.impact === 'critical')).toHaveLength(0);
});
```

Install: `npm install -D @axe-core/playwright`

- [ ] **Step 3: Fix critical violations**

Address any critical/serious violations found by axe. Common fixes:
- Missing form labels
- Low contrast text
- Missing alt text on images
- Missing landmark roles

- [ ] **Step 4: Commit**

```bash
git add app/layout.tsx e2e/accessibility.spec.ts components/
git commit -m "a11y: add skip-nav, fix critical accessibility violations"
```

---

### Task 13: Role-based UI gating with Clerk organizations

**Files:**
- Create: `lib/permissions.ts`
- Create: `hooks/use-permissions.ts`
- Modify: Components that need role gating

Clerk organizations support roles (admin, member). The consortium needs at minimum:
- **Admin:** Can create/delete projects, manage settings, export data, manage members
- **Member:** Can view everything, edit assigned projects, add ideas, cannot delete

- [ ] **Step 1: Define permission model**

```typescript
// lib/permissions.ts
export type Role = 'admin' | 'member';

export const PERMISSIONS = {
  'project:create': ['admin'],
  'project:delete': ['admin'],
  'settings:manage': ['admin'],
  'data:export': ['admin'],
  'idea:create': ['admin', 'member'],
  'idea:vote': ['admin', 'member'],
  'project:edit': ['admin', 'member'],
  'report:generate': ['admin'],
} as const;

export type Permission = keyof typeof PERMISSIONS;

export function hasPermission(role: Role, permission: Permission): boolean {
  return PERMISSIONS[permission].includes(role);
}
```

- [ ] **Step 2: Create usePermissions hook**

```typescript
// hooks/use-permissions.ts
import { useOrganization } from '@clerk/nextjs';
import { hasPermission, type Permission, type Role } from '@/lib/permissions';

export function usePermissions() {
  const { membership } = useOrganization();
  const role: Role = (membership?.role as Role) ?? 'member';

  return {
    role,
    can: (permission: Permission) => hasPermission(role, permission),
  };
}
```

- [ ] **Step 3: Gate UI elements**

Wrap destructive/admin actions with permission checks:

```tsx
const { can } = usePermissions();

{can('project:delete') && (
  <Button variant="destructive" onClick={handleDelete}>Delete</Button>
)}
```

Apply to: delete buttons, settings page access, data export button, project create button.

- [ ] **Step 4: Verify — test as admin and member**

Create two Clerk test users with different org roles. Verify member cannot see delete buttons or access settings.

- [ ] **Step 5: Commit**

```bash
git add lib/permissions.ts hooks/use-permissions.ts components/
git commit -m "feat: add role-based UI gating with Clerk organizations"
```

---

### Task 14: List virtualization for scalability

**Files:**
- Modify: `package.json` (via npm install)
- Modify: Pipeline grid/list components

- [ ] **Step 1: Install TanStack Virtual**

```bash
npm install @tanstack/react-virtual
```

- [ ] **Step 2: Add virtualization to pipeline grid**

The pipeline view (Kanban/Grid) renders all projects. For 100+ projects, this becomes slow. Wrap the grid view's project list with `useVirtualizer` from TanStack Virtual.

Only apply to the Grid view (not Kanban — Kanban columns are naturally bounded by stage count).

- [ ] **Step 3: Add virtualization to any large table**

Apply to: impact ledger table, revenue entries table, workforce placements table — any list that could grow beyond ~50 rows.

- [ ] **Step 4: Verify performance**

Create 200 test projects via the store. Verify grid renders smoothly without jank.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json components/pipeline/ components/impact/ components/revenue/ components/workforce/
git commit -m "perf: add list virtualization for large datasets via TanStack Virtual"
```

---

### Task 15: Seed data → real data migration + first deployment

**Files:**
- Modify: `components/providers/StoreProvider` (conditional seeding)
- Create: `DEPLOYMENT.md`

- [ ] **Step 1: Make seed data conditional**

Currently seed data loads on every fresh browser. For production, seed data should only load on first run (Turso: via seed API) or when localStorage is empty.

Verify the StoreProvider already handles this (it does — localStorage falls back to seed data when empty, and Turso reads from DB). Document the deployment flow.

- [ ] **Step 2: Write deployment guide**

Create `DEPLOYMENT.md` covering:
1. Clerk setup (create app, get keys)
2. Turso setup (`turso db create pic-innovationos`, get URL + token)
3. Vercel deployment (connect repo, set env vars)
4. First-run seed (`POST /api/admin/seed`)
5. Ongoing operations (backup via export, monitoring)

- [ ] **Step 3: Commit**

```bash
git add DEPLOYMENT.md components/providers/
git commit -m "docs: add deployment guide for Vercel + Turso + Clerk production setup"
```

---

## Implementation Status

Updated: 2026-03-16

- Tasks 1-2: Not started (Sub-phase A — CI/CD + Security)
- Tasks 3-7: Not started (Sub-phase B — Turso Persistence)
- Tasks 8-9: Not started (Sub-phase C — Error UX + Data Export)
- Tasks 10-15: Not started (Sub-phase D — E2E + A11y + Roles)

---

## Summary

| Sub-phase | Tasks | New Files | Key Dependencies |
|-|-|-|-|
| A: CI/CD + Security | 1-2 | 1 workflow, 0 new source | None |
| B: Turso Persistence | 3-7 | 5 new source, 1 test | `@libsql/client` |
| C: Error UX + Export | 8-9 | 2 new source, 1 component | None (Sonner exists) |
| D: E2E + A11y + Roles | 10-15 | 5 test, 3 source, 1 doc | `@playwright/test`, `@axe-core/playwright`, `@tanstack/react-virtual` |

**Total:** 15 tasks, ~20 new files, 3 new npm dependencies.
