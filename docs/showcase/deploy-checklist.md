# Deploy checklist: the public demo

The demo is the localStorage build on Netlify, with no auth and no database. Tick every box in the release PR and paste the output of each command. Run commands from the repository root. `BASE` is the URL under test: a local production build in steps 1 to 3, the deployed site in step 4.

## 1. Build

- [ ] No auth or database variables: `env | grep -E '^(PRISMOS_DB|NEXT_PUBLIC_AUTH_ENABLED|BETTER_AUTH_)'` prints nothing.
- [ ] `npm ci && npm run verify` passes.
- [ ] `npm run test:e2e` passes. It builds the app and serves it with `npm start`.

## 2. Config

Start a local production build, then set `BASE`:

```bash
npm run build && PORT=3000 PRISMOS_SITE_URL=http://localhost:3000 npm start
BASE=http://localhost:3000
```

| Done | Check (pre-launch finding, roadmap item) | Command | Expect |
|-|-|-|-|
| [ ] | Auth is on only for `true`; `.env.example` keeps auth and database lines commented (F4, X-10) | `grep -c "=== 'true'" platform/runtime/auth-flag.ts; grep -cE '^(PRISMOS_DB\|NEXT_PUBLIC_AUTH_ENABLED)=' .env.example` | `1`, then `0` |
| [ ] | HSTS, no `X-Powered-By`, no echoed nonce (F5, X-10) | `curl -sI $BASE/dashboard \| grep -iE '^(strict-transport-security\|x-powered-by\|x-nonce):'` | only `strict-transport-security: max-age=63072000; includeSubDomains` (on Netlify: its own `max-age=31536000; includeSubDomains; preload`) |
| [ ] | Zod runs jitless, so the CSP sees no eval (F6, X-10) | `grep -c 'jitless: true' shared/lib/zod.ts` | `1`; `e2e/production-smoke.spec.ts` passed in step 1 |
| [ ] | Auth pages answer 404 (F7, X-10) | `for p in sign-in sign-up auth/mfa-setup; do curl -s -o /dev/null -w "$p %{http_code}\n" $BASE/$p; done` | three `404` |
| [ ] | Global error page, server error log, health probe (F8, X-11) | `ls app/global-error.tsx instrumentation.ts; curl -s $BASE/api/health` | both files; `"mode":"localStorage"` and `"authEnabled":false` |
| [ ] | Image optimizer off (F9, X-11) | `curl -s -o /dev/null -w "%{http_code}\n" "$BASE/_next/image?url=%2Ficon-512.png&w=640&q=75"` | `404` |
| [ ] | sharp and libvips left out of the output, licences logged (F10, X-11) | `find .next/standalone -path '*@img*' -o -path '*node_modules/sharp*' \| wc -l; grep -cE 'sharp\|caniuse-lite' docs/architecture/dependency-audit.md` | `0`, then `2` |
| [ ] | The data-in-browser notice (F12, X-08) | `grep -c 'Your data stays in this browser' composition/data/ui/DemoDataBanner.tsx` | `1`; `e2e/first-visit.spec.ts` passed in step 1 |
| [ ] | Clear All removes the reviewer name (F13, X-08) | `npx vitest run composition/data/__tests__/replace-all.test.ts -t 'reviewer name'` | 1 passed |
| [ ] | No indexing, absolute share URL, plain card (F14, X-11) | `curl -s $BASE/robots.txt; curl -s $BASE/ \| grep -oE '(og:url\|twitter:card)" content="[^"]*"'` | `Disallow: /`; og:url is `PRISMOS_SITE_URL`; card `summary` |
| [ ] | `.observer.lock` untracked (F16, X-11) | `git ls-files .observer.lock` | nothing |
| [ ] | Dependency advisories (F17, X-11) | `npm audit --omit=dev --audit-level=high; ls .github/dependabot.yml` | `found 0 vulnerabilities`; the file |
| [ ] | Startup work off the first paint (PERF-2, X-12) | `e2e/first-paint.spec.ts` in step 1 | passed |
| [ ] | Data safety: a confirm before every replace, rollback when a write fails, a complete export (F1, F11, F18, S1, S4, S5; X-08, X-09) | `npx vitest run composition/data`; `e2e/persistence.spec.ts` in step 1 | all passed |

## 3. Content

- [ ] Every item in the roadmap's tier 0 and waves 1 to 5 is done (`docs/ROADMAP.md`).
- [ ] The trademark appears only in citations, code comments and the trademark notices: `git grep -n "Stage[-]Gate" -- app modules composition shared | grep -vE "__tests__|@see|^[^:]+:[0-9]+:\s*/?\*|Cooper, R\.G\.|registered|Stage[-]Gate&reg;|Stage[-]Gate International"` prints nothing.
- [ ] No employer or other real-company names: the owner runs `git grep -niE '<names>'` with their own list, which stays out of the repo, and it prints nothing.
- [ ] Report 09 is not committed: `git ls-files docs/research/09-competitive-landscape.md; git status --short | grep 09-competitive` prints nothing.
- [ ] The repo's visibility matches the GitHub links on the landing page (F3). Before the repo goes public, the owner removes the research PDFs from history (F3) and the non-noreply commit emails (F15).
- [ ] The company logos stay (F2, owner decision 2026-12-09).

## 4. Netlify, then the deployed site

The owner sets up the Netlify site:

- [ ] The build comes from `netlify.toml`: `npm run build` with the Next.js plugin.
- [ ] The only environment variable is `PRISMOS_SITE_URL`: the site's URL with `https://` and no trailing slash.
- [ ] The team has a spend cap or usage alert, so a traffic spike cannot run up a bill (F9).
- [ ] An external uptime check calls `/api/health` and alerts unless it gets 200 with `"mode":"localStorage"` (F8).

After the deploy, with `BASE` set to the site's URL:

- [ ] `curl -s $BASE/api/health` shows `"mode":"localStorage"`, `"authEnabled":false` and, in `gitSha`, the commit you deployed.
- [ ] The header, robots and share-card rows of step 2 give the same results, and og:url is the site's URL.
- [ ] A fresh browser window opens the dashboard with the sample data, and Pipeline lists 11 projects.
- [ ] `PLAYWRIGHT_BASE_URL=$BASE npx playwright test e2e/production-smoke.spec.ts e2e/walkthrough.spec.ts` passes.
- [ ] The owner times one dry run of `docs/showcase/walkthrough.md`: under 2:15.

## 5. Sign-off

- [ ] The owner signs off in the release PR. Nothing is deployed or linked publicly before that.
