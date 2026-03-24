# PrismOS — Work Journal

---

## Project Goal

Build **PrismOS**, a free, open-source (MIT) innovation portfolio management platform based on Bob Cooper's published NPD frameworks — primarily PRISM, ECV, and related Stage-Gate portfolio tools. Forked from `pic-innovationos`, merging the best of `AI-PRISM` and `InnovationOS-Demo`.

**Immediate goal**: Deploy a polished demo to send to Bob Cooper and post on LinkedIn.
**Long-term goal**: Establish as the go-to open-source innovation portfolio tool.

---

## Current Status: Planning Complete

**Date**: 2026-03-24

### Completed
- [x] Iterative spec brainstorming (16 questions, all answered)
- [x] Research agent: Bob Cooper papers — PRISM details, 9 feature opportunities, math gaps identified
- [x] Research agent: Innovation/DataViz/Productivity books — Schwabish, McKinsey, ITONICS insights
- [x] Research agent: AI-PRISM codebase audit — tech stack, features, gaps documented
- [x] Research agent: pic-innovationos codebase audit — full portfolio platform, Turso, Clerk, 14 views
- [x] Research agent: InnovationOS-Demo codebase audit — 132 components, risk matrix, Gantt, CSV
- [x] Developer specification written (`spec.md` v1.1.0)
- [x] Implementation plan written (`prompt_plan.md` — 18 prompts across 5 layers + 3 phases)
- [x] 13 research reports completed (328 KB in `docs/research/`)
- [x] Spec amended with research findings (gate-specific ECV, TRL, discrete buttons, visx, shepherd.js)
- [x] Project folder strategy confirmed: fork pic-innovationos → `dyad-apps/prismos/`, move docs

### Research Library (13 reports, 328 KB)
| # | Report | KB | Key Finding |
|-|-|-|-|
| 01 | PRISM Scoring Model | 18 | 20 sub-factors confirmed; 16 calibration data points for Ps lookup table |
| 02 | ECV & Financial Models | 14 | Gate-specific ECV formulas (G2-G5); Tech Probability = 9.0 × Mean + 5.5 |
| 03 | Stage-Gate Process | 15 | 5 generations; 3 scalable versions; gates with teeth 3-layer architecture |
| 04 | Portfolio Management | 16 | IRI benchmarks; McKinsey RDP/NPM quadrants; gridlock detection algorithm |
| 05 | AI in NPD | 16 | RAPID 4-stage process; 10-run protocol; SPARK scorecard |
| 06 | DataViz Best Practices | 19 | Schwabish 5 guidelines; Recharts implementation checklist; WCAG AA |
| 07 | Innovation Frameworks | 21 | ISO 56002 clause map; 20 innovation KPIs; TRL scale |
| 08 | NPD Success Factors | 34 | 8 drivers ranked by effect size; P&G SIMPL; VoC method effectiveness |
| 09 | Competitive Landscape | 32 | 16 tools profiled; no OSS exists; $50K+ price gap; ITONICS Prism naming |
| 10 | Academic Literature | 25 | 16 seminal works; RL portfolio optimization; PDMA BoK 7 domains |
| 11 | Consulting Reports | 34 | 10 firms; BCG 100-point scale; IRI Value Pyramid; spending ≠ performance |
| 12 | Framework Gap Analysis | 19 | 12 frameworks assessed; TRL/JTBD/Design Thinking must-haves identified |
| 13 | UI/UX Patterns | 30 | Discrete buttons > sliders; visx for bubble chart; shepherd.js for tour |

### Key Decisions
| Decision | Choice | Rationale |
|-|-|-|
| Architecture | Fork pic-innovationos → `prismos/` | Strongest base: Next.js 15, Turso, Clerk, repo abstraction, tests |
| Naming | PrismOS | References Cooper's PRISM without using his name; "OS" signals platform |
| Scope | Full portfolio platform, all FOSS | No tier gating; tier architecture in code for future optionality |
| AI integration | Prompt-only (v1) | Zero API cost, BYOK on roadmap |
| Database | localStorage default, Turso opt-in | Zero-friction for demo; cloud-ready for self-hosters |
| Deployment | Vercel + localStorage | No-account experience for Cooper/LinkedIn visitors |
| Design | Warm executive | Navy/slate + amber accents; boardroom-ready aesthetic |
| License | MIT | Maximum virality and community goodwill |
| Demo data | Cooper's published case studies | Ultimate credibility when messaging Cooper |
| Ps formula | Configurable (lookup default) + transparent disclaimer | 16-point calibration table from published data |
| Onboarding | Landing page + guided tour (shepherd.js) | Landing for LinkedIn, tour for Cooper click-through |
| Scoring UI | Discrete 1-10 buttons (not sliders) | Research shows sliders degrade accuracy for precise scoring |
| Bubble chart | @visx/zoom + @visx/shape | Signature view needs D3-level zoom/pan control |
| ECV model | Gate-specific formulas (G1-G5) | Cooper 2023 specifies different formulas per gate |

### Spec Amendments Applied (v1.1.0)
1. Added `gateNumber`, `trl`, `vocEvidenceNotes` fields to Project model
2. Added `validationCost`, `feasibilityCost`, three-factor probability decomposition (Pd, Pv, Pc) to Financials
3. Added gate-specific ECV formulas (G2-G5) to Section 5.2
4. Added Section 5.9 (Complementary Frameworks) and Section 5.10 (Technical Probability Scoring)
5. Added UI amendments: discrete buttons, visx, shepherd.js, mobile bubble→list, URL filter state, dark mode rules
6. Added ITONICS Prism naming awareness note
7. Added `resourcesRemaining` + unit to Financials (PI uses remaining, not total)

### Review Board Results (8 reviews, all unanimous NEEDS WORK — all fixable)
See `docs/reviews/` for full reports. 23 issues found, all resolved:
- 5 P0 fixes applied (Gate 2 ECV formula, Ps default, Prompt 5.3 sliders→buttons, competitive report gitignore, Cooper email note)
- 18 P1 fixes applied (Phase 1 scope tightened, design tokens, Zod v3, processVariant/trackType fields, resource ledger, Pc/Ps disambiguation, visx/nuqs/shepherd.js/jest-axe added, Robo-Picker test fixture, PI naming, tour opt-in, mobile touch targets, amber accessibility)
- 5 P2 items added to Phase 2/3 roadmap (decision surface, IndexedDB, next-intl defer, CONTRIBUTING.md, OKR module)

### Next Steps (Pre-Implementation Human Actions)
- [ ] Draft Cooper outreach email (math-validation request framing)
- [ ] Run USPTO/EU IPO Class 42 trademark search for "PrismOS"
- [ ] Decide: send Cooper email before or after Phase 1 ships?

### Next Steps (Implementation)
- [ ] Begin Phase 1 implementation (Prompt 1.1: Fork + scaffold)
- [ ] Prompt 1.1 includes: move docs from `AI-PRISM/docs/` → `prismos/docs/`, gitignore report 09
