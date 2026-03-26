# Interactive Calculators Plan v1.0

> Inline calculators on methodology pages + /tools index. Revised after PM + tech critique.

## Key Revisions from Critique

1. **Add PRISM scorer** — flagship framework, highest demo impact, was omitted
2. **Drop "Load into new project" CTA** — no route exists, clipboard-copy values instead
3. **Drop separate /tools route** — merge into existing /methodology hub with "Calculators" filter
4. **Use `framework.id` directly** — no new `calculator` field needed, just a `CALCULATOR_IDS` set
5. **Gate-specific ECV estimate raised** to 200+ lines (conditional inputs per gate)
6. **Enforce shared `lib/format-utils.ts`** — no local formatters in widget files

---

## Architecture

```
/methodology                    ← existing hub, add "Has calculator" badges
/methodology/prism#calculator   ← PRISM scorer widget
/methodology/ecv-standard#calculator
/methodology/ecv-gate-specific#calculator
/methodology/productivity-index#calculator
/methodology/npvi#calculator
```

No new top-level routes. Calculators render inline on methodology pages between formula card and citation card (confirmed insertion point: FrameworkDetail.tsx line 131-134).

---

## Implementation Steps

### Step 1: Calculator dispatcher + data model (serial, blocks others)

| Task | File | Change | Model | Lines |
|-|-|-|-|-|
| 1a | `components/methodology/calculators/CalculatorSection.tsx` | New dispatcher: checks `CALCULATOR_IDS.has(framework.id)`, renders correct calculator. Wraps in a Card with id="calculator" anchor, "Interactive Calculator" header with SectionHeader pattern. | haiku | ~40 |
| 1b | `components/methodology/FrameworkDetail.tsx` | Import CalculatorSection, render between formula card and citation card: `<CalculatorSection frameworkId={framework.id} />` | haiku | ~5 |
| 1c | `components/methodology/MethodologyHub.tsx` | Add small "Calculator" badge on hub cards for frameworks that have calculators | haiku | ~10 |

### Step 2: Calculator widgets (5 tasks, ALL PARALLEL)

All widgets:
- Are `'use client'` components
- Use `useState` for inputs, `useMemo` for live result
- Import from `lib/financial-calculator.ts` or `lib/prism-calculator.ts`
- Use `formatCurrencyShort`, `formatPercent` from `lib/format-utils.ts` (NO local formatters)
- Have a "Copy values" button (clipboard) instead of "Load into project"
- Use shadcn Input, Button, Card components
- Number inputs use `type="number"` with step/min/max attributes

| Task | File | Calls | Inputs | Output | Model | Lines |
|-|-|-|-|-|-|-|
| 2a | `calculators/PrismCalculator.tsx` | `calculateAllPrism()` | 7 criteria scores (number inputs 0-10 each, grouped by criterion name + weight) | Total PRISM Score (0-100) + Ps% with disclaimer + strength/weakness bar | **sonnet** | ~150 |
| 2b | `calculators/EcvStandardCalculator.tsx` | `calculateEcvStandard()` | Pts (0-1), PV ($), D ($), C ($) | ECV ($), color-coded | **sonnet** | ~80 |
| 2c | `calculators/EcvGateCalculator.tsx` | `calculateEcvForGate()` | Gate selector (2-5 buttons), conditional inputs per gate. Gate 5: S, Pc, C. Gate 4: +Pv, V. Gate 3: +Pd, D. Gate 2: +Pf, F. Show/hide with animation. | ECV ($) + active formula string + derived Pt, Ps | **sonnet** | ~200 |
| 2d | `calculators/ProductivityIndexCalculator.tsx` | `calculateProductivityIndex()` | ECV ($), Resources Remaining ($) | PI ratio + qualitative label (Poor <0.5, Fair 0.5-1, Good 1-3, Best-in-class >3) | **haiku** | ~70 |
| 2e | `calculators/NpviCalculator.tsx` | `calculateNpvi()` | Total annual sales ($), launched revenue from new products ($), lookback years (3/5/10 toggle) | NPVI % + benchmark band | **haiku** | ~80 |

### Step 3: Build gate

```bash
npm run build && npm run test
```

---

## Parallel Execution Map

```
Step 1: [1a dispatcher] → [1b FrameworkDetail] → [1c Hub badges]  (serial, haiku, ~5 min)
           |
Step 2: [2a PRISM] [2b ECV-Std] [2c ECV-Gate] [2d PI] [2e NPVI]  (parallel, mixed)
           |
Step 3: === BUILD + TEST GATE ===
```

## Agent Budget

| Model | Tasks | Est. Lines |
|-|-|-|
| haiku | 1a, 1b, 1c, 2d, 2e | ~200 |
| sonnet | 2a, 2b, 2c | ~430 |
| **Total** | 8 tasks | **~630 lines** |

## Risk Register

| Risk | Mitigation |
|-|-|
| PRISM calculator needs all 20 sub-factor inputs — too many for inline widget | Simplify: 7 criterion-level scores (0-10) only, not sub-factors. Show "For full 20-sub-factor scoring, use the Pipeline → PRISM Scoring page" link |
| Gate-specific conditional inputs are complex | Give this the most experienced agent (sonnet), highest line estimate |
| Parallel agents might define local format helpers | Explicit instruction in every prompt: "Use formatCurrencyShort and formatPercent from @/lib/format-utils — do NOT define local formatters" |
| #calculator anchor scroll may not work on static pages | Use `useEffect` + `scrollIntoView` in CalculatorSection if hash matches |
