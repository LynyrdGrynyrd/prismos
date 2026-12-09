# PrismOS performance: the 5 slowest spots (report only)

> Dated audit (history, not instructions). Run on 2026-12-09 against the production build of `claude/phase7-showcase`; report only, nothing was fixed in the run. Evidence files (`<audit-evidence>/...`) stayed in the audit session and are not in the repo. Commit hashes are remapped to the rewritten history.

This review follows the copybook prompt "Profile the 5 slowest spots instead of adding a cache". It is a report only:
- No file in /home/user/prismos was changed.
- Nothing was built or installed.
- No fix was applied.

Scripts, traces and outputs are all in <audit-evidence>/, written `perf/` below.

## Scope

**What was measured**
- The production build already running at http://localhost:3100: BUILD_ID -FpbHYKsQBAtB6MbSFgN1, built at 15:00.
- Branch claude/phase7-showcase at 69250a1. PLAN.md describes this as 69250a1 after the history rewrite, with an identical file tree.
- localStorage mode, with NEXT_PUBLIC_AUTH_ENABLED unset.

**Machine**
- A cloud container: 4 vCPU Intel Xeon @ 2.30 GHz, 15 GB RAM, no GPU.
- Node 22.23.5 and Playwright 1.58.2 driving headless Chromium, viewport 1440x900.

**Throttling**
- CPU throttled 4x via CDP Emulation.setCPUThrottlingRate on every run.
- Network unthrottled on localhost, except M4 (10 Mbit/s, 40 ms RTT).

**Runs**
- Every load is cold: a fresh browser context with empty localStorage, so the demo data is seeded. A first-time visitor always arrives on a first visit.
- Loads, interactions and ablations: N=5. Network, chart-reveal and Suspense checks: N=3.
- Only unprofiled runs give the reported times.
- Profiled runs only find causes:
  - 3 per route, with the CPU profiler at 200 µs plus a Chrome trace.
  - 1 per interaction step.
  - Profiling makes a load 1.3–1.5x slower.

**Noise**
- Numbers are medians, with min–max in brackets.
- The server is shared with other agents. Load average was about 1–2 during the runs (15:10–15:37) and 0.01 afterwards.
- The spread between runs is typically ±5–10%.

**Definitions**
- **ready**: the first moment `<main>` has an h1, no `.animate-pulse` skeleton, and the route's expected number of `.recharts-surface` charts.
- **done**: from the click's pointerdown timestamp until a DOM condition proves the result is on screen.
- **INP**: the largest Event Timing duration among the click's events (input to next paint).
- **TBT**: the sum of (long task − 50) between FCP and ready.
- **Long tasks**: taken from PerformanceObserver.
- **script, style, layout**: deltas of CDP Performance.getMetrics.

## Measurements (all times in ms)

### M1. First load, cold (N=5)

Script: perf/firstload.cjs. Output: firstload.json and firstload.log.

| Route | FCP | LCP | ready | TBT | longest task | long tasks total | script | style+layout | LCP element |
|-|-|-|-|-|-|-|-|-|-|
| /dashboard | 144 (144–180) | 780 (724–832) | 1473 (1411–1612) | 632 (588–679) | 421 (230–463) | 921 | 784 | 99+71 | H1 "Portfolio Dashboard" |
| /pipeline | 152 (128–160) | 848 (792–872) | 782 (729–817) | 268 | 166 | 455 | 439 | 47+38 | TD (first row) |
| /portfolio | 136 (132–176) | 804 (728–844) | 1427 (1359–1491) | 581 | 371 (349–395) | 871 | 812 | 54+75 | H3 insight card |
| /pipeline/proj-hffr-pa6 | 148 (120–184) | 872 (772–888) | 785 (694–803) | 249 | 222 | 515 | 489 | 36+54 | H1 project name |
| …/prism | 152 (120–196) | 756 (652–780) | 1194 (1085–1227) | 422 | 197 | 692 | 588 | 54+79 | P (Ps disclaimer) |
| …/financials | 156 (116–180) | 904 (800–936) | 855 (744–872) | 312 | 254 | 510 | 521 | 48+43 | P (form help) |
| /scenarios | 132 (124–140) | 1192 (1132–1304) | 1170 (1111–1275) | 445 | 203 | 695 | 601 | 47+53 | P in dynamic OptimizerCompareCard |

CLS median is 0 everywhere. The worst single run was 0.023, on a /dashboard cold load.

### M2. Warm reload (N=5)

| Route | LCP | ready | TBT | longest task | script |
|-|-|-|-|-|-|
| /dashboard | 680 | 1236 | 325 | 281 | 468 |
| /pipeline | 696 | 649 | 54 | 101 | 225 |
| /portfolio | 620 | 1138 | 237 | 242 | 449 |
| /pipeline/proj-hffr-pa6 | 712 | 637 | 71 | 121 | 234 |
| …/prism | 672 | 1013 | 128 | 114 | 321 |
| …/financials | 716 | 663 | 105 | 145 | 243 |
| /scenarios | 1004 | 982 | 127 | 126 | 330 |

### M3. JS sent per route

Sums of the `.js` entries in Resource Timing. Scripts: firstload.cjs and jsbytes.cjs.

| Route or step | Files | Compressed | Decoded |
|-|-|-|-|
| /dashboard | 30 | 452 KiB | 1469 KiB |
| /pipeline | 24 | 331 KiB | 1080 KiB |
| /portfolio | 32 | 449 KiB | 1455 KiB |
| /pipeline/proj-hffr-pa6 | 25 | 352 KiB | 1164 KiB |
| …/prism | 30 | 437 KiB | 1434 KiB |
| …/financials | 25 | 333 KiB | 1088 KiB |
| /scenarios | 29 | 437 KiB | 1430 KiB |
| + Monte Carlo tab click | 1 | 4.0 KiB | 12.6 KiB |
| + first Run click | 5 | 113.6 KiB | 372.3 KiB |

Notable chunks:
- Recharts (3hht_-jqrre6k.js and 3zurcaw4eakt_.js, bundling Redux Toolkit, Immer and reselect): 90 KiB compressed, 298 KiB raw. Loaded on every chart route.
- better-auth (3erqeztejj4t3.js): 16.7 KiB, on every route.
- Zod: 32 KiB, on every route.
- Store plus demo data (0-o_20euxj0p4.js): 21.6 KiB, on every route.

### M4. Emulated network, 10 Mbit/s and 40 ms RTT (N=3)

Script: netload.cjs.

| Route | FCP | LCP | ready | initial JS end | late chart JS |
|-|-|-|-|-|-|
| /dashboard | 304 | 956 | 1601 | 486 | 883→1044, 133 KiB |
| /pipeline | 304 | 1016 | 965 | 494 | none |
| /portfolio | 304 | 1008 | 1643 | 485 | 882→1048, 135 KiB |
| /scenarios | 300 | 1420 | 1397 | 490 | 885→1035, 120 KiB |

The chart chunks are a second network wave. It starts about 400 ms after the initial JS has arrived, once hydration and the store load finish.

### M5. Ablation on /dashboard: chart chunks blocked with page.route (N=5)

Script: ablation.cjs.

| Variant | ready | longest task | long tasks total | script |
|-|-|-|-|-|
| baseline | 1360 (1306–1454) | 376 | 830 | 732 |
| without bubble chart | 1285 | 245 | 732 | 680 |
| without innovation-type chart | 1338 | 326 | 824 | 754 |
| without funnel (unreliable) | 1484 | 169 | 806 | 746 |
| without all 3 charts | 681 (659–721) | 130 | 353 | 546 |

### M6. Ablation on /scenarios: Recharts blocked (N=5)

Script: ablation2.cjs.

| Variant | ready | LCP | longest task | long tasks total | script |
|-|-|-|-|-|-|
| baseline | 1174 (1154–1205) | 1196 | 208 | 708 | 606 |
| without Recharts | 679 (642–685) | 1024 | 143 | 369 | 507 |

### M7. When charts appear on first load (N=3)

Script: suspense-load.cjs.

| Route | h1 commit | chart chunks loaded | first chart | chart task start − h1 | idle gap before | chart task |
|-|-|-|-|-|-|-|
| /dashboard | 703 | 695 | 1374 | 315 (303–335) | 119 | 388 |
| /scenarios | 696 | 674 | 1197 | 280 (276–282) | 99 | 219 |
| …/prism | 731 | 709 | 1236 | 299 (298–310) | 120 | 207 |
| /portfolio | 747 | 737 | 1481 | 328 (327–332) | 178 | 407 |

- The chart chunks finish loading before the page content commits.
- Yet on all 12 runs the chart task starts 276–335 ms after that commit, following an idle gap of 94–193 ms.
- This matches React's 300 ms Suspense reveal delay. It is in the shipped react-dom at 0rv3z29efv-iz.js:146172: `(0x3c00000&b)===b&&10<(e=i$+300-at())`. That bundle is 19.3.0-canary; package.json says 19.2.4.

### M8. Interactions (N=5)

Script: interactions.cjs.

| Step | done | INP | long tasks total | script | style |
|-|-|-|-|-|-|
| Monte Carlo: open tab | 338 (328–351) | 64 | 0 | 60 | 16 |
| Monte Carlo: first run | 580 (558–604) | 24 | 265 | 262 | 19 |
| Monte Carlo: second run | 172 (168–188) | 120 | 198 | 236 | 7 |
| Edit: open | 152 (148–182) | 200 (200–248) | 179 | 150 | 21 |
| Edit: save | 99 | 144 | 116 | 123 | 21 |
| PRISM score, click 1 | 102 | 112 | 178 | 169 | 11 |
| PRISM score, clicks 2–5 | 63–83 | 72–96 | 63–88 | 107–123 | 8–10 |
| Optimizer: greedy / MILP / scenario mean | 27 / 59 / 41 | 48 / 40 / 32 | 0 | 20–27 | 5–10 |
| Dark mode toggle, /dashboard | 7–20 | 64–88 | 0–56 | 12–25 | 59–64 |
| Dark mode toggle, /portfolio | 9–20 | 56–88 | 0 | 12–22 | 44–52 |
| Export CSV (two clicks) | 20 / 11 | 24 / 0 | 0 | 14 / 5 | 11 / 1 |

### M9. Monte Carlo Suspense timing (N=3)

Script: suspense-throttle.cjs.
- **Tab:** fallback shown at 43, chunk loaded at 30, content at 339.
- **First run:** fallback at 82, chunks at 88, chart at 595.

### M10. Profile attribution

Helpers: analyze.cjs, callers.cjs, modeval.cjs, chunkincl.cjs, phases.cjs, tracetask.cjs. Profiles are in profiles/ and traces in traces/.

**/dashboard load** (3 profiles, 1524 ms busy)
- Recharts: 345 ms self, 425 ms inclusive.
- getStringSize `k@3hht_-jqrre6k.js:213513`: 77 ms self.
  - 60.5 ms of it comes from axis ticks, `w@3zurcaw4eakt_.js:8067`.
  - 14.4 ms comes from Text word-wrap.
- reselect `g@3hht_-jqrre6k.js:10932`: 25.5 ms self.
- Trace load_dashboard_2: EvaluateScript 3hht_-jqrre6k.js takes 177 ms at 973, then a 604 ms React FunctionCall at 1298.

**/scenarios trace**
- EvaluateScript Recharts: 159 ms at 1163.
- React task: 348 ms at 1478.

**/portfolio load**
- Recharts: 447 ms inclusive.
- The hand-drawn SVG NewnessRiskMatrix (33pfry1li0bj3.js) on the same page: 4.6 ms inclusive.

**/pipeline load** (833 ms busy)
- Module init totals 336 ms per run:
  - 17bhoben9w2rq.js: 58
  - react-dom: 57
  - Next runtime: 37
  - Radix plus schemas: 36
  - sidebar plus DAL: 32
  - store plus demo data: 31
  - better-auth: 8.6
- Zod: 69 ms self, about 55 of it building schemas.

**Monte Carlo, first run** (478 ms busy)
- Turbopack J: 77 ms self, which is lazy compile.
- Recharts: 153 ms self.
- Long animation frames (LoAF): 82 ms of evaluation at +109, then idle, then a 172 ms React task at +377.

**Monte Carlo, second run**
- Click handler: 114 ms.
- Timer task: simulation 27 ms (0t48azce3lpov.js:4966), React 27 ms, Recharts rAF 70 ms.

**PRISM click**
- Render: about 88 ms.
- A setTimeout at 1h2tv_3qmh6_9.js:11915 (the 250 ms batch) then runs at +285–320 for 48–85 ms. It shows as a long task in 14 of 25 clicks.
- Recharts: 64 ms self per click.

**Edit open**
- The click handler runs 141 ms in a 187 ms animation frame.
- About 6 more passes follow.

**Debounced save**
- About 17–20 ms, roughly 70% of it Zod re-parsing all projects.

## Top 5

Ranking is by the median wait the user sees in the action where the spot shows. Each entry states the share that the spot itself causes.

### PERF-1: Recharts on every chart route's first load

- **Severity:** high.
- **Status:** new. AGENTS.md "Charts" chooses Recharts 3, but does not list this cost.
- **Copybook case:** no listed case matches, so a data-oriented rewrite. It also flags caches that hide a slow design (below).

**Measurement**
- /dashboard ready 1473 (1411–1612); longest task 421.
- Blocking only its 3 chart chunks gives ready 681: a saving of 679 ms (−50%). The longest task drops 376→130 and long tasks 830→353 (M5).
- /scenarios loses 495 ms (1174→679, −42%) to one chart of 4 bars or fewer (M6).
- /portfolio (1427) and …/prism (1194) show the same pattern (M7, M10).

**Cause**

Three costs run one after another:
1. **Library evaluation on first use.** EvaluateScript takes 159–177 ms. It is a fixed cost: removing one of the three dashboard charts saves only 6–98 ms of long tasks.
2. **React's 300 ms Suspense reveal delay.** Each chart is `next/dynamic` with `ssr:false`, which leaves a 99–178 ms idle gap (M7).
3. **The mount** takes 219–407 ms:
   - Every axis label is measured through a DOM span: getStringSize, 60.5 ms from tick code.
   - Redux and reselect bookkeeping adds more.

Where the charts come from:
- components/dashboard/PrismDashboard.tsx:19-41: three dynamic() charts.
- components/scenarios/ScenarioPageContent.tsx:23 → ScenarioMetrics.tsx:227-254: the only chart on /scenarios.
- app/(app)/portfolio/portfolio-page-content.tsx:19-58.
- components/prism/PrismScoringView.tsx:38-62.

Category axes with no `interval`, so every label is measured:
- PrismStageFunnelChart.tsx:116-122
- InnovationTypePieChart.tsx:85-88
- ScenarioMetrics.tsx:230-237

**Evidence**
```
traces/load_scenarios_2.json  TASK at 1163ms dur 159ms EvaluateScript 3hht_-jqrre6k.js
                              TASK at 1478ms dur 348ms FunctionCall 0rv3z29efv-iz.js (React)
callers.cjs 3hht_-jqrre6k.js:213513 (/dashboard): 60.5 <- w@3zurcaw4eakt_.js:8067 (getTicks preserveEnd); 14.4 <- Text word-wrap
chunkincl.cjs /portfolio: Recharts 446.7 ms inclusive vs NewnessRiskMatrix (SVG) 4.6 ms
```

**Caches that hide a slow design**
- Recharts' LRU cache in front of getStringSize cannot help a first draw.
- reselect weakMapMemoize (`g@3hht_-jqrre6k.js:10932`) costs 25.5 ms on dashboard load and 13–20 ms per later click. That is more than it saves on charts of 4–30 marks.

**Reproduce**
1. Use an incognito window with 4x CPU slowdown.
2. Load /scenarios, then /dashboard.
3. Watch skeleton → content → (about 0.3–0.5 s) → chart.
4. Or run: `cd perf && N=5 node ablation2.cjs; N=5 node ablation.cjs; N=3 node suspense-load.cjs`.

**Fix (not applied)**
- Draw these small charts as plain SVG/HTML from the arrays the components already compute, in the same component and without dynamic(). This follows components/portfolio/OkrCoverage.tsx and NewnessRiskMatrix.tsx.
- Start with ScenarioMetrics.tsx:227-254: at most 4 bars, and the only Recharts on its route. Next, the dashboard funnel (PrismStageFunnelChart.tsx:109-142) and the innovation-type bars (InnovationTypePieChart.tsx:77-110).
- The library cost is fixed, so a route saves only when its last Recharts chart goes.
- This conflicts with AGENTS.md's "applied in Recharts 3", so it is the owner's decision.
- **Interim step:** `interval={0}` on those category axes. The shipped code returns ticks without measuring when `interval` is a number: `if((0,h.H)(q)||k.f.isSsr)return m(f,…)` in 3zurcaw4eakt_.js.

**Expected saving**
- Upper bound measured by ablation: /scenarios −495 (−42%) and /dashboard −679 (−50%). The longest task falls to about 130–143.
- An SVG replacement costs a few ms (4.6 ms measured for NewnessRiskMatrix).
- The interim step saves about 60 ms profiled (about 4%).

### PERF-2: Only a skeleton until all startup work ends, on every route

- **Severity:** medium.
- **Status:** new to the known lists.
  - architecture-map.md:7,32 documents the StoreProvider wrapper as a design choice, but not its cost.
  - The dated audit docs/architecture/refactor-performance-audit-2026-04-11.md (history) flagged the same gate.
  - The sequential awaits at StoreProvider.tsx:64-65 are **known** (Decisions log 7C.4) and cost under 1 ms, so they are not counted here.
- **Copybook case:** partly "sequential to parallel", because static content waits for data it doesn't use. The rest is removable startup work.

**Measurement**
- First paint (FCP) is 132–156 on every route, but it is only the skeleton.
- /pipeline ready 782 (729–817); LCP 848.
- The H1 is the LCP on /dashboard (780) and /pipeline/[id] (872), against an FCP of 144 and 148.
- With the emulated network, /pipeline ready is 965.
- Profiled /pipeline: 833 ms busy, 336 ms of it module init.

**Cause**
- app/(app)/layout.tsx wraps every page in StoreProvider.
- StoreProvider.tsx:77-78 returns `<HydrationSkeleton />` until `isHydrated`.
- Checked with curl: the server HTML for /dashboard and /pipeline/proj-hffr-pa6 has no `<h1>`; `<main>` holds only animate-pulse blocks.
- Removable startup work:
  - Sidebar.tsx:5 imports UserMenu statically. That pulls in lib/auth-client.ts:7-8, which runs createAuthClient with the passkey and twoFactor plugins at import. It costs 16.7 KiB and 8.6 ms init on every route, yet renders only when NEXT_PUBLIC_AUTH_ENABLED is set (Sidebar.tsx:94-96), and it is unset here.
  - prism-project-slice.ts:21 imports DEMO_SETS statically, but only seeding uses it (:103-106). Its chunk costs 30.7 ms of module init. The demo data's own share was not isolated.
  - Building the Zod schemas takes about 55 ms. This is not proposed for removal, because AGENTS.md requires parsing at the DAL boundary.

**Evidence**
```
modeval.cjs load_pipeline_{1,2,3}: module init 336.1 ms/run: 17bhoben9w2rq 58.0, react-dom 56.7, next runtime 36.6,
  265lddavkl0lu 36.1, 0-3zhv-nv7y8l 32.1, 0-o_20euxj0p4 (store+demo) 30.7, 3erqeztejj4t3 (better-auth) 8.6
curl /dashboard: <main id="main-content" …><div class="space-y-6">…<div class="animate-pulse …"> (0 <h1>)
```

**Reproduce**
1. Use an incognito window with 4x CPU slowdown.
2. Trace a load of /pipeline. The skeleton stays until about 0.75 s.
3. Or run: `cd perf && N=5 ONLY=/pipeline node firstload.cjs; N=3 ONLY=/pipeline node profile-load.cjs; node modeval.cjs profiles/load_pipeline_{1,2,3}.cpuprofile`.

**Fix (not applied)**
1. Render each page's static header (h1 and subtitle) outside the isHydrated gate, so it paints at first paint.
2. In Sidebar.tsx, load UserMenu with next/dynamic inside the NEXT_PUBLIC_AUTH_ENABLED branch. The flag is inlined at build time, so localStorage builds never request the auth chunk.
3. Load DEMO_SETS with `await import('@/data/demo-sets')` inside the seeding branch.

**Expected saving**
- Fix 1 could bring the H1 LCP from 780–872 toward about 150. Not measured: LCP may move to a later, larger element that needs data.
- Fixes 2 and 3 save 16.7 KiB plus 8.6 ms, and up to about 30 ms, on every route (about 5%).
- The other ~700 ms is the cost of the React, Next and Radix frameworks themselves.

### PERF-3: The first Monte Carlo result waits twice for a 22 ms simulation

- **Severity:** medium.
- **Status:** new.
- **Copybook case:** "sequential awaits to parallel". The histogram import does not depend on the result, yet it waits behind it. Removing Recharts here is the data-oriented rewrite.

**Measurement**
- Tab done in 338 (328–351), with only 60 ms of script.
- First run done in 580 (558–604), loading 5 chunks (113.6 KiB). The second run takes 172, so the first-run extra is about 410.
- The simulation itself takes 22–27 ms (0t48azce3lpov.js:4966).
- Suspense timing (M9):
  - Tab: fallback 43, chunk 30, content 339.
  - Run: fallback 82, chunks 88, chart 595.

**Cause**
1. FinancialModelingView.tsx:48 makes MonteCarloTab a dynamic() import. The 4 KiB chunk is in at 30 ms, but React's 300 ms reveal delay keeps the skeleton up until about 339. That is about 300 ms of pure waiting with no long task.
2. MonteCarloTab.tsx:38-43 makes MonteCarloHistogram a second dynamic() import. It first renders after the run (:201), so the first click fetches Recharts:
   - 82 ms evaluation
   - about 180 ms idle (the 300 ms reveal delay)
   - a 172 ms render task
   - In the profile, Turbopack J (lazy compile) shows 77 ms self and Recharts 153 ms self.

**Evidence**
```
mc:run1 LoAF +109 91ms: 82ms script 3hht_-jqrre6k.js (evaluation) | +377 184ms: 172ms MessagePort.onmessage react-dom E (render)
mc:tab LoAF: only 30 ms script in 332 ms; no long task
```

**Reproduce**
1. Use 4x CPU slowdown.
2. Open /pipeline/proj-hffr-pa6/financials.
3. Click the Monte Carlo tab, then Run simulation twice.
4. Or run: `cd perf && N=5 ONLY=monteCarlo node interactions.cjs; N=3 node suspense-throttle.cjs`.

**Fix (not applied)**
- Draw the 30-bin histogram as SVG inside MonteCarloTab. The component already computes its bins, ticks and P10/P50/P90. Then delete the second dynamic() (MonteCarloTab.tsx:38-43).
- Import MonteCarloTab statically (4 KiB) at FinancialModelingView.tsx:48.
- Each change takes one Suspense boundary, and its 300 ms reveal delay, off the click path.

**Expected saving (estimates)**
- Tab: 338 → about 40.
- First run: 580 → the second-run level or below (under ~100), with no Recharts and no delay. It also saves 113.6 KiB.

### PERF-4: Every input renders the unchanged charts twice

- **Severity:** low.
- **Status:** new. The 750 ms DAL queue it duplicates is known design (architecture-map.md:34).
- **Copybook case:** it flags a cache that hides a slow design, here a write buffer. Removing the second pass removes the work.

**Measurement**
- Monte Carlo re-run: done 172 (168–188), INP 120, long tasks 198.
- PRISM score click: done 102 for the first click and 63–83 for later ones; INP 72–112.
- Each PRISM click is followed by a second 48–85 ms task at +285–320. It counts as a long task in 14 of 25 clicks; the first-click median is 78.

**Cause: Monte Carlo** (MonteCarloTab.tsx:95-112)
- `setRunning(true)` (:97) re-renders the unchanged histogram on click: a 114 ms handler.
- `setTimeout(…,0)` (:100) then runs the 22–27 ms simulation, `setResult` and `setRunning(false)`. That is a second render, plus a 70 ms Recharts rAF.

**Cause: PRISM** (use-prism-scoring-session.ts)
- `handleScoreChange` (:122-131) stores the score in `pendingScores` (:64).
- A memo (:98-106) runs `structuredClone(evaluation)` plus `calculateAllPrism` to show the result early.
- 250 ms later, an effect (:133-151) calls `updatePrismRaterScoresBatch` and clears the pending entries. This is a second full render that includes the Impact and Radar charts.
- The store write then waits another 750 ms (prism-project-write.ts:10,124). That makes it a buffer on top of a buffer.

**Evidence**
```
prism:score1 LT [[0,106],[320,74]]; late LoAF 75ms TimerHandler:setTimeout 1h2tv_3qmh6_9.js:11915
mc:run2 LoAF -3 125ms: 114ms #document.onclick | +123 133ms: 27ms setTimeout 0t48azce3lpov.js:4966, 27ms React, 70ms rAF 3hht_-jqrre6k.js
```

**Reproduce**
1. Use 4x CPU slowdown.
2. On …/prism, click a score button and watch for a second task about 300 ms later.
3. On …/financials, click Run simulation twice.
4. Or run: `cd perf && N=5 ONLY=prismScore,monteCarlo node interactions.cjs`.

**Fix (not applied)**
- **Monte Carlo:** drop `running` and the `setTimeout`. Compute in the click handler and call `setResult` once.
- **PRISM:** call `updatePrismRaterScoresBatch(projectId, activeEvalId, raterId, [update])` directly in `handleScoreChange`. Delete the pending-score code at :64-71, :86-106 and :133-161:
  - `pendingScores`
  - the `structuredClone` memo
  - the 250 ms effect
  - the unmount flush

  The 750 ms store queue already batches the localStorage write.

**Expected saving (estimate)**
- One render less per input:
  - Monte Carlo re-run: about 50–60 ms (172 → about 115).
  - PRISM: the 48–85 ms deferred task goes away on every click.
- More once PERF-1 lands.

### PERF-5: Opening the project edit form takes about 0.2 s

- **Severity:** low.
- **Status:** new.
- **Copybook case:** no listed case matches. The fix removes a render pass.

**Measurement**
- Edit on /pipeline/proj-hffr-pa6: done 152 (148–182), INP 200 (200–248), longest task 179.
- Save: done 99, INP 144.

**Cause**
- ProjectDetailView.tsx:269: `isEditing` switches the whole 1070-line view in one render (the click is at :495).
- The effect at :298-322 then calls `form.reset(...)` after the commit, which re-renders the form.
- Profile: a 141 ms click handler inside a 187 ms frame, then about 6 small passes. Time is spread across react-dom (104 ms self), Radix Select, react-hook-form and icons.

**Evidence**
```
edit:open LoAF -8 187ms (blocking 123): 141ms #document.onclick react-dom lV; phases.cjs: commit@355, render@360 21ms, @386, @397 12ms, @418 …
```

**Reproduce**
1. Use 4x CPU slowdown.
2. On /pipeline/proj-hffr-pa6, click Edit project.
3. Or run: `cd perf && N=5 ONLY=editSave node interactions.cjs`.

**Fix (not applied)**
- Call `form.reset({...})` in the Edit button's onClick (:495) before `setIsEditing(true)`.
- Delete the effect at :298-322.

**Expected saving (estimate, not measured)**
- One pass less: about 20–40 ms off the 152, with INP around 160–180.
- The rest is the size of the edit view itself.

## Other spots measured, not in the top 5

**Dark mode toggle**
- done 7–20, INP 56–88.
- Style recalc: 59–64 on /dashboard, 44–52 on /portfolio.
- Cause: next-themes uses `attribute="class"` on `<html>` (ThemeProvider.tsx:8). Acceptable.

**Fast enough**
- Optimizer: 27 / 59 / 41, no long tasks.
- CSV export: 20 / 11.

**Debounced save flush**
- About 17–20 profiled, about 70% of it Zod.
- dal-client.ts:123-129: `update` re-reads and re-parses all projects to change one. Not a long task.

**Minor**
- ProjectGridView.tsx:211: `localeCompare` with an options object in the sort comparator, about 22 profiled.
- Demo idea seeding is O(n²) re-read/re-parse (prism-project-slice.ts:106), about 12.5.
- Zod schema building at startup takes about 55 per route. It is required by the DAL-boundary rule, so no fix is proposed.

**Known**
- The sequential StoreProvider awaits cost under 1 ms (Decisions log 7C.4).

## Not checked

- **Real laptops, GPUs and power saving:** a 4x throttle on a cloud Xeon running headless approximates a laptop but does not reproduce one.
- **Firefox and Safari:** only Chromium is available, and installs are not allowed.
- **Other pages:** the landing page `/`, Settings, login, and soft navigation between routes. All loads here were hard and cold.
- **DB mode / auth on:** not built that way.
- **Per-component React render counts:** these need a dev or profiling build, which is not allowed. Pass counts here are approximate, from CPU profiles.
- **The fixes themselves:** report only. Every expected saving is an estimate, except PERF-1, which is an upper bound measured by blocking the chunks.
- **Lighthouse and bundle analyzers:** not allowed. Byte counts come from Resource Timing.
- **Recharts ablation on /portfolio and /prism:** blocking it removes the page h1, so the runs are not comparable. Those routes are covered by M7 and the profiles instead.
- **Funnel-only ablation:** unreliable. Ready went up while the longest task went down, probably because its chunk shares modules with the other charts.
- **The Suspense reveal delay:** inferred from the code location and consistent timing (about 300 ms across 12 loads and the M9 clicks). React was not patched to confirm it.
- **Memory over a long demo session, and data larger than the demo set.**
