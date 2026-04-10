# Innovation Framework Gap Analysis — PrismOS Research Library

> **Source Agent**: research-prism | **Date**: 2026-03-24 | **Status**: Complete

> **Partially updated (2026-04-10).** Several gaps identified below have been addressed by later reports:
> ISO 56000 → Reports 17, 22; Portfolio Optimization → Report 21; ESG/Sustainability → Report 24;
> Resource Allocation → Report 25; TRL → Report 28. See [index.md](index.md) for current coverage.

---

## Summary: What Is Covered vs. What Is Missing

### Currently Covered (research docs 01–02 + spec.md)

| Framework | Coverage Level | Source |
|-|-|-|
| PRISM (Cooper 2025) | Deep — full criteria, weights, Ps algorithm, validation data | `01-prism-scoring-model.md` |
| NewProd lineage (Cooper 1981/1992) | Deep — regression model, factor structure, 5-country validation | `01-prism-scoring-model.md` |
| Expected Commercial Value (ECV) | Deep — three variants (standard, two-factor, agile RM-Factor), gate-specific formulas | `02-ecv-financial-models.md` |
| Risk-Return Ratio | Covered — both single-stage and N-iteration variants | `spec.md §5.3` |
| Productivity Index (PI) | Covered — formula and portfolio ranking use case | `spec.md §5.4` |
| Strategic Buckets | Covered — 70/20/10 target allocation, bubble chart visualization | `spec.md §5.5` |
| Gates with Teeth | Covered — must-meet/should-meet structure, Go/Kill/Hold/Recycle | `spec.md §5.6` |
| NPVI | Covered — formula, 25–32% industry benchmark | `spec.md §5.7` |
| Dynamic ECV Time-Series | Covered — gate-snapshot ECV evolution | `spec.md §5.8` |
| Agile-Stage-Gate Hybrid | Partial — ECV Agile formula covered; Agile methodology itself not documented | `spec.md §5.2` |
| 70:20:10 Rule (ITONICS reference) | Reference only — cited in Appendix B, no dedicated analysis | `spec.md Appendix B` |
| Fuzzy Pay-Off Method (FPOM) | Covered — triangular fuzzy numbers, real option valuation | `02-ecv-financial-models.md` |
| Value-Based Scorecard (VBS) | Partial — referenced, criteria/weights not published | `01-prism-scoring-model.md §VBS` |

### Not Covered

The following twelve frameworks have no dedicated research documentation and are not modeled in the spec:

1. Design Thinking (IDEO/Stanford d.school)
2. Jobs-to-Be-Done / Outcome-Driven Innovation (Ulwick, Christensen)
3. Lean Startup / Build-Measure-Learn (Ries)
4. Blue Ocean Strategy (Kim & Mauborgne)
5. Technology Readiness Levels (TRL) — NASA/EU Horizon
6. Innovation Ambition Matrix — academic source (Nagji & Tuff, HBR 2012)
7. Real-Win-Worth (R-W-W) Screen (Day, HBR 2007)
8. Discovery-Driven Planning (McGrath & MacMillan, HBR 1995)
9. Doblin Ten Types of Innovation (Keeley)
10. Balanced Scorecard for Innovation / R&D (Kaplan & Norton adaptation)
11. ISO 56000 Series (ISO 56001:2024 certifiable standard)
12. OKRs for Innovation / NPD teams

---

## Framework-by-Framework Analysis

| Framework | What It Adds Beyond Cooper | Feature vs. Reference | Priority |
|-|-|-|-|
| Design Thinking | Human-centered problem framing; fills the fuzzy front end with structured empathy, definition, ideation, prototyping, and testing before Stage 1 | Feature (front-end phase extension) | Must-have |
| Jobs-to-Be-Done / ODI | Outcome-first customer need model; converts VoC from qualitative themes to quantitative, prioritized desired outcomes — directly enriches PRISM Criterion 5 (Customer Need Level) | Feature (PRISM Criterion 5 input) + Reference | Must-have |
| Lean Startup / Build-Measure-Learn | Rapid hypothesis testing within development stages; pairs naturally with Agile-Stage-Gate sprints and Cooper's "pivot-or-persevere" ECV gate logic | Feature (sprint hypothesis log) + Reference | Must-have |
| Technology Readiness Levels (TRL) | Standardized 1–9 maturity scale; maps directly onto Stage-Gate stages; critical for EU Horizon and US DoD funded R&D; makes PRISM Technical Feasibility (Criterion 6) more objective | Feature (project TRL field + stage-mapping) | Must-have |
| Real-Win-Worth (R-W-W) Screen | A competing gate-screening framework with complementary logic; "Is It Real? Can We Win? Is It Worth Doing?" maps onto PRISM criteria; adds structured competitive analysis layer | Reference (methodology hub comparison) | Nice-to-have |
| Innovation Ambition Matrix (Nagji & Tuff) | The academic source for the 70:20:10 rule already referenced in the spec; provides the two-axis framework (market vs. product newness) that defines PrismOS's `InnovationType` field | Reference (methodology hub source card) | Must-have |
| Discovery-Driven Planning (McGrath & MacMillan) | Assumption logging and milestone-based funding release; complements Agile-Stage-Gate; maps directly onto PrismOS gate decisions as assumption checkpoints | Feature (assumption log per project) | Nice-to-have |
| Doblin Ten Types of Innovation | Expands innovation taxonomy beyond product performance; helps categorize projects by innovation type (profit model, process, service, channel, brand) and identify portfolio coverage gaps | Feature (innovation type tagging) + Reference | Nice-to-have |
| Balanced Scorecard for Innovation (Kaplan & Norton) | Four perspectives (Financial, Customer, Internal Process, Learning & Growth) adapted for R&D; provides a portfolio-level health dashboard layer beyond ECV ranking | Reference + Future Feature (portfolio dashboard extension) | Future roadmap |
| ISO 56000 Series | ISO 56001:2024 (certifiable); ISO 56002 (guidance); ISO/TS 56013 (portfolio management — in progress); relevant for enterprise customers seeking compliance; PrismOS's architecture is compatible but not explicitly documented | Reference (compliance mapping doc) | Future roadmap |
| OKRs for Innovation | Quarterly objective + key result cadence at team and portfolio level; complements gate decisions (OKRs set within stages, reviewed at gates); lower overhead than BSC | Feature (OKR module) | Nice-to-have |
| Blue Ocean Strategy | Value innovation and the ERRC grid; strategy-level framework for identifying market whitespace; used before NPD begins, not during project execution; limited integration with PRISM scoring | Reference (methodology hub) | Out of scope (v1) |

---

## Recommended Additions to PrismOS Spec

These frameworks should become software features in v1 or Phase 2:

### 1. TRL Field on Projects (Must-have, Phase 1 or 2)

Add a `trl: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9` field to the `Project` data model. Render it as a badge with descriptive labels from the NASA/EU Horizon definitions. Map TRL to Stage-Gate stages with a reference table:

| TRL | Stage-Gate Stage | Meaning |
|-|-|-|
| 1–2 | Discovery | Basic principles observed, concept formulated |
| 3–4 | Scoping / Feasibility | Proof of concept in lab |
| 5–6 | Development | Validated in relevant environment |
| 7 | Testing & Validation | Demonstrated in operational environment |
| 8–9 | Launch | Qualified, proven in service |

This makes PRISM Criterion 6 (Technical Feasibility) sub-question 6.2 ("Proof of concept exists") machine-readable. It also satisfies requirements from researchers, EU-funded projects, and defense contractors.

**Data model addition:**
```typescript
interface Project {
  // ... existing fields
  trl?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  trlUpdatedAt?: string;
}
```

### 2. Design Thinking Phase Tracking (Must-have, Phase 2)

PrismOS should acknowledge Design Thinking as the pre-Stage-Gate front-end process. Add an optional "Front-End Phase" field to projects still in Discovery/Scoping that tracks DT stage: Empathize → Define → Ideate → Prototype → Test. This documents the structured human-centered work that produces the VoC input for PRISM Criterion 5 (Customer Need Level).

The key integration: Design Thinking's "Test" phase deliverables feed directly into PRISM scoring inputs. PrismOS should allow attaching "VoC Evidence" notes to each PRISM criterion score, with a structured field for the research method used (DT prototype test, customer interview, ethnographic study, ODI survey).

### 3. JTBD / Desired Outcomes as PRISM Criterion 5 Input (Must-have, Phase 2)

PRISM Criterion 5 (Customer Need Level) scores the importance, clarity, and size of the customer need — but provides no structured method for gathering that input. The natural complement is Ulwick's Outcome-Driven Innovation: a quantitative survey that scores each desired outcome on Importance and Satisfaction, then calculates an Opportunity Score:

```
Opportunity Score = Importance + max(Importance - Satisfaction, 0)
```

Scores above 10 indicate underserved outcomes (innovation targets). PrismOS should provide a lightweight ODI-style opportunity template in the methodology hub with a link to how high opportunity scores translate to high PRISM CNL sub-scores.

### 4. Assumption Log (Discovery-Driven Planning, Nice-to-have, Phase 2/3)

Add an `assumptions: Assumption[]` array to the Project model. Each assumption has:
- `statement` — the assumption being made
- `criticalityLevel: 'high' | 'medium' | 'low'`
- `status: 'untested' | 'confirmed' | 'invalidated'`
- `testedAt?: string`
- `outcome?: string`

At each Gate review, the UI surfaces critical untested assumptions as a required checklist item before the Go decision can be made. This operationalizes McGrath & MacMillan's insight that most early-stage project plans are "reverse income statements" built on unvalidated assumptions.

### 5. OKR Module (Nice-to-have, Phase 3)

A lightweight OKRs panel per project, linked to stage completion. Each Stage contains optional OKRs (Objective + up to 3 Key Results with 0–100% completion). Gate decision screen shows OKR completion status as a signal (not a hard must-meet criterion). Portfolio view aggregates OKR health across all active projects.

### 6. Innovation Type Tagging Expansion (Nagji & Tuff, Must-have — partially done)

The spec already defines `InnovationType: 'incremental' | 'adjacent' | 'transformational' | 'radical'`. The Nagji & Tuff framework confirms this taxonomy and adds the strategic portfolio allocation insight. PrismOS's methodology hub should explain that the 70:20:10 target derives from Nagji & Tuff (HBR 2012) and provide the two-axis (product newness × market newness) matrix as an interactive widget for positioning projects.

---

## Recommended Additions to Methodology Hub

The `/app/methodology` route currently lists "8 frameworks." The following should be added as methodology reference cards — static educational content, no new data model required:

### New Methodology Hub Pages

| Page | Content |
|-|-|
| `Design Thinking` | 5-phase process (Empathize → Define → Ideate → Prototype → Test); IDEO/Stanford d.school lineage; how it feeds Stage 1 in Stage-Gate; VoC connection to PRISM Criterion 5 |
| `Jobs-to-Be-Done` | JTBD theory (Christensen) vs. ODI practice (Ulwick); desired outcome format; opportunity score formula; how to use survey results to score PRISM sub-criteria |
| `Lean Startup` | Build-Measure-Learn loop; MVP definition; pivot vs. persevere decision; how sprint hypotheses map to Agile-Stage-Gate; 3M, LEGO, and Cooper's own Agile-Stage-Gate research |
| `Real-Win-Worth Screen` | Day (2007) six-question framework; comparison table vs. PRISM criteria showing overlaps and gaps; when to use R-W-W instead of or alongside PRISM |
| `Innovation Ambition Matrix` | Nagji & Tuff (HBR 2012); market × product newness axes; 70:20:10 portfolio target; why returns invert (transformational = 70% of profit from 10% of spend); benchmarks by industry clockspeed |
| `Technology Readiness Levels` | TRL 1–9 definitions; NASA origin (1974/1989); EU Horizon 2020/Europe adoption; stage-gate mapping table; interpretation guide for PRISM Criterion 6 scoring |
| `Discovery-Driven Planning` | McGrath & MacMillan (HBR 1995); reverse income statement vs. conventional plan; checkpoint-based assumption testing; how it connects to PrismOS's Assumption Log feature |
| `Doblin Ten Types` | Keeley (2013); configuration / offering / experience taxonomy; why product innovation alone has lowest ROI and is most easily copied; using the framework to identify portfolio coverage gaps |
| `ISO 56000 Series` | ISO 56001:2024 certifiable requirements; ISO 56002:2019 guidance; ISO/TS 56013 portfolio management (in development); how PrismOS's architecture maps to key clauses |
| `Blue Ocean Strategy` | Kim & Mauborgne (2005); strategy canvas; ERRC grid; value innovation (differentiation + low cost simultaneously); connection to market attractiveness in PRISM Criterion 2 |

---

## Out-of-Scope Frameworks (with Reasoning)

| Framework | Reason for Out-of-Scope (v1) |
|-|-|
| Blue Ocean Strategy (as feature) | Strategy canvas and ERRC grid operate at the business unit / market entry level, not at the individual project scoring level. Valuable educational content for the methodology hub but does not produce data that feeds PRISM or ECV models. A project-level Blue Ocean canvas would require an entirely separate strategic planning module that is outside PrismOS's NPD portfolio focus. |
| Balanced Scorecard for Innovation (as feature) | Four-perspective BSC for R&D organizations requires portfolio-level strategy maps, multi-year target-setting, and an organizational KPI library — scope appropriate for enterprise platforms (SAP, Planview), not for a focused NPD portfolio tool. The relevant outputs (NPVI, ECV, pipeline health) are already captured by Cooper's own metrics. Candidate for a future "Executive Dashboard" extension. |
| RAPID Decision Rights (Cooper's RAPID process) | Cooper's own 2024 RAPID framework covers who makes what decisions in Stage-Gate, not a competing framework. Should be added as methodology hub content and as a governance configuration option (roles per gate), but does not require new data modeling in v1. |
| Six Sigma / DFSS | Design for Six Sigma has heavy overlap with Stage-Gate at the development stage but requires its own toolset (DMADV, CTQs, DOE). Too deep a domain to implement meaningfully without compromising focus. Mention in methodology hub as a complementary discipline, not a PrismOS feature. |
| Lean Manufacturing / Value Stream Mapping | Operational-excellence tools; not innovation portfolio tools. Out of scope entirely. |
| Scenario Planning / Futures Thinking | Relevant for long-range technology roadmapping but requires a fundamentally different modeling approach (multiple futures, probability distributions over 10+ years). Out of scope for v1. |

---

## Implementation Notes

### Priority Sequencing

The must-have additions that require spec changes are:

1. **TRL field** — lowest implementation cost, highest cross-audience value (R&D directors, EU researchers, defense). Add to Phase 1 spec as a single project field.
2. **Innovation Ambition Matrix methodology page** — fills the gap in the existing spec (Appendix B cites ITONICS but does not document the Nagji & Tuff source). Write the methodology hub card now; the `InnovationType` field already exists.
3. **Design Thinking + JTBD methodology pages** — no code required; pure educational content for `/app/methodology`. These are the frameworks most likely to impress Bob Cooper, who explicitly advocates for VoC and customer-centricity as the foundation of product advantage.
4. **VoC Evidence field on PRISM scores** — small data model addition that ties Design Thinking and JTBD outputs to PRISM scoring. Adds credibility and defensibility to AI-generated scores.
5. **Assumption Log** — medium complexity feature. Implement in Phase 2/3 after core PRISM + ECV are stable.
6. **OKR module** — deferred to Phase 3. Adds meaningful workflow but is not core to the Cooper showcase objective.

### Relationship Map: How These Frameworks Connect to PRISM

```
Design Thinking (Empathize + Test)
    ↓ produces VoC evidence
JTBD / ODI (Opportunity Score)
    ↓ quantifies customer need
PRISM Criterion 5 (Customer Need Level)  ← primary input channel
PRISM Criterion 1 (Product Advantage)    ← validated by prototype testing
PRISM Criterion 2 (Market Attractiveness) ← informed by market sizing

TRL Assessment
    ↓ maps maturity to stage
PRISM Criterion 6 (Technical Feasibility) ← sub-6.2 "Proof of concept exists"
Stage-Gate Stage Assignment              ← TRL-to-stage mapping table

Lean Startup / Build-Measure-Learn
    ↓ sprint hypotheses tested
Agile-Stage-Gate Sprints
    ↓ sprint results feed
ECV update at each gate (Dynamic ECV Time-Series)
    ↓ assumption validation feeds
Discovery-Driven Planning Assumption Log

Innovation Ambition Matrix (Nagji & Tuff)
    ↓ defines project innovation type
Strategic Buckets (70:20:10 allocation)
    ↓ target vs. actual allocation
Portfolio Bubble Chart (size = ECV, color = bucket)
```

### Spec Amendments Required

The following should be added to `spec.md` before development begins:

1. Section 4.1 `Project` interface: add `trl` field (1–9), `vocEvidenceNotes` on PRISM criteria, `assumptions` array.
2. Section 3.3 Routing: add methodology hub sub-pages for each new framework.
3. Section 5 (Cooper Frameworks): add Section 5.9 "Complementary Frameworks" listing TRL, Design Thinking, JTBD, Lean Startup, and Nagji & Tuff with their integration points.
4. Appendix B: upgrade from citation list to annotated reference, sourcing Nagji & Tuff explicitly.
5. Section 15 (Phased Build Plan): assign TRL + VoC Evidence to Phase 1; Assumption Log + ODI template to Phase 2; OKR module to Phase 3.

### Comparative Analysis: PRISM vs. R-W-W

Both are gate-screening frameworks. The comparison is worth documenting in the methodology hub:

| Dimension | PRISM (Cooper 2025) | R-W-W (Day 2007) |
|-|-|-|
| Structure | 7 criteria, 20 sub-questions, weighted scorecard | 6 questions, binary/qualitative |
| Output | Probability of success % | Structured risk narrative |
| Quantification | High — numeric score, weighted | Low — diagnostic, not numeric |
| AI suitability | Designed for AI scoring | Not designed for AI |
| Portfolio use | Native — ECV ranking, bubble chart | Supplemental — per-project diagnostic |
| Best use case | Portfolio prioritization and gate decisions | Early-stage risk exposure and assumption identification |
| 3M usage | Not documented | 1,500+ projects screened |

Recommendation: Include R-W-W in the methodology hub as a cross-reference, noting that PRISM subsumes most of R-W-W's questions while adding quantitative portfolio-ranking capability.

---

## Sources Consulted

| Source | Key Content |
|-|-|
| Cooper-2025-Predicting-New-Product-Success.pdf (RTM) | PRISM model, validation data — basis for existing research docs |
| Nagji, B. & Tuff, G. (2012). "Managing Your Innovation Portfolio." HBR, May 2012. | Innovation Ambition Matrix; 70:20:10 framework; inverse return ratio |
| Day, G.S. (2007). "Is It Real? Can We Win? Is It Worth Doing?" HBR, December 2007. | R-W-W screen; six-question framework; 3M case study |
| McGrath, R.G. & MacMillan, I.C. (1995). "Discovery-Driven Planning." HBR, July–August 1995. | Assumption-based planning; checkpoint milestones; reverse income statement |
| Ries, E. (2011). The Lean Startup. Crown Business. | Build-Measure-Learn; MVP; pivot-or-persevere |
| Kim, W.C. & Mauborgne, R. (2005). Blue Ocean Strategy. Harvard Business School Press. | Strategy canvas; ERRC grid; value innovation; 86/14 profit split |
| Ulwick, A.W. Jobs-to-be-Done. Strategyn. | ODI framework; opportunity score formula; 86% success rate data point |
| Keeley, L. et al. (2013). Ten Types of Innovation. Wiley. | Configuration/offering/experience taxonomy; 2,000+ company research base |
| ISO 56001:2024. Innovation management system — Requirements. ISO. | Certifiable standard; IMS requirements; portfolio management (ISO/TS 56013 in development) |
| NASA Technology Readiness Levels. (2024). nasa.gov. | TRL 1–9 definitions; origin 1974/1989 |
| EU Horizon Europe TRL Guide. enspire.science / emdesk.com. | EU Horizon TRL integration; RIA vs. IA differentiation |
| Auernhammer, J. (2021). "The origin and evolution of Stanford University's design thinking." JPIM 38(4). | DT history; NPD integration; IDEO lineage |
| Cooper, R.G. & Sommer, A.F. (2016). "The Agile–Stage-Gate Hybrid Model." JPIM 33(5). | Sprint integration; scrum for physical NPD; 5th Generation Stage-Gate |
| Balanced Scorecard Institute. "OKR Basics." balancedscorecard.org. | BSC vs. OKR comparison; combined use guidance |

---

## Related Reports

- [Portfolio Management](04-portfolio-management.md) — portfolio methods and metrics that the gap analysis benchmarks PrismOS against
- [Competitive Landscape](23-competitive-landscape-2025-2026.md) — competitor feature matrices that reveal which frameworks others implement
- [PRISM Scoring Model](01-prism-scoring-model.md) — PRISM is the baseline scoring model; gaps identified here extend beyond PRISM's coverage
- [Academic Literature Survey](10-academic-literature-survey.md) — academic foundations for the complementary frameworks (JTBD, Design Thinking, TRL, Lean Startup)
- [Consulting Reports Survey](11-consulting-reports-survey.md) — consulting firm frameworks (BCG i2i, Kearney House of Innovation) that inform the gap analysis
- [Stage-Gate Process](03-stage-gate-process.md) — Stage-Gate variants (Lite, XPress, TD) and Agile-Stage-Gate hybrid identified as partially covered
- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — ISO 56001:2024 certification requirements create new compliance gaps for PrismOS
- [PDMA Handbook Insights](15-pdma-handbook-insights.md) — PDMA-recommended frameworks and visualizations that surface additional gaps
- [Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) — Eco-Stage-Gate and VBS are new frameworks not yet covered in PrismOS
