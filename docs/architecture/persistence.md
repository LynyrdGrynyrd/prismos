# Persistence Strategy — PIC InnovationOS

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

## localStorage Implementation (Day 1)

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

## Future: Turso Migration Path

When ready to add multi-user or server-side persistence:

1. Create `createTursoRepo()` implementing the same `Repository` interface
2. Create `app/api/` routes that call the Turso repo server-side (`@libsql/client` cannot run in browser)
3. Create `createApiRepo()` that calls those API routes from the client — same `Repository` interface
4. Swap the repo instantiation in the store provider
5. Add a migration script to move localStorage data to Turso on first load
6. Components, hooks, and store slices remain unchanged

**Important:** The repo abstraction is necessary but not sufficient for the Turso swap. Because `@libsql/client` is server-only, Turso requires API route intermediaries (`app/api/projects/route.ts`, etc.). The localStorage repo runs client-side directly; the Turso repo will be a thin client that calls Next.js API routes. Plan for this in Phase 3.

### Why Turso over Postgres/Supabase

- SQLite semantics — simpler schema, no ORM needed
- Edge-compatible — works from Vercel serverless functions
- Free tier — 500 databases, 9GB storage, 25M row reads/month
- Embedded replicas — can run a local SQLite for offline-first if needed later
- libSQL driver — tiny client, no heavy SDK

### Why not Supabase/Postgres

- Overkill for a portfolio tool with <100 projects
- Row-level security adds auth complexity we don't need yet
- PostgREST API adds a translation layer between our types and the DB
- Real-time subscriptions are wasted on a single-user tool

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
