# Report 28: Technology Readiness Levels — Deep Framework Research

> **Research report.** NASA TRL 1-9 definitions, EU Horizon Europe requirements, DoD MRL/IRL companion scales, Software Readiness Levels, TRL-to-Stage-Gate mapping, academic criticism, industry-specific adaptations, and PrismOS implementation recommendations.

**Date:** 2026-04-10
**Author:** Research agent (Claude)
**Scope:** NASA TRL canonical definitions (SP-2016-6105), DoD MRL 1-10 and IRL 1-9, EU Horizon Europe TRL gating, ISO 16290:2013, software TRL adaptations, TRL-to-Cooper-Stage-Gate mapping, academic validity critique, industry-specific usage (pharma, aerospace, materials, software), PRISM scoring interaction, PrismOS implementation roadmap.
**Sources:** `sources/trl-nasa-2017-handbook.md`, `sources/trl-dod-mrl-irl-definitions.md`, `sources/trl-eu-horizon-europe-requirements.md`, `sources/trl-software-readiness-levels.md`

---

## Executive Summary

Technology Readiness Levels (TRL) are the most widely adopted framework for assessing the maturity of a technology from basic research through operational deployment. Originated by Stan Sadin at NASA in 1974 and formalized by John Mankins in 1995, the 1-9 integer scale has been adopted by the US Department of Defense, the European Commission (Horizon Europe), ISO (16290:2013), and hundreds of organizations across aerospace, defense, energy, pharma, and software.

PrismOS already carries a `trl` field (integer 1-9) on the Project data model but treats it as a simple metadata tag. This report establishes the research foundation for making TRL a first-class analytical dimension: connecting it to Stage-Gate progression, PRISM scoring (especially Technical Feasibility), ECV risk adjustment, and optional companion scales (MRL, IRL, SRL) for hardware-intensive and software projects.

**Key findings:**

- TRL maps cleanly to Cooper's Stage-Gate: TRL 1-3 correspond to Discovery/Scoping, TRL 4-5 to Business Case/Feasibility, TRL 6-7 to Development/Testing, TRL 8-9 to Launch/Post-Launch. This mapping enables automatic gate-readiness checks.
- The **TRL-MRL gap** (technology proven but not manufacturable) is the single most documented source of cost overruns in defense and aerospace acquisition. PrismOS can flag this gap as a risk factor in Technical Feasibility scoring.
- Academic criticism centers on poor **inter-rater reliability** (Olechowski et al., 2020), the assumption of linear progression, and inapplicability to software and social innovation. PrismOS should display TRL as one maturity signal among several, not as a definitive metric.
- The EU uses TRL as a **hard eligibility gate** for Horizon Europe funding instruments. For companies pursuing EU grants, TRL tracking in PrismOS is not optional.
- Software TRL requires adapted definitions; the hardware-centric "breadboard in lab" metaphor breaks down. PrismOS should display parallel hardware/software TRL definitions contextually based on `trackType`.

---

## 1. NASA TRL 1-9: The Canonical Definitions

NASA's Technology Readiness Level scale is the original and most widely cited framework. Developed incrementally from 1974 (Sadin) through 1995 (Mankins white paper) and codified in the NASA Systems Engineering Handbook (SP-2016-6105 Rev2), it provides a common language for communicating technology maturity.

### 1.1 The 9-Level Scale

| TRL | Definition | Description | Key Evidence |
|-----|-----------|-------------|-------------|
| 1 | Basic principles observed and reported | Scientific research begins translation into applied R&D. Paper studies, literature review. | Peer-reviewed publications, theoretical analysis |
| 2 | Technology concept and/or application formulated | Invention begins. Practical applications identified but speculative. No proof or detailed analysis. | Concept papers, patent disclosures |
| 3 | Analytical and experimental critical function proof of concept | Active R&D initiated. Analytical studies and laboratory-scale studies validate predictions of separate elements. | Lab reports, analytical models validated |
| 4 | Component and/or breadboard validation in laboratory environment | Basic components integrated to establish they work together. Low fidelity compared to eventual system. | Breadboard test results, integration reports |
| 5 | Component and/or breadboard validation in relevant environment | Fidelity increases. Basic components integrated with reasonably realistic supporting elements. | Test data in simulated operational conditions |
| 6 | System/subsystem model or prototype demonstration in relevant environment | Representative model or prototype tested in relevant environment. Major fidelity step-up. | Prototype test reports, environmental testing |
| 7 | System prototype demonstration in operational environment | Near or at planned operational scale, demonstrated in operational environment. | Field test results, operational demonstrations |
| 8 | Actual system completed and qualified through test and demonstration | Technology proven in final form under expected conditions. Qualification testing complete. | Qualification test reports, certifications |
| 9 | Actual system proven through successful mission operations | Technology applied in final form under mission conditions. Sustained operational use. | Mission reports, operational data |

### 1.2 Design Principles

- **Linear progression assumed**: TRL was designed for hardware-dominant systems; levels assume sequential maturation from lab to field.
- **Environment fidelity axis**: The key progression dimension is laboratory --> relevant --> operational environment.
- **Evidence-based**: Each TRL advancement requires objective evidence (test data, analysis reports, demonstrations). NASA developed a TRL Calculator tool with yes/no questions to reduce subjectivity.
- **Decision support**: TRL assessments feed into program milestone reviews and funding decisions.

### 1.3 The "Valley of Death" (TRL 4-6)

The transition from laboratory proof-of-concept (TRL 3) to prototype demonstration in a relevant environment (TRL 6) is widely recognized as the "valley of death" in technology maturation. This is where:
- Funding transitions from basic research (grants) to applied development (contracts/internal R&D)
- The gap between "it works in a lab" and "it works in the real world" is largest
- Many promising technologies stall due to insufficient funding, unclear product-market fit, or scale-up challenges

This maps directly to PrismOS's Stage-Gate transition from Scoping/Business Case (Gates 1-2) into Development (Gate 3), where ECV calculations become meaningful and resource commitments escalate sharply.

---

## 2. EU Horizon Europe TRL Requirements

The European Union's Horizon Europe framework programme (2021-2027, EUR 95.5 billion) uses TRL as a mandatory classification and eligibility criterion, adopting definitions from ISO 16290:2013.

### 2.1 TRL as Funding Instrument Gate

| Instrument | TRL Entry | TRL Exit Target | Purpose |
|-----------|-----------|-----------------|---------|
| ERC Grants (Pillar I) | TRL 1-2 | TRL 2-3 | Frontier research; no strict TRL gate enforcement |
| Collaborative Research (RIA) | TRL 2-4 | TRL 4-6 | Research and Innovation Actions |
| Innovation Actions (IA) | TRL 5-6 | TRL 7-8 | Closer-to-market innovation |
| EIC Pathfinder | TRL 1-3 | TRL 3-4 | Breakthrough technologies |
| EIC Transition | TRL 3-4 | TRL 5-6 | Lab-to-market bridge |
| EIC Accelerator | TRL 5-6 | TRL 8-9 | Market deployment (includes equity component) |

### 2.2 Key EU-Specific Points

- **Hard eligibility criterion**: Proposals must state current TRL and expected TRL at project end. Reviewers verify claims against work plan credibility. Misrepresenting TRL is grounds for rejection.
- **KPI tracking**: TRL advancement is a Key Performance Indicator for project progress reporting.
- **ISO 16290:2013 definitions**: Nearly identical to NASA's original but with slightly different language for non-aerospace contexts (e.g., "relevant environment" is more explicitly defined).
- **Manufacturing readiness encouraged**: Horizon Europe encourages (but does not mandate) MRL assessment alongside TRL for Innovation Actions.
- **Double materiality**: EU increasingly requires sustainability readiness consideration alongside TRL, though no formal "Sustainability Readiness Level" is codified yet.

### 2.3 EU Sector-Specific Adaptations

The EU broadened TRL beyond aerospace/defense:
- **Software and digital technologies**: TRL 6 = prototype in simulated user environment; TRL 7 = beta deployment
- **Social innovation**: Some calls use "Societal Readiness Levels" (SoRL) alongside TRL
- **Clinical/pharma**: Health cluster calls map TRL onto clinical trial phases (TRL 4 = preclinical, TRL 6 = Phase I/II, TRL 8 = Phase III complete)

### 2.4 PrismOS Relevance

For companies pursuing EU funding, TRL is not optional -- it is a gate criterion for proposals. PrismOS projects tracking EU-funded R&D need TRL as a first-class field with progression tracking. The TRL-to-funding-instrument mapping could power an automated EU funding eligibility indicator.

---

## 3. DoD Manufacturing Readiness Levels (MRL) and Integration Readiness Levels (IRL)

The US Department of Defense adopted NASA's TRL scale in 2001 as mandatory for all acquisition programs. Recognizing TRL alone does not capture manufacturing or integration maturity, DoD developed two companion scales.

### 3.1 Manufacturing Readiness Levels (MRL 1-10)

MRL addresses the gap between proving a technology works and proving it can be manufactured at scale.

| MRL | Definition | Parallel TRL |
|-----|-----------|-------------|
| 1 | Basic manufacturing implications identified | TRL 1 |
| 2 | Manufacturing concepts identified | TRL 2 |
| 3 | Manufacturing proof of concept developed | TRL 3 |
| 4 | Capability to produce in lab environment | TRL 4 |
| 5 | Capability to produce prototype components in production-relevant environment | TRL 5 |
| 6 | Capability to produce prototype system in production-relevant environment | TRL 6 |
| 7 | Capability to produce systems in production-representative environment | TRL 7 |
| 8 | Pilot line capability demonstrated; ready for LRIP | TRL 8 |
| 9 | Low-rate production demonstrated; capability in place for full-rate production | TRL 8-9 |
| 10 | Full-rate production demonstrated; lean production practices in place | TRL 9 |

### 3.2 The TRL-MRL Gap Problem

The TRL-MRL gap is the single most documented risk factor in defense and aerospace acquisition:
- A technology may reach TRL 7 while manufacturing maturity is still at MRL 4-5
- This gap is a primary source of acquisition program cost overruns and schedule delays
- The Government Accountability Office (GAO) has repeatedly cited TRL-MRL misalignment as a root cause of major program failures (e.g., F-35 Joint Strike Fighter, Future Combat Systems)
- **Implication for PrismOS**: The TRL-MRL delta is a quantifiable risk signal. If `trl` is 7 but `mrl` is 4, the 3-level gap should automatically flag a risk in Technical Feasibility (TF) scoring.

### 3.3 Integration Readiness Levels (IRL 1-9)

IRL measures the maturity of integrating one technology with another within a system:

| IRL | Definition |
|-----|-----------|
| 1 | Interface between technologies identified |
| 2 | Some specificity to characterize interaction between technologies |
| 3 | Compatibility verified through analysis or experiment |
| 4 | Sufficient detail in interface to allow integration |
| 5 | Integration partially demonstrated |
| 6 | Integration fully demonstrated |
| 7 | Integration tested at system level in relevant environment |
| 8 | Integration qualified in operational environment |
| 9 | Integration proven through successful mission operations |

### 3.4 System Readiness Level (SRL)

Sauser et al. (2008) proposed SRL = f(TRL, IRL) -- a composite metric that considers both maturity of individual technologies and their integration maturity, computed as a matrix product across all technology-to-technology integration pairs. This is relevant for PrismOS portfolios containing interdependent technology-development-track projects.

### 3.5 DoD Milestone Requirements

| Milestone | Minimum TRL | Minimum MRL | Decision |
|-----------|-------------|-------------|----------|
| Milestone A | TRL 3-4 | MRL 3-4 | Entry to Technology Maturation & Risk Reduction |
| Milestone B | TRL 6 | MRL 6 | Entry to Engineering & Manufacturing Development |
| Milestone C | TRL 7+ | MRL 8+ | Entry to Production & Deployment |

---

## 4. Software Readiness Levels (SRL)

Standard TRL was designed for hardware. Software presents unique challenges: no physical "breadboard," rapid iteration cycles, blurred prototype-to-production boundaries, and complex dependency trees.

### 4.1 NASA Software TRL Adaptation (NPR 7150.2)

| TRL | Hardware Equivalent | Software Adaptation |
|-----|-------------------|-------------------|
| 1 | Basic principles observed | Basic scientific algorithms identified; mathematical formulation |
| 2 | Concept formulated | Software concept/architecture defined; requirements identified |
| 3 | Proof of concept | Critical software functions demonstrated analytically or with representative data |
| 4 | Lab validation | Software modules validated with synthetic/simulated data |
| 5 | Relevant environment | Software validated with realistic data in simulated environment |
| 6 | Prototype in relevant env | Software demonstrated in relevant end-to-end environment |
| 7 | Operational env demo | Software demonstrated in operational environment (beta release) |
| 8 | Qualified through test | Software fully integrated, tested, qualified for operations |
| 9 | Proven in operations | Software deployed and proven in sustained operational use |

### 4.2 Software-Specific Challenges

1. **Rapid iteration**: Software can cycle from TRL 3 to TRL 7 in weeks; TRL was designed for multi-year hardware programs.
2. **No "breadboard" equivalent**: The lab-to-relevant-to-operational environment axis does not map cleanly.
3. **Integration complexity**: Modern software depends on complex dependency trees; a component at TRL 8 can regress when a dependency changes.
4. **Agile incompatibility**: TRL's sequential progression conflicts with iterative/agile development where features at different TRLs coexist within the same product.
5. **Open-source ambiguity**: An open-source library may be at TRL 9 for one use case but TRL 3 for another.

### 4.3 Alternative Maturity Models for Software

- **CMMI (Capability Maturity Model Integration)**: Assesses organizational/process maturity rather than artifact maturity. Levels 1-5 (Initial, Managed, Defined, Quantitatively Managed, Optimizing).
- **ISO/IEC 33001 (SPICE)**: Process assessment framework for software.
- **Technology Readiness for Machine Learning (TRML)**: Emerging framework specifically for ML model maturity, addressing data quality, model validation, and deployment readiness as separate dimensions.

### 4.4 PrismOS Implication

PrismOS serves both hardware and software NPD. The `trl` field uses the generic 1-9 scale, but UI labels and tooltip descriptions should display parallel hardware/software TRL definitions contextually based on `trackType` (commercial vs. technology-development) and project domain. The methodology hub should present both definition sets side by side.

---

## 5. TRL-to-Stage-Gate Mapping

A critical contribution of this report is establishing the correspondence between TRL levels and Cooper's Stage-Gate process. This mapping enables PrismOS to automatically validate that a project's claimed TRL is consistent with its current gate position.

### 5.1 TRL-to-Cooper-Gate Correspondence

| TRL Range | Stage-Gate Phase | Gate | Key Activities | ECV Formula |
|-----------|-----------------|------|----------------|-------------|
| TRL 1-2 | Discovery / Ideation | Pre-Gate 1 | Basic research, concept identification, opportunity recognition | N/A (scorecard only) |
| TRL 2-3 | Stage 1: Scoping | Gate 1 --> Gate 2 | Desktop research, market sizing, technical feasibility sketch | Gate 1: too early |
| TRL 3-4 | Stage 2: Build Business Case | Gate 2 --> Gate 3 | VoC research, proof of concept, detailed business case | Gate 2: `ECV = S*Ps*Pf - C*Pt*Pf - V*Pd*Pf - D*Pf - F` |
| TRL 4-6 | Stage 3: Development | Gate 3 --> Gate 4 | Full development, prototype builds, breadboard/relevant env testing | Gate 3: `ECV = S*Ps - C*Pt - V*Pd - D` |
| TRL 6-7 | Stage 4: Testing & Validation | Gate 4 --> Gate 5 | Operational environment demo, beta testing, field trials | Gate 4: `ECV = S*Pc*Pv - C*Pv - V` |
| TRL 7-8 | Stage 5: Launch | Gate 5 --> PLR | Qualification, production ramp, market launch | Gate 5: `ECV = S*Pc - C` |
| TRL 9 | Post-Launch Review | PLR | Sustained operations, value realization tracking | Actual vs. projected |

### 5.2 Technology Development Track Mapping

Cooper's Technology Development (TD) track, designed for platform technologies that are not yet tied to a specific product, maps especially well to TRL:

| TD Stage | TRL Range | Purpose |
|----------|-----------|---------|
| TD Stage 1: Research & Scoping | TRL 1-3 | Basic research, proof-of-concept experiments |
| TD Stage 2: Feasibility & Risk Reduction | TRL 3-5 | Laboratory validation, relevant-environment testing |
| TD Stage 3: Technology Maturation | TRL 5-7 | Prototype demonstration, operational environment |
| Transfer to Commercial NPD | TRL 6-7 | Technology enters Stage 2 or Stage 3 of commercial pipeline |

### 5.3 Consistency Validation Rules

PrismOS can implement automatic consistency checks:

| Rule | Condition | Severity |
|------|-----------|----------|
| TRL too low for gate | Project at Gate 3+ but TRL < 4 | Warning |
| TRL too high for gate | Project at Gate 1 but TRL > 3 | Info (may indicate gate skip) |
| TRL-MRL gap | `trl - mrl >= 3` | Risk flag on Technical Feasibility |
| TRL regression | TRL decreased from previous assessment | Warning (may indicate scope change) |
| TRL stagnation | TRL unchanged for > 2 gate reviews | Info (may indicate technology stall) |

---

## 6. Academic Criticism of TRL

TRL is widely used but not without significant criticism in the academic literature. PrismOS should present TRL as a useful but imperfect metric.

### 6.1 Inter-Rater Reliability

**Olechowski, Eppinger, and Joglekar (2020)** conducted the most rigorous study of TRL's psychometric properties in "Technology readiness levels: Shortcomings and improvement opportunities" (Research Policy):
- Different evaluators assessing the same technology frequently disagree by 1-2 TRL levels
- The NASA TRL Calculator (yes/no questions) reduces but does not eliminate disagreement
- Agreement is worst in the middle ranges (TRL 3-6) where definitions are most ambiguous
- **Key quote**: "TRL suffers from construct validity issues: the single-dimension scale conflates technology performance, manufacturing readiness, and system integration into one number"

### 6.2 Linear Progression Assumption

- TRL assumes technologies mature sequentially from 1 to 9. In practice, technologies can skip levels, regress (e.g., a TRL 7 component that fails qualification drops to TRL 5), or develop non-linearly.
- Software development is inherently iterative; applying a linear maturity scale to agile workflows creates artificial friction.
- Breakthrough innovations may jump from TRL 2 to TRL 6 when a novel material or algorithm suddenly enables a viable prototype.

### 6.3 Single-Dimension Limitation

- TRL collapses multiple maturity dimensions (performance, reliability, manufacturability, integration, cost) into a single integer.
- This is why DoD developed MRL and IRL as companion scales, and why researchers have proposed multi-dimensional alternatives.
- Sauser et al.'s System Readiness Level (SRL) is one attempt to address this, but adds complexity.

### 6.4 Context Dependency

- A technology's TRL is meaningless without specifying the application context. A lithium-ion battery is TRL 9 for consumer electronics but may be TRL 4 for deep-space missions.
- This creates problems for portfolio-level aggregation: averaging TRL across projects in different domains is not meaningful.

### 6.5 Gaming and Bias

- Researchers and project teams have incentives to overstate TRL to maintain funding or pass gate reviews.
- Independent TRL assessments (as mandated by DoD's Technology Readiness Assessment process) mitigate this but are resource-intensive.
- PrismOS should encourage independent TRL assessment by supporting multi-rater TRL input (similar to AI-PRISM's group scoring).

### 6.6 Recommendations from the Literature

| Issue | Proposed Solution | Applicability to PrismOS |
|-------|-------------------|-------------------------|
| Inter-rater disagreement | Structured rubrics with concrete evidence requirements | TRL assessment questionnaire in methodology hub |
| Single-dimension | Multi-scale assessment (TRL + MRL + IRL) | Optional companion scales in project detail |
| Linear assumption | Allow non-sequential TRL entries; track history | TRL history timeline on project detail page |
| Context dependency | TRL always paired with application context | TRL field paired with domain/context selector |
| Gaming | Independent assessment, multi-rater | Group TRL assessment (parallel to AI-PRISM group scoring) |

---

## 7. Industry-Specific TRL Usage

### 7.1 Aerospace and Defense

Aerospace and defense are the native domains for TRL. Usage is mature and institutionalized:
- NASA: Mandatory for all technology programs. TRL Calculator tool. Independent TRL assessments at major program milestones.
- DoD: Mandatory at Milestones A, B, C via DoD 5000.02. Technology Readiness Assessments (TRA) conducted by independent review teams.
- ESA (European Space Agency): Uses ISO 16290:2013 TRL definitions. TRL 5+ required for flight hardware selection.
- DARPA: Typically sponsors TRL 1-5 programs; transition to military services at TRL 6+.

### 7.2 Pharmaceutical and Biotech

Pharma has adapted TRL to map onto the drug development pipeline:

| TRL | Pharma Equivalent | Stage |
|-----|-------------------|-------|
| 1-2 | Target identification and validation | Discovery |
| 3 | Hit-to-lead, lead optimization | Preclinical |
| 4 | IND-enabling studies | Preclinical |
| 5 | Phase I clinical trials | Clinical |
| 6 | Phase II clinical trials | Clinical |
| 7 | Phase III clinical trials | Clinical |
| 8 | NDA/BLA submission and review | Regulatory |
| 9 | Approved and on market | Commercial |

Notable differences from hardware TRL:
- Pharma TRL progression takes 10-15 years on average
- Regulatory gates (IND, NDA) are formal external checkpoints with no hardware analog
- Failure rates are extremely high (>90% attrition from TRL 3 to TRL 9)
- The EU Horizon Europe Health Cluster explicitly maps TRL onto clinical trial phases

### 7.3 Materials Science

Materials development has unique TRL challenges, particularly relevant given John's polymer chemistry background:

| TRL | Materials Context |
|-----|------------------|
| 1-2 | New material composition hypothesized; literature/computational screening |
| 3 | Lab-scale synthesis and characterization; key properties measured |
| 4 | Material produced in sufficient quantity for component testing |
| 5 | Material tested in application-relevant conditions (temperature, stress, chemical environment) |
| 6 | Material incorporated into prototype component/system and tested |
| 7 | Material demonstrated in operational prototype at or near production scale |
| 8 | Material qualified for production; supplier qualifications complete |
| 9 | Material in sustained production use with established supply chain |

Key materials-specific issues:
- **Scale-up is the critical gap**: Lab synthesis (grams) vs. pilot plant (kilograms) vs. production (tonnes) involves fundamentally different processes. This is the MRL gap in its purest form.
- **Batch variability**: A material may meet specs at TRL 4 lab scale but fail at TRL 6 pilot scale due to batch-to-batch variation.
- **Qualification cycles**: Aerospace and automotive material qualification can take 2-5 years after the material itself reaches TRL 7, creating a qualification readiness dimension not captured by TRL alone.

### 7.4 Software and Digital Products

As detailed in Section 4, software TRL requires significant adaptation. Many software organizations have abandoned TRL in favor of:
- **Product maturity stages**: Alpha, Beta, GA, Stable, LTS
- **Feature flags and progressive rollouts**: Maturity managed at the feature level, not the product level
- **Continuous deployment**: The distinction between "qualified" (TRL 8) and "operational" (TRL 9) collapses when deploying multiple times per day

### 7.5 Energy and Clean Technology

The US Department of Energy (DOE) uses TRL extensively for clean energy technology assessment:
- Advanced Research Projects Agency-Energy (ARPA-E) targets TRL 1-4
- DOE Technology Commercialization Fund targets TRL 4-7
- Loan Programs Office targets TRL 7-9
- The "valley of death" at TRL 4-6 is especially pronounced in energy, where pilot plant costs can be $50-500M

---

## 8. TRL Interaction with PRISM Scoring in PrismOS

### 8.1 TRL as Input to Technical Feasibility (TF)

The PRISM scoring model has three Technical Feasibility sub-factors:
- **TF1**: Small technology gap (weight 4.0)
- **TF2**: Proof of concept exists (weight 3.0)
- **TF3**: Resources available (weight 3.0)

TRL provides objective evidence for TF1 and TF2:

| TRL | TF1 Guidance | TF2 Guidance |
|-----|-------------|-------------|
| 1-2 | Large technology gap; TF1 score likely 1-3 | No proof of concept; TF2 score 1-2 |
| 3-4 | Moderate gap; analytical/lab proof exists; TF1 score likely 4-6 | Lab proof of concept; TF2 score 4-6 |
| 5-6 | Small gap; validated in relevant environment; TF1 score likely 7-8 | Strong proof of concept; TF2 score 7-8 |
| 7-9 | Minimal/no gap; demonstrated in operational environment; TF1 score 9-10 | Proven; TF2 score 9-10 |

PrismOS can display TRL-based guidance alongside the TF sub-factor scoring buttons, helping evaluators anchor their scores to objective evidence rather than subjective impressions.

### 8.2 TRL as Input to ECV Probability Estimates

TRL can inform the probability inputs to ECV calculations:
- **Pt (probability of technical success)**: Higher TRL correlates with higher Pt. A project at TRL 7 has demonstrably lower technical risk than one at TRL 3.
- **Pd (probability of development completion)**: Related to the TRL-MRL gap. High TRL but low MRL suggests development risk.

PrismOS could display suggested Pt ranges based on TRL:

| TRL | Suggested Pt Range | Rationale |
|-----|-------------------|-----------|
| 1-2 | 0.10-0.30 | Basic research; high technical uncertainty |
| 3-4 | 0.30-0.50 | Proof of concept; significant work remaining |
| 5-6 | 0.50-0.70 | Validated in relevant environment; manageable risk |
| 7-8 | 0.70-0.90 | Demonstrated/qualified; low technical risk |
| 9 | 0.90-0.99 | Proven in operations; minimal technical risk |

These are suggestions, not constraints -- the evaluator always has final judgment.

### 8.3 TRL in Portfolio Analytics

At the portfolio level, TRL distribution provides strategic intelligence:
- **Pipeline balance**: A healthy portfolio should have projects distributed across TRL ranges, not clustered at TRL 1-3 (all basic research) or TRL 7-9 (all incremental improvement).
- **Resource allocation**: High-TRL projects need different resources (manufacturing engineers, regulatory experts) than low-TRL projects (research scientists, lab equipment).
- **Strategic buckets**: TRL distribution should align with strategic bucket targets (e.g., the "30% breakthrough" bucket should contain TRL 1-4 projects).

### 8.4 TRL Progression as a Gate Deliverable

Cooper's Stage-Gate requires evidence-based gate deliverables. TRL advancement is ideal evidence:
- Gate 2 (entry to Business Case): Minimum TRL 3 (proof of concept demonstrated)
- Gate 3 (entry to Development): Minimum TRL 4 (lab validation complete)
- Gate 4 (entry to Testing): Minimum TRL 6 (prototype in relevant environment)
- Gate 5 (entry to Launch): Minimum TRL 7+ (operational environment demo complete)

PrismOS can enforce or recommend these as gate readiness criteria.

---

## 9. PrismOS Implementation Recommendations

### 9.1 Phase 4: Foundation (Recommended)

**Data model changes:**
- `trl` field already exists on `Project` as integer 1-9 -- no change needed
- Add optional `mrl` field (integer 1-10) for hardware/materials projects
- Add optional `irl` field (integer 1-9) for system integration projects
- Add `trlHistory` array: `{ date: string, trl: number, assessedBy: string, notes: string }[]`
- Add `trlDomain` field: `'hardware' | 'software' | 'materials' | 'pharma' | 'energy' | 'other'` to control which TRL definition set is displayed

**UI components:**
- TRL badge on project cards (color-coded: red 1-3, amber 4-6, green 7-9)
- TRL progression timeline on project detail page (sparkline or stepper showing TRL over time)
- TRL-aware tooltips on Technical Feasibility scoring buttons (show TRL-based guidance per Section 8.1)
- Hardware/software TRL definition toggle in methodology hub

**Validation rules:**
- Implement TRL-to-gate consistency checks (Section 5.3) as soft warnings, not hard blocks
- Display TRL-MRL gap warning when `trl - mrl >= 3`
- Track TRL regression and stagnation

### 9.2 Phase 4-5: Analytical Integration

**PRISM scoring integration:**
- Display TRL-based guidance alongside TF1 and TF2 sub-factor inputs
- In AI-PRISM mode, include TRL in the prompt context so the LLM can calibrate Technical Feasibility scores
- Add TRL as context in the PRISM prompt generator output

**ECV integration:**
- Display suggested Pt ranges based on TRL (Section 8.2) as a reference panel in financial modeling
- In Monte Carlo simulation, allow TRL to influence the default distribution shape for Pt

**Portfolio analytics:**
- TRL distribution histogram on portfolio dashboard
- TRL vs. Gate scatter plot (flag inconsistencies)
- TRL-MRL gap chart for hardware portfolios
- Strategic bucket analysis with TRL overlay

### 9.3 Phase 5+: Advanced Features

**EU funding eligibility indicator:**
- Based on project TRL and target funding instrument, show eligibility status for Horizon Europe calls
- Map TRL entry/exit requirements from Section 2.1

**Multi-rater TRL assessment:**
- Group TRL assessment mode (analogous to AI-PRISM group scoring)
- Calculate inter-rater agreement statistics
- Flag assessments with > 2 TRL level disagreement

**Technology Development track automation:**
- Auto-suggest gate readiness based on TRL for TD track projects
- Auto-populate TRL when TD project transfers to commercial NPD pipeline

**SRL computation:**
- For portfolios with interdependent technology projects, compute System Readiness Level using TRL x IRL matrix per Sauser et al.

---

## Related Reports

- [03 -- Stage-Gate Process](03-stage-gate-process.md) -- TRL-to-gate mapping builds on the Stage-Gate architecture defined here; the Technology Development track is especially relevant
- [12 -- Framework Gap Analysis](12-framework-gap-analysis.md) -- TRL/MRL were identified as missing frameworks in the original gap analysis
- [19 -- Cooper Publications 2024-2026](19-cooper-publications-2024-2026.md) -- Cooper's Stage-Gate Agentic vision includes AI-driven TRL assessment as a future capability
- [24 -- ESG/Sustainability Scoring](24-esg-sustainability-scoring.md) -- EU's "double materiality" concept connects TRL assessment with sustainability readiness; Eco-Stage-Gate adds environmental criteria at each gate where TRL is assessed

---

## References

1. Mankins, J.C. (1995). "Technology Readiness Levels: A White Paper." NASA Office of Space Access and Technology.
2. NASA (2017). *NASA Systems Engineering Handbook* (SP-2016-6105 Rev2). NASA Office of the Chief Technologist.
3. DoD (2011). *Manufacturing Readiness Level (MRL) Deskbook*. OSD Manufacturing Technology.
4. Sauser, B., Verma, D., Ramirez-Marquez, J., & Gove, R. (2006). "From TRL to SRL: The Concept of Systems Readiness Levels." *Conference on Systems Engineering Research*.
5. Olechowski, A., Eppinger, S.D., & Joglekar, N. (2020). "Technology readiness levels: Shortcomings and improvement opportunities." *Research Policy*, 49(3).
6. ISO 16290:2013. "Space systems -- Definition of the Technology Readiness Levels (TRLs) and their criteria of assessment."
7. European Commission (2021). *Horizon Europe Programme Guide*. Directorate-General for Research and Innovation.
8. Kujala, S. & Kauppinen, M. (2004). "Identifying and selecting users for user-centered design." *NordiCHI*.
9. NASA NPR 7150.2. *Software Engineering Requirements*. National Aeronautics and Space Administration.
10. Cooper, R.G. (2017). *Winning at New Products: Creating Value Through Innovation* (5th ed.). Basic Books.
