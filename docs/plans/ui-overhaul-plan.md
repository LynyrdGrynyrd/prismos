# PrismOS UI Overhaul Plan v1.0

> 10 issues from 4-agent review + 2 whitespace residuals. Revised after PM critique + technical feasibility review.

---

## Critical Corrections from Review

1. **Quadrant labels must use Cooper terminology, NOT BCG**: "Pearls" (high score, high ECV), "Bread & Butter" (low score, high ECV), "Oysters" (high score, low ECV), "White Elephants" (low score, low ECV). Using BCG terms ("Stars"/"Dogs") in front of Cooper is a credibility killer.
2. **Bubble chart uses Recharts ScatterChart** (not visx — visx was deferred to Phase 2). Quadrant labels need `<Customized>` component or absolute SVG `<text>`, NOT `ReferenceLine` label prop.
3. **Sidebar navy must override CSS variables** in `globals.css` (`--sidebar-background`, `--sidebar-foreground`), not just Tailwind className. Dark mode will revert otherwise.
4. **Issue 1 (financial scaling) must run FIRST** — all chart scales depend on it. Also must update the Robo-Picker ECV fixture test.
5. **Confirm `tailwind-merge` is in `cn()` utility** before relying on className overrides for card padding.
6. **Strategic buckets store field confirmed**: `portfolioSettings.strategicBuckets` exists as `StrategicBucket[]` in prism-portfolio-slice.ts.
7. **Test updates required** for Issues 1, 2, 3, 9 — existing test files will break.

---

## Execution Phases

### Phase 0: Foundation (serial, 5 min)
> Must complete before any other work.

| Task | File | Change | Model |
|-|-|-|-|
| 0a | `lib/utils.ts` | Verify `cn()` uses `tailwind-merge` | haiku |
| 0b | Run `npm run test` | Baseline — record passing count | haiku |

---

### Phase 1: Data Foundation (serial, then parallel)

**Step 1.1 — Financial scaling (MUST run first, alone)**

| Task | Files | Change | Model |
|-|-|-|-|
| 1.1a | `data/demo-portfolio.ts` | Multiply all financial fields ×1000 ($2K→$2M, $14K→$14M etc.) | sonnet |
| 1.1b | `lib/__tests__/financial-calculator.test.ts` | Update Robo-Picker fixture: ECV 1112.5→1,112,500. Update all test assertions. | sonnet |
| 1.1c | `npm run test` | Verify tests pass after scaling | — |

**Step 1.2 — Remaining Batch A (all parallel after 1.1)**

| Task | File | Change | Model | Lines |
|-|-|-|-|-|
| A2 | `components/dashboard/InnovationTypePieChart.tsx` + test | Replace pie with horizontal bar chart showing type name + count + %. | sonnet | ~80 |
| A3 | `components/dashboard/PortfolioBubbleChart.tsx` | Add color legend (flex row below chart) + quadrant labels via Recharts `<Customized>` SVG text. Labels: Pearls/Bread & Butter/Oysters/White Elephants. | sonnet | ~40 |
| A4 | `components/pipeline/ProjectGridView.tsx` | Add shadcn Tooltip to PI, Ps, ECV column headers with plain-English definitions. | haiku | ~20 |
| A5 | Stage funnel chart component | Add `minPointSize={3}` for zero bars + `<LabelList>` showing "0" on empty stages. | haiku | ~10 |

**Gate: `npm run test && npm run build`**

---

### Phase 2: Visual Density & Polish

**Group 2A (parallel — haiku agents, no file conflicts):**

| Task | File(s) | Change | Model | Lines |
|-|-|-|-|-|
| B4 | `app/globals.css` + `components/shared/Sidebar.tsx` | Override `--sidebar-background: #1e3a5f`, `--sidebar-foreground: #ffffff`, `--sidebar-accent: rgba(255,255,255,0.12)` in `:root` and `.dark` blocks. Update sidebar footer text to `text-white/50`. | haiku | ~15 |
| B6 | `components/tour/EmptyStateActions.tsx` | Add localStorage `prismos-welcome-dismissed` flag. Dismiss on "Explore Demo Data" click, X button, or route change. Sync with existing `tourCompleted` Zustand flag. | haiku | ~20 |
| B9a | `components/shared/KpiCard.tsx` | Value text: `text-2xl font-bold` → `text-4xl font-black tabular-nums`. Title: add `text-[#1e3a5f] dark:text-slate-300`. | haiku | ~10 |

**Group 2B (parallel — sonnet agents, no file conflicts):**

| Task | File(s) | Change | Model | Lines |
|-|-|-|-|-|
| B5+B9b | `components/pipeline/ProjectDetailView.tsx` | (a) PRISM score → `text-5xl font-black text-[#1e3a5f]`. (b) ECV → `text-4xl font-black`. (c) Add inline mini top-3 criteria from latest evaluation. (d) Replace bottom buttons with full-width Card links. **Single agent owns all edits to this file.** | sonnet | ~60 |
| B9c | `components/prism/PrismScoringView.tsx` | Total score display → `text-5xl font-black text-[#1e3a5f]`. | haiku | ~5 |
| B10 | NEW `components/portfolio/StrategicBucketsChart.tsx` + `app/portfolio/portfolio-page-content.tsx` | Grouped horizontal BarChart: target % (amber) vs actual % (navy) per innovation type. Read from `portfolioSettings.strategicBuckets` + compute actuals from `prismProjects`. | sonnet | ~80 |

**Gate: `npm run test && npm run build`**

---

### Phase 3: Whitespace Residuals (parallel haiku)

| Task | File | Change | Model |
|-|-|-|-|
| C1 | Data-dense page components | Add `className="p-4"` overrides on CardContent/CardHeader in dashboard charts and project detail. Only if `cn()` confirmed to use tailwind-merge (Phase 0). | haiku |
| C2 | `components/shared/AppShell.tsx` line 32 | Add `max-w-screen-xl mx-auto w-full` to `<main>` inside SidebarInset. | haiku |

**Gate: `npm run build` + visual verification via Playwright screenshots**

---

## Parallel Execution Map

```
Phase 0:  [verify cn()] [baseline tests]
             |
Phase 1:  [1.1 financial scaling — SERIAL]
             |
          [A2 pie→bar] [A3 bubble legend] [A4 tooltips] [A5 funnel zeros]  ← parallel
             |
          === BUILD GATE ===
             |
Phase 2:  [B4 navy] [B6 welcome] [B9a KPI type]  ← parallel haiku
          [B5+9b detail] [B9c PRISM score] [B10 buckets]  ← parallel sonnet
             |
          === BUILD GATE ===
             |
Phase 3:  [C1 card padding] [C2 max-width]  ← parallel haiku
             |
          === FINAL BUILD + PLAYWRIGHT SCREENSHOTS ===
```

---

## Agent Budget Summary

| Model | Tasks | Est. Total Lines |
|-|-|-|
| haiku | 8 tasks (A4, A5, B4, B6, B9a, B9c, C1, C2) | ~100 |
| sonnet | 6 tasks (1.1a, 1.1b, A2, A3, B5+9b, B10) | ~340 |
| opus | 0 (orchestration only) | — |

**Total estimated: ~440 lines changed across ~15 files, 1 new file.**

---

## Risk Register

| Risk | Mitigation |
|-|-|
| KPI `text-4xl font-black` overflows 5-col grid at 1280px | Test at 1280px; fallback to `text-3xl` if needed |
| Recharts `<Customized>` quadrant text positioning | Agent must test SVG coordinates empirically; provide fallback of HTML overlay |
| EmptyStateActions dismiss conflicts with `tourCompleted` Zustand flag | Agent must read both systems and keep in sync |
| InnovationTypePieChart test file breaks on rewrite | Include test rewrite in A2 scope |
| Robo-Picker fixture test fails after ×1000 | Explicitly included in 1.1b |
