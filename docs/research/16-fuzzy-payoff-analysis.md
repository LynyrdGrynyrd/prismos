# Fuzzy Pay-Off Method — Research & PrismOS Integration Analysis

**Date**: 2026-03-26
**Sources**:
- Collan, M., Fullér, R., Mezei, J. (2009). "A Fuzzy Pay-Off Method for Real Option Valuation." *Journal of Applied Mathematics and Decision Sciences*, Article 238196.
- Collan, M. (2014). "Pay-Off Method: Real option valuation, possibilistic mean, success ratio." Lappeenranta University of Technology lecture slides.
- Hassanzadeh, F., Collan, M., Modarres, M. (2012). "A Practical Approach to R&D Portfolio Selection Using the Fuzzy Pay-Off Method." *IEEE Transactions on Fuzzy Systems*, 20(4), 615–622.

---

## 1. What Is the Fuzzy Pay-Off Method?

The Fuzzy Pay-Off Method (FPOM, or Pay-Off Method / POM in Collan's later work) is a real option valuation technique that replaces single-point NPV estimates with **triangular or trapezoidal fuzzy numbers** derived from three cash-flow scenarios (pessimistic / most-likely / optimistic). The fuzzy number is treated as a possibility distribution of NPV outcomes. The Real Option Value (ROV) is then derived as:

```
ROV = [positive area / total area] × E(A₊)
```

Where:
- `positive area` = area of the fuzzy NPV distribution above zero
- `total area` = total area under the entire fuzzy NPV distribution
- `E(A₊)` = possibilistic mean of the positive portion of the distribution

The method was developed as a simpler, practitioner-accessible alternative to Black-Scholes and binomial real option models, which require stochastic process assumptions that rarely hold for R&D assets. Collan et al. (2009) show it is mathematically equivalent to the Datar-Mathews method (which uses Monte Carlo simulation) when assumptions are aligned, but requires only three expert-estimated scenario NPVs instead of a full simulation.

### The Three-Step Procedure (Hassanzadeh et al., 2012)

1. **Calculate the possibilistic mean of the positive NPV outcomes** — `E(A₊)`
2. **Calculate the fraction of the positive area** over the whole fuzzy NPV distribution
3. **ROV = (positive area fraction) × E(A₊)**

### Mapping Scenarios to Fuzzy Number Parameters

For a triangular fuzzy number A = (a, α, β):

| Scenario | Fuzzy Parameter | Meaning |
|-|-|-|
| Best-guess (most-likely) NPV | `a` | Peak / center of triangle |
| Minimum (pessimistic) NPV | `a − α` | Left bound |
| Maximum (optimistic) NPV | `a + β` | Right bound |
| `α` | distance from best-guess to minimum | Left spread |
| `β` | distance from best-guess to maximum | Right spread |

---

## 2. Calculating ROV — The Formulas

For a triangular pay-off distribution, `E(A₊)` (possibilistic mean of positive side) has three cases:

**Case 1: Entire distribution above zero** — `(a − α) > 0`
```
E(A₊) = a + (β − α) / 6
```

**Case 2: Distribution straddles zero, most-likely above zero** — `(a − α) < 0 < a`
```
E(A₊) = a + (β − α) / 6 + (α − a)³ / (6α²)
```

**Case 3: Most-likely below zero, optimistic above zero** — `a < 0 < (a + β)`
```
E(A₊) = (a + β)³ / (6β²)
```

**Case 4: Entire distribution below zero** — `(a + β) < 0`
```
E(A₊) = 0  →  ROV = 0
```

The positive-area fraction (ratio of positive area to total area) is computed from the geometry of the triangle at the zero crossover point — straightforward with basic triangle area formulas (½ × base × height).

**Success factor** (Collan 2014 slides): the positive-area fraction alone is interpretable as a "probability of success" analog — the possibilistic likelihood that the project pays off.

---

## 3. Comparison: FPOM vs. ECV

| Dimension | ECV (Cooper) | Fuzzy Pay-Off Method |
|-|-|-|
| **Theoretical basis** | Decision-tree / real options via probability | Real options via fuzzy possibility theory |
| **Uncertainty model** | Single-point estimates + probability weights (Ps, Pc, Pt) | Triangular/trapezoidal fuzzy NPV from 3 scenarios |
| **Key inputs** | NPV (S), Pc, Pt (or Ps), stage costs (C/V/D/F) | Pessimistic NPV, most-likely NPV, optimistic NPV |
| **Managerial flexibility** | Explicit: kill-or-continue at each gate | Implicit: embedded in ROV as real option value |
| **Stage-gate integration** | Native — formula changes at each gate | Not gate-native; single-point valuation for a project |
| **Math complexity** | Low — arithmetic decision tree | Low-medium — fuzzy arithmetic, 3-4 integral formulas |
| **Probability of success** | Requires Ps/Pc/Pt estimates (highly uncertain early) | No probability estimates required; uncertainty expressed as scenario range width |
| **Output** | Single ECV dollar value | ROV + possibilistic mean + success factor (% positive) |
| **Upside/downside asymmetry** | Captured implicitly through Ps | Captured explicitly — optimistic spread ≠ pessimistic spread |
| **Portfolio optimization** | Ranking by ECV/resources remaining (PI) | Fuzzy zero-one integer programming (Hassanzadeh 2012) |
| **Practitioner familiarity** | High — Cooper framework is widely taught | Low in NPD circles; more common in finance/engineering academia |
| **Data requirement** | Probability estimates + NPV — speculative pre-development | Three scenario NPVs — also speculative, but managers find scenarios more intuitive |

### ECV Strengths
- Native to Cooper's Stage-Gate framework — gate-specific formulas are a direct match
- Forces explicit probability estimates, which creates accountability
- Simple arithmetic, universally understood
- Rankings are directly comparable across projects using PI = ECV / resources remaining

### ECV Weaknesses
- Single-point Ps/Pc/Pt estimates conceal uncertainty rather than represent it
- Symmetric implicit treatment of upside and downside (a project with small downside / huge upside looks the same as one with symmetric risk)
- Probability estimates at Gate 1-2 are "notoriously unreliable" (Cooper's own characterization)

### FPOM Strengths
- Preserves asymmetric uncertainty — optimistic scenario can be much larger than pessimistic without forcing symmetry
- No probability estimates required — managers give scenarios, not probabilities
- ROV explicitly accounts for optionality (ability to kill at zero NPV)
- "Success factor" (positive area %) is intuitively meaningful — "60% of possible outcomes are profitable"
- Mathematically rigorous foundation (shown equivalent to Black-Scholes under same assumptions)
- Directly applicable to R&D portfolio optimization (Hassanzadeh 2012 fuzzy programming framework)

### FPOM Weaknesses
- Not gate-native — no direct mapping to kill decisions at each Cooper gate
- Requires familiarity with fuzzy number concepts to interpret correctly
- The "success factor" is possibilistic, not probabilistic — can be misread as a probability
- Less recognized in NPD practitioner community; harder to benchmark against Cooper norms
- Portfolio optimization using fuzzy integer programming (Hassanzadeh) requires specialist software (LINGO) — not accessible without significant engineering

---

## 4. Complementarity Assessment

FPOM and ECV address **different aspects of the same valuation problem**:

- **ECV** excels at capturing **sequential investment optionality** (gate-by-gate commitment) and stage-specific kill decisions. It needs probability estimates.
- **FPOM** excels at capturing **outcome uncertainty** given a decision to proceed, without requiring probability estimates. It needs scenario ranges.

They can be combined: run ECV for portfolio ranking at gates (using existing Ps/Pc inputs), and offer FPOM as a supplementary "scenario uncertainty" view that shows ROV alongside the success factor and possibilistic mean. Projects with high ECV but high uncertainty (wide fuzzy distributions) look different from projects with equivalent ECV and narrow distributions — that's valuable signal.

---

## 5. Inputs Required for a PrismOS Calculator

Minimum inputs for a triangular FPOM calculator:

| Input | Field Name | Type | Notes |
|-|-|-|-|
| Pessimistic NPV | `npvPessimistic` | `number` | Can be negative |
| Most-likely NPV | `npvMostLikely` | `number` | The peak `a` |
| Optimistic NPV | `npvOptimistic` | `number` | Must be ≥ most-likely |
| Discount rate | `discountRate` | `number` | For pre-computing scenario NPVs, or user provides post-discount values |

Derived outputs:
- `α` = npvMostLikely − npvPessimistic
- `β` = npvOptimistic − npvMostLikely
- `ROV` (Real Option Value) — from the 3-case formula above
- `E(A₊)` (possibilistic mean of positive outcomes)
- `successFactor` = positive area / total area (%)
- `possibilisticMean` = E(A) = a + (β − α)/6 (overall mean, not just positive side)

Optional enhancement (trapezoidal): if optimistic scenario has a "range of best estimates" rather than a single peak, use 4-point trapezoidal — adds `npvOptimisticLow` and `npvOptimisticHigh` as the flat top. Collan 2009 provides the full trapezoidal formulas. Not needed for MVP.

---

## 6. Implementation Scope Assessment: Quick Add vs. Major Feature

### Verdict: Moderate addition — not trivial, not major

**The calculator itself is small:**
- 1 pure function file (`src/lib/calculateFuzzyPayoff.ts`) with ~50 lines implementing the 3-case formula
- 1 Zod schema + TypeScript interface (`FuzzyPayoffInputs`, `FuzzyPayoffResult`)
- Unit tests for all 4 cases (entire positive, straddle with a>0, straddle with a<0, entire negative) + edge cases

**The UI is moderate:**
- 3 numeric inputs (pessimistic / most-likely / optimistic NPV) — simple form
- Output display: ROV, success factor (%), possibilistic mean, a simple triangle visualization showing where zero falls on the distribution
- The triangle visualization adds real value (managers immediately see "20% of distribution is negative") — could reuse Recharts area chart

**Integration decisions that add scope:**
- Whether to add `FuzzyPayoffInputs` fields to the `ProjectFinancials` type (requires store slice update + repo migration)
- Whether to show FPOM alongside ECV in the project detail view (requires layout work)
- Whether to add FPOM to portfolio-level rankings (requires new sort/filter axis — non-trivial)

### Recommended Approach: Methodology Hub First

Add FPOM as a **standalone calculator in the methodology hub** (alongside or near the ECV calculator) before integrating it into the project data model. This allows:
1. Zero risk to the existing ECV/project data flows
2. Full demonstration of the method with interactive inputs
3. Future integration into `ProjectFinancials` as a follow-on work package

**Effort estimate for methodology hub calculator only**: ~1 prompt / half-day of implementation
- `src/lib/calculateFuzzyPayoff.ts` — pure function, all cases
- `src/lib/__tests__/fuzzy-payoff.test.ts` — 4 case tests + edge cases
- `src/components/methodology/FuzzyPayoffCalculator.tsx` — form + output + triangle viz
- Route integration in methodology hub page

**Effort estimate for full integration** (adding to project financials, portfolio view, rankings): ~3-4 additional prompts

---

## 7. Suggested Calculator UX

```
┌─────────────────────────────────────────────────────────┐
│  Fuzzy Pay-Off Method Calculator                        │
│  Real Option Valuation from Scenario NPVs               │
├─────────────────────────────────────────────────────────┤
│  Pessimistic NPV   [________]   e.g., -$2M             │
│  Most-Likely NPV   [________]   e.g., +$5M             │
│  Optimistic NPV    [________]   e.g., +$18M            │
├─────────────────────────────────────────────────────────┤
│  [Triangle visualization — area chart showing           │
│   the fuzzy NPV distribution, zero marked,              │
│   positive area shaded differently from negative]       │
├─────────────────────────────────────────────────────────┤
│  Real Option Value (ROV)     $X.XM                      │
│  Success Factor              XX%   (positive area)      │
│  Possibilistic Mean          $X.XM (center of gravity)  │
│  Upside Spread (β)           $X.XM                      │
│  Downside Spread (α)         $X.XM                      │
└─────────────────────────────────────────────────────────┘
```

Interpretation guidance text should explain:
- ROV is the real option value — what the project is worth given the right to kill it if outcomes are negative
- Success Factor is the possibilistic likelihood of a profitable outcome (not a classical probability)
- A high ROV with a low success factor indicates a high-upside / high-risk project

---

## 8. Portfolio Extension (Hassanzadeh 2012 Framework)

For future consideration only. Hassanzadeh et al. formulate R&D portfolio optimization as a **fuzzy zero-one integer programming problem**:

- Maximize total ROV across selected projects
- Subject to fuzzy budget constraints (budget is itself a fuzzy number), labor constraints, and strategic balance constraints
- Solved using possibility/necessity satisfaction measures (two solution approaches: optimistic decision makers vs. pessimistic)

This is substantially more complex than a single-project calculator and would require:
- Portfolio-level fuzzy budget inputs
- Integer programming solver (not available client-side — would need a server function or approximation)
- Strategic category budget allocation rules

Not recommended for near-term PrismOS scope. The existing ECV-based Productivity Index ranking already addresses portfolio selection adequately for the Cooper framework.

---

## 9. Implementation Recommendations

1. **Add FPOM calculator to methodology hub** as a standalone tool — implement the triangular case (3 inputs → 4 outputs + triangle viz). Moderate effort, high educational value, zero risk to existing data model.

2. **Add `fuzzyPayoff` as an optional sub-object in `ProjectFinancials`** in a follow-on pass — store pessimistic/most-likely/optimistic NPVs and display ROV alongside ECV in project detail. Requires store + repo update.

3. **Do not integrate FPOM into portfolio ranking** in near term — ECV/PI is the Cooper-native ranking method and the primary audience expects it. FPOM ranking would require explaining possibilistic vs. probabilistic ordering to practitioners unfamiliar with the framework.

4. **Cite Collan et al. (2009) in JSDoc** per codebase standards for all formula functions.

5. **Label the success factor clearly** — it is a possibilistic measure, not a frequentist probability. UI copy must distinguish this from Ps.

---

## Related Reports

- [ECV Financial Models](02-ecv-financial-models.md) — ECV is the primary valuation method; FPOM provides a complementary uncertainty-preserving alternative
- [Portfolio Optimization Algorithms](21-portfolio-optimization-algorithms.md) — Hassanzadeh fuzzy integer programming for portfolio-level FPOM optimization
- [Portfolio Management](04-portfolio-management.md) — FPOM ROV can supplement ECV/PI for portfolio ranking, especially for technology development projects
- [Innovation Frameworks](07-innovation-frameworks.md) — FPOM positioned in the real-options tradition for innovation finance
- [Academic Literature Survey](10-academic-literature-survey.md) — real options valuation approaches and fuzzy multi-criteria decision making literature
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — ECV formulas unchanged; FPOM remains an extension not addressed in Cooper's recent work
- [Literature Pass, 2026-12](31-literature-pass-2026-12.md) — the claim that FPOM's ROV can go negative does not hold for PrismOS's calculator (176,851 triangles scanned); ROV equals the possibilistic mean when every outcome is positive
