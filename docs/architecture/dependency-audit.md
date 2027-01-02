# Dependency Audit Ledger

> **Purpose:** record license + maintenance state of every npm dependency where licensing matters or where an upstream stale-package risk could surface (single-maintainer, infrequent releases). Re-audit on the schedule below.
>
> **Schedule:** review every 6 months (next: 2026-10-26) AND before any major refactor that adds new heavyweight dependencies.

Pippin (PrismOS until 0.9.0) is **MIT-licensed**. Anything we link or bundle must be MIT-compatible: MIT, ISC, BSD-2/3, Apache-2.0, Unlicense, CC0. The following licenses are **disallowed** in the bundle: GPL (any version), LGPL (when statically linked / bundled), AGPL, CC-BY-NC, source-available-not-OSI.

This file is the canonical place to record (a) packages we considered and rejected, with the reason, so future agents don't re-evaluate; (b) packages whose licenses or maintainers changed, with the audit trail; (c) packages with single-maintainer / rare-release risk, with the fork-watch flag.

---

## Active dependencies — license-sensitive

| Package | License | Version | Last release (verified) | Maintainer | PrismOS use | Audit notes |
|--|--|--|--|--|--|--|
| `yalps` | MIT | 0.6.4 | (verify on next audit) | `IanManske` | Tier 1 portfolio MILP solver — `modules/scenarios/model/optimizer-milp.ts` | Modern TS-native rewrite of `javascript-lp-solver`. Single maintainer; flag for fork-watch if no release in 18 months. |
| `zod` | MIT | 4.x | actively maintained | `colinhacks` | Validation throughout codebase | No concern. |
| `jose` | MIT | 6.3.1 | Already locked with Better Auth | `panva` | Read the verified OIDC issuer and subject, generate local test identities | Verified MIT with npm. Better Auth handles signature, audience and nonce checks. |
| `recharts` | MIT | 3.x | actively maintained | charts community | All chart components | No concern. |
| `pptxgenjs` | MIT | 4.0.1 | 2025-06-26 | Brent Ely | Lazy browser export of editable board packs | Verified with npm. JSZip under the MIT option, pako under MIT and Zlib, remaining new entries MIT or ISC. No external fonts or image fetching. `package.json` overrides transitive `image-size` to `^2.4.0` (verified MIT via `npm view`) to fix `GHSA-5p2g-fcmc-qvqq` and `GHSA-w3rx-r6r6-pgpr` (fixed in `>=2.0.3`). |
| `fflate` | MIT | 0.8.4 | 2026-12-07 | `101arrowz` | Compress large snapshot histories in browser storage and Undo copies | 2026-12-28: verified license and release date with npm. Synchronous compression keeps a version check and write in the same turn. JSON exports keep plain arrays. |
| `driver.js` | MIT | (current) | active | `kamranahmedse` | Guided tour | **Note**: shepherd.js (the alternative) is AGPL — explicitly rejected. CLAUDE.md "Tour: driver.js (NOT shepherd.js — AGPL license conflict)". |
| `@radix-ui/*` | MIT | various | active | Radix team | UI primitives | No concern. 2026-12-14: all twelve primitives bumped together (Dependabot #15, #17-#20 plus the seven it left out): accordion 1.3.4, alert-dialog 1.2.4, checkbox 1.4.4, dialog 1.3.4, dropdown-menu 2.2.4, label 2.1.20, radio-group 1.5.4, select 2.4.4, separator 1.2.3, slot 1.5.3, tabs 1.2.4, tooltip 1.4.4; all MIT, as are the 40 new transitive versions. Bumped alone, Dependabot's five split the shared internals (dismissable-layer, focus-scope, portal) and a Select inside a dialog stopped working from the keyboard (`e2e/keyboard.spec.ts`): bump the primitives together. The new layer code also showed two bugs of ours: a citation's second tap relied on a late outside-press handler to close (`CitationLink` now toggles on touch), and `FinancialsForm`'s reset wiped a field being typed when a save came back (it now keeps dirty values). |
| `next` | MIT | 16.x | active | Vercel | Framework | No concern. 2026-12-09: 15.5 -> 16.5.1. |
| `lucide-react` | ISC | 1.x | active | Lucide | Icons | 2026-12-09: 0.468 -> 1.x. v1 removed brand icons (`Github` replaced by `FolderGit2`) and sets `aria-hidden` by default; an `aria-label` makes an icon visible to screen readers again. |
| `sonner` | MIT | 2.x | active | `emilkowalski` | Toasts | 2026-12-09: 1.7 -> 2.0.8. The 2.0.0 release lists no breaking changes. It still injects its CSS at runtime, so the CSP keeps `style-src 'unsafe-inline'`. |
| `tailwindcss` + `@tailwindcss/postcss` | MIT | 4.x | active | Tailwind Labs | Styling | 2026-12-09: 3.4 -> 4.3.5. Theme moved from `tailwind.config.ts` into `app/globals.css`; `autoprefixer` removed (v4 prefixes itself). |
| `tw-animate-css` | MIT | 1.x | active | `wombosvideo` | shadcn enter/exit animations | 2026-12-09: replaces `tailwindcss-animate`, a v3 JS plugin that v4 cannot load. |
| `tailwind-merge` | MIT | 3.x | active | `dcastil` | `cn()` class merging | 2026-12-09: 2.x -> 3.x for v4 class names. v3 reads an arbitrary `font-[...]` as a weight, so use theme fonts (`font-display`), not literal family names. |
| `vite` | MIT | 8.x | active | Vite team | Test runner (dev only, not bundled) | 2026-12-09: added as a direct devDependency with the move to vitest 5. `.npmrc` sets `legacy-peer-deps=true`, so npm does not install vitest's `vite` peer on its own. |
| `@typescript/native` (alias of `typescript@7`) and `typescript` (alias of `@typescript/typescript6`) | Apache-2.0 | 7.x and 6.0.x | active | Microsoft | Type checking (dev only, not bundled) | 2026-12-09: side-by-side setup from Next's ESLint docs. `tsc` runs TypeScript 7; the `typescript` package is the TypeScript 6 API, which typescript-eslint needs (it peers `typescript <6.1.0`) and which `next build` uses for its own type check (`tsc6`). |
| `@modelcontextprotocol/server` | Apache-2.0 | 2.6.0 | 2026-12-17 | Model Context Protocol project | The MCP server that reads an export (`composition/mcp/`) | 2026-12-25: added with the owner's yes. The stable v2 line; brings `@modelcontextprotocol/core` and `@opentelemetry/api`, both Apache-2.0. Bundled into `prismos-mcp.mjs`, not into the web app; `prismos-mcp-licenses.md` carries the licences beside it. |
| Better Auth | MIT | 1.7.x | active | Better Auth | Auth (opt-in DB mode) | No concern. |
| `drizzle-orm` | Apache-2.0 | 0.45.x | active | Drizzle team | DAL (opt-in DB mode) | No concern. 2026-12-14: corrected from MIT (`npm view drizzle-orm license` gives Apache-2.0 for 0.45.2 and 0.45.4); 0.45.2 -> 0.45.4 (Dependabot #16). |
| `@libsql/client` | MIT | 0.18.x | active | Turso | DB client (opt-in DB mode) | No concern. 2026-12-26: 0.17.0 -> 0.18.0 (`npm view @libsql/client@0.18.0 license` gives MIT, as do `@libsql/core`, `@libsql/hrana-client` and `libsql` 0.5.29). 0.17 left a connection open behind every transaction. 0.18 keeps a pool of up to 20, and `db/file-client.ts` sets up one connection: `db/client.ts` passes `concurrency: 1` for a file. |
| `uqr` | MIT | 0.1.3 | 2026-04-03 (`npm view uqr time.modified`) | unjs | QR code of the two-factor setup URI (`platform/auth/ui/TotpQrCode.tsx`, D-15) | 2026-12-14: added; `npm view uqr@0.1.3 license` gives MIT; no dependencies, 79 KB unpacked. Drawn as SVG paths from `encode()`, not inserted as markup. |
| `sharp` and `@img/sharp-*` (via `next`) | Apache-2.0; the `@img/sharp-libvips-*` binaries are LGPL-3.0-or-later | 0.35.x | active | `lovell` | None: `next/image` is unused | 2026-12-11: `images.unoptimized` turns the optimizer off and `outputFileTracingExcludes` keeps `sharp` and `@img` out of `.next/standalone`, so libvips is never bundled or shipped. |
| `caniuse-lite` (via `next` and `browserslist`) | CC-BY-4.0 | 1.0.x | active | `ai` (browserslist) | Browser-support data read at build time | 2026-12-11: data, not code; it runs only in the build. CC-BY needs attribution, which the package's own LICENSE keeps. |

---

## Rejected dependencies (with reason — DO NOT re-evaluate without contradicting evidence)

| Package | Why rejected | Date | Verified by |
|--|--|--|--|
| `glpk.js` | **GPL-3.0** confirmed via `npm view` (v5.0.0) on 2026-04-26. WASM wrapper of GNU GLPK; GPL infects PrismOS MIT distribution. Same trap as shepherd.js. | 2026-04-26 | `npm view glpk.js license` |
| `shepherd.js` | **AGPL** — guided-tour library; PrismOS uses `driver.js` (MIT) instead. | (predates ledger) | CLAUDE.md note |
| `lp_solve` JS ports | **LGPL** upstream — borderline for bundled browser code; safer to avoid. | 2026-04-26 | research subagent |
| Gurobi / CPLEX WASM | Commercial — not free, not OSS. | 2026-04-26 | known commercial solver |

---

## Considered but supplanted

| Package | Why supplanted | Replaced by |
|--|--|--|
| `javascript-lp-solver` | Original by JWally; **Unlicense** (MIT-compatible). YALPS is its explicit rewrite per its own description, with TS-native API. Last `javascript-lp-solver` release predates YALPS. | `yalps` |

---

## Ecosystem watch — packages we did NOT use but worth re-checking on next audit

| Package | Why on watch |
|--|--|
| `highs` | MIT v1.8.0 (verified 2026-04-26). HiGHS WASM wrapper by `lovasoa`. PrismOS upgrade path if YALPS proves inadequate at >200 projects. Bundle size larger (~200-400KB est.); YALPS is sufficient for current scale. |
| `highs-dx` | MIT v0.2.0 (verified 2026-04-26). TS DX wrapper around HiGHS. Alternative entry point if `highs` ergonomics become painful. |

---

## Re-audit checklist (run every 6 months)

For each package in the "Active dependencies" table:

```bash
npm view <package> license  # confirm license unchanged
npm view <package> version  # check for updates
npm view <package> time --json | jq '.modified'  # last publish date
```

Flag for action:
- License change → IMMEDIATE remediation; assess whether the package is still usable
- No release in 18+ months on a single-maintainer package → fork-watch (mirror to a GitHub fork; document in this ledger)
- Maintainer transferred or repository archived → investigate continuity

For each package in "Rejected dependencies":
- If you find yourself re-evaluating, FIRST re-read the rejection reason. The license trap may have been hard-won (cf. shepherd.js → driver.js). Only re-evaluate if there is *contradicting evidence* (e.g., upstream relicensed to MIT — unlikely but possible).

---

## Provenance

Initial ledger created 2026-04-26 during the portfolio-optimization Tier 1 verification gates (G4). All `[verified]` license entries closed via `npm view <pkg> license` on the same day. The Cooper-citation rigor lessons that produced this ledger:

- v0.2.0 cycle audit caught 4 fake Cooper-paper citations in `modules/portfolio/model/portfolio-analytics.ts`. Discipline lesson: every claim — code citation OR license claim — needs verifiable provenance.
- 4-agent research dispatch for the optimizer phase had 2 of 5 npm package guesses wrong (`highs-js` doesn't exist; `javascript-lp-solver` is Unlicense not MIT). Verification beat memory.
- This ledger institutionalizes the verification step so the lessons survive future agent sessions.

See: `docs/research/21-portfolio-optimization-algorithms.md` § Addendum 2026-04-26 for the algorithmic context.
