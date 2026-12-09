# Persistence Strategy — PIC InnovationOS

> **Status (2026-12):** Historical. The data-access layer (`lib/dal.ts`, with
> dal-client / dal-api / dal-server) is the only persistence path; slices save
> through `persist()` in `store/prism-project-write.ts`. The `repo/`
> abstraction, the legacy PIC slices, `data/seed.ts` and the Turso schema
> described below were deleted as dead code.

## Design Principle

Components never know where data lives. A repository abstraction sits between the Zustand store and the storage backend. Day 1 = localStorage. Day 30 = SQLite via Turso. Zero component changes required.

## Repository Interface

```typescript
interface Repository {
  projects: {
    list(): Promise<Project[]>;
    get(id: string): Promise<Project | null>;
    create(project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>): Promise<Project>;
    update(id: string, patch: Partial<Project>): Promise<Project>;
    delete(id: string): Promise<void>;
  };
  ideas: {
    list(): Promise<Idea[]>;
    create(idea: Omit<Idea, 'id' | 'timestamp'>): Promise<Idea>;
    update(id: string, patch: Partial<Idea>): Promise<Idea>;
    delete(id: string): Promise<void>;
  };
  portfolioConfig: {
    get(): Promise<PortfolioConfig>;
    update(patch: Partial<PortfolioConfig>): Promise<PortfolioConfig>;
  };
}
```

## Legacy localStorage Implementation (PIC fork)

> The `pic-ios-*` keys below are **legacy PIC InnovationOS** keys. PrismOS uses `prismos-*`
> keys (see `store/prism-storage.ts`, e.g. `prismos-prism-projects`, `prismos-prism-ideas`,
> `prismos-prism-portfolio`). The legacy repo abstraction is preserved for backward
> compatibility but new code uses the DAL (`lib/dal-*.ts`) per the banner above.

```typescript
function createLocalStorageRepo(): Repository {
  const KEYS = {
    projects: 'pic-ios-projects',
    ideas: 'pic-ios-ideas',
    portfolioConfig: 'pic-ios-portfolio-config',
  };

  // Read from localStorage, validate with Zod, return typed data
  // Write: serialize to JSON, store under namespaced key
  // Seed: if key doesn't exist, load from data/seed.ts
}
```

### localStorage Keys (namespaced to avoid collision)

| Key | Content |
|-|-|
| `pic-ios-projects` | Project[] |
| `pic-ios-ideas` | Idea[] |
| `pic-ios-portfolio-config` | PortfolioConfig |
| `pic-ios-prism-session` | Current PRISM drawer state (ephemeral) |
| `pic-ios-theme` | 'light' \| 'dark' |
| `pic-ios-filters` | Active filter/sort state |

### Zod Validation

Every read from localStorage passes through Zod schemas before entering the store. Invalid data falls back to seed data with a console warning. This prevents corrupt localStorage from crashing the app.

## Phase 4: Drizzle DAL + Better Auth (Shipped)

PrismOS slices are being migrated from raw localStorage to a three-DAL architecture:

```
localStorage mode (default):
  StoreProvider → dal-client.ts → window.localStorage

DB mode (PRISMOS_DB set):
  StoreProvider → dal-api.ts → fetch('/api/dal/...') → dal-server.ts → Drizzle/libsql
```

**Key constraint:** `@libsql/client` cannot run in the browser. In DB mode, client-side Zustand slices call Next.js API routes (`app/api/dal/`) which are thin wrappers around the server-side Drizzle DAL. All API routes are auth-gated via Better Auth session checks.

### Three DAL Implementations

| File | Runtime | Used When |
|-|-|-|
| `lib/dal-client.ts` | Browser | localStorage mode (default, no auth) |
| `lib/dal-api.ts` | Browser | DB mode — calls `/api/dal/*` routes via fetch |
| `lib/dal-server.ts` | Node.js | API routes only — Drizzle queries against libsql |

### Auth: Better Auth (replaces Clerk)

Better Auth is self-hosted (no SaaS dependency), supports passkeys + TOTP 2FA, and stores sessions in the same libsql database. The first account becomes the director (`databaseHooks` in `lib/auth.ts`). Later sign-ups are refused until invites are built.

### Why Drizzle ORM over raw @libsql/client

- Schema management + generated migrations (committed to version control)
- Type-safe queries aligned with Zod schemas
- SQLite PRAGMAs (WAL, FK enforcement) configured at connection time
- Same underlying libsql transport — still supports Turso URLs for cloud deployment

### Why not Supabase/Postgres

- Overkill for a portfolio tool with <100 projects
- Row-level security adds auth complexity we don't need yet
- SQLite file deployment is simpler for self-hosted Docker

## Seed Data Flow

```
First visit (no localStorage) →
  1. Check pic-ios-projects key → empty
  2. Load seed data from data/seed.ts (transformed PIC PORTFOLIO_DATA)
  3. Write to localStorage
  4. Zustand store hydrates from localStorage
  5. User sees pre-populated GAC portfolio

Subsequent visits →
  1. Check pic-ios-projects key → has data
  2. Validate with Zod
  3. Zustand store hydrates
  4. User sees their current data
```

## Data Size Estimates

| Entity | Count | Avg Size | Total |
|-|-|-|-|
| Projects | 18 (seed) → ~50 max | ~2KB each | ~100KB |
| Ideas | 0 → ~100 max | ~500B each | ~50KB |
| Portfolio Config | 1 | ~20KB | ~20KB |
| PRISM Evaluations | ~2 per project | ~3KB each | ~300KB |

**Total:** Well under localStorage's 5MB limit for foreseeable usage. Turso migration is for multi-user, not size.
