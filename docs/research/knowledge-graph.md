# PrismOS Research Knowledge Graph

> **Generated 2026-04-25** by the buckwild-session knowledge-graph audit
> (see `docs/plans/2026-04-25-buckwild-session-design.md`).
> A node/edge view of the report ↔ wiki ↔ source ↔ code citation network.
> Refresh after every research report or wiki page update.

## Graph (Mermaid)

```mermaid
graph LR
  subgraph CODE["Code Layer (lib/ + data/constants.ts)"]
    PC[prism-calculator.ts]
    FC[financial-calculator.ts]
    PA[portfolio-analytics.ts]
    RD[rd-metrics.ts]
    MC[monte-carlo.ts]
    PG[prompt-generator.ts]
    FZ[fuzzy-payoff.ts]
    SC[scenario-engine.ts]
    GL[gridlock.ts]
    VR[value-realization.ts]
    PB[portfolio-balance.ts]
    CON[data/constants.ts]
  end
  subgraph CITES["Citation Targets (Cooper papers)"]
    CR23[Cooper-2023-MaxProd]
    CR24[Cooper-2024-AI-PRISM]
    CR25[Cooper-2025-Pred-NP-Success]
    CR19[Cooper-2019-ECV]
    CR21[Cooper-2021-Gridlock]
    OTH[Collan-2009 / Law-2015 / Hyndman-1996 / ISO-16290]
  end
  subgraph WIKI["Wiki (11)"]
    W_PR[prism-scoring]
    W_EC[ecv-formulas]
    W_SG[stage-gate-process]
    W_PO[portfolio-optimization]
    W_CL[competitive-landscape]
    W_IS[iso56000-compliance]
    W_AS[auth-security]
    W_TR[technology-readiness-levels]
    W_DF[data-flywheel]
    W_VBS[vbs-scorecard]
    W_RA[resource-allocation]
  end
  subgraph REPORTS["Reports 01-29 (29)"]
    R01[01-prism]
    R02[02-ecv]
    R03[03-sg]
    R04[04-port]
    R14[14-ps-recon]
    R19[19-cooper-pubs]
    R24[24-esg]
    R25[25-resource]
    R27[27-oss]
    R28[28-trl]
    OTHR[Reports 05-13,15-18,20-23,26,29]
  end
  PC -->|@see| CR25
  PC -->|@see| CR24
  FC -->|@see| CR19
  FC -->|@see| CR23
  PA -->|@see| CR23
  PA -->|@see| CR24
  RD -->|@see| CR23
  MC -->|@see| OTH
  FZ -->|@see| OTH
  PG --> W_PR
  PC -->|@see md| R14
  CON -->|@see md| R14
  FC --> R02
  PG --> R05
  W_PR --> R01
  W_PR --> R14
  W_PR --> R19
  W_EC --> R02
  W_EC --> R16
  W_SG --> R03
  W_SG --> R15
  W_SG --> R19
  W_PO --> R02
  W_PO --> R04
  W_PO --> R21
  W_CL --> R12
  W_CL --> R23
  W_IS --> R17
  W_IS --> R22
  W_AS --> R20
  W_TR --> R28
  W_DF --> R26
  W_VBS --> R19
  W_VBS --> R24
  W_RA --> R25
  R05 --> W_PR
```

## Adjacency (JSON)

```json
{
  "code_to_citation": {
    "prism-calculator.ts": ["Cooper-2025-PNPS", "Cooper-2024-AI-PRISM", "R14"],
    "financial-calculator.ts": ["Cooper-2019-ECV", "Cooper-2023-MaxProd", "Cooper-2024-AI-PRISM", "Cooper-2021-Gridlock", "R02"],
    "portfolio-analytics.ts": ["Cooper-2023-MaxProd", "Cooper-2001-PortMgmt", "Cooper-Edgett-2012-BestPractices", "R04"],
    "rd-metrics.ts": ["Cooper-2023-MaxProd", "Cooper-2024-WAN"],
    "monte-carlo.ts": ["Law-2015", "Hyndman-1996", "Cooper-2023-MaxProd"],
    "fuzzy-payoff.ts": ["Collan-2009"],
    "scenario-engine.ts": ["Cooper-2023-MaxProd", "Cooper-2025-PNPS"],
    "gridlock.ts": ["Cooper-2023-MaxProd"],
    "value-realization.ts": ["Cooper-2023-WAN5"],
    "portfolio-balance.ts": ["Cooper-2024-StratBuckets"],
    "prompt-generator.ts": ["Cooper-2025-AI-PRISM", "R05", "R03", "R04"],
    "data/constants.ts": ["Cooper-2025-PNPS", "Cooper-2024-AI-PRISM", "Cooper-2023", "R14", "ISO-16290"]
  },
  "wiki_to_reports": {
    "prism-scoring": ["R01", "R14", "R19"],
    "ecv-formulas": ["R02", "R16"],
    "stage-gate-process": ["R03", "R15", "R19"],
    "portfolio-optimization": ["R02", "R04", "R16", "R21"],
    "competitive-landscape": ["R12", "R23"],
    "iso56000-compliance": ["R17", "R22"],
    "auth-security": ["R20"],
    "technology-readiness-levels": ["R12", "R28"],
    "data-flywheel": ["R26"],
    "vbs-scorecard": ["R19", "R24"],
    "resource-allocation": ["R25", "R04", "R17", "R21", "R15"]
  },
  "report_to_sources_explicit": {
    "R24": 8, "R25": 6, "R27": 13, "R28": 4,
    "R19": "narrative-only", "R20": "narrative-only", "R23": "narrative-only", "R26": "narrative-only", "R29": "narrative-only"
  }
}
```

## Top hub nodes (by in-degree)

1. **`Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.`** — 22 code citations + R15/R17/R19/R21 + basis of `wiki/prism-scoring` + `wiki/stage-gate-process`. Hub of in-degree ~25.
   - 2026-12-15: the equation registry (`sources/cooper-equation-registry/`) finds no gate formula, Ps chain or PI in this paper, only the firm-level productivity ratio. Those credits now name the papers that print them: the 2023 ECV paper (IEEE EMR 51(2), Appendix B), the 2019 ECV article (PI = ECV / investment yet to be made) and Cooper & Sommer (2023, RTM 66(3), ranking by PI). The 22 code citations left back claims the registry cannot check (kill rate, schedule discipline, gridlock, R&D intensity).
2. **`wiki/prism-scoring.md`** — referenced by R01/R05/R14/R19 + index + `prism-calculator.ts`. In-deg ~6.
3. **`Cooper, R.G. (2025). "Predicting New-Product Success." RTM 68(4).`** — 19 code citations across `prism-calculator.ts`, `data/constants.ts`, `scenario-engine.ts`, `demo-portfolio.ts`. In-deg ~21.
4. **`Cooper, R.G. (2024). "AI-PRISM." PDMA kHUB.`** — 17 code citations + R05 + R19. In-deg ~19.
5. **`docs/research/14-ps-reconstruction.md`** — cited by `prism-calculator.ts`, `data/constants.ts`, `demo-portfolio.ts`, `wiki/prism-scoring.md`. In-deg ~6.

## Singletons (fragile knowledge — only 1 inbound reference)

1. `Hyndman & Fan (1996)` — only `monte-carlo.ts` (no source file, no report)
2. `Law (2015)` — only `monte-carlo.ts`
3. `ISO 16290:2013` — only `data/constants.ts` (TRL definitions)
4. `Collan, Fullér, Mezei (2009)` — `fuzzy-payoff.ts` cites it; the matching source file `portfolio-opt-2009-collan-fuller-mezei-fuzzy-payoff.md` exists but the code doesn't link to it
5. `wiki/data-flywheel.md` — only Report 26 inbound

## Structural findings

| Finding | Count | Examples |
|---|---:|---|
| Orphan sources (in `sources/` but cited 0 times by any report) | ~22 | `portfolio-opt-1999-archer-ghasemzadeh-integrated-framework.md`, `portfolio-opt-2025-mdpi-rl-deep-uncertainty.md`, `cookie-session-security-2025.md` |
| Sources cited only narratively by stem name | ~32 | `cooper-2025-rtm-prism-validation`, `agents-2025-*` (5), `competitor-itonics-2025-features` |
| Wiki pages with no code/lib link | 6 of 11 | `data-flywheel.md`, `ecv-formulas.md`, `stage-gate-process.md`, `resource-allocation.md`, `technology-readiness-levels.md`, `iso56000-compliance.md` |
| Reports with no wiki cross-link | 28 of 29 | only `05-ai-in-npd.md` links out to a wiki page |

## Key structural observations

- **Severe report→wiki disconnect:** 28/29 reports never link to `wiki/`. Wiki pages back-link reports (good), but the inverse edge is missing — reports are silos.
- **Source-citation discipline collapsed mid-corpus:** only R24/R25/R27/R28 use file-path links. R19/R20/R23/R26/R29 use narrative "see sources/ folder" without explicit links → 32 sources are cited by name only and easily go stale.
- **Code↔source layer is broken:** `lib/*.ts` JSDoc cites Cooper papers in prose but never references the matching `sources/cooper-*.md` summary file. The 50+ Cooper-paper sources exist but are invisible from code. Quick win: add `@see docs/research/sources/cooper-2025-rtm-prism-validation.md` lines to the highest-traffic citations.
- **Agent corpus is fully orphaned:** all 8 `agents-2025/2026-*.md` sources exist but no report file-links them — only R26 mentions them narratively.

## How to use this graph

- When citing a Cooper paper in `lib/` JSDoc, also add `@see docs/research/sources/<file>.md` so the code → source link is recorded.
- When writing a new report, link out to relevant wiki pages (closes the report→wiki silo).
- Before merging a research report, verify all sources cited by name actually have file-link references.
- Treat singletons (above) as fragile — adding a 2nd inbound citation per Cooper paper hardens the moat.
