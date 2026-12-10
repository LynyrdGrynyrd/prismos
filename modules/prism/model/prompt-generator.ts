/**
 * Structured AI prompt generation for PrismOS.
 *
 * These prompts are copy-to-clipboard strings that users paste into Claude,
 * ChatGPT, Gemini, or any LLM. No API key is required — this is the v1
 * "prompt-only" AI integration approach.
 *
 * @see Cooper, R.G. (2025). "AI-PRISM: Using AI to Score New-Product Projects." PDMA kHUB.
 * @see docs/research/05-ai-in-npd.md — RAPID 4-stage process; 10-run protocol; SPARK scorecard.
 * @see docs/plans/spec.md §4 — AI integration is prompt-only for v1 (no BYOK in this release).
 */

import { PRISM_CRITERIA, PRISM_GATE_CUTOFF } from './prism-criteria';
import type { PrismProject } from '@/modules/projects/model';
import { currentEvaluation, isActiveProject, isPrismComplete } from '@/modules/projects/model';
import type { PrismEvaluationModel } from '@/modules/projects/model';

// ---------------------------------------------------------------------------
// Ps disclaimer — required near any Ps output (CLAUDE.md mandate)
// ---------------------------------------------------------------------------

export const PS_DISCLAIMER =
  'Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.';

/** The name for Ps read off a PRISM score, so it never reads as the ECV's Ps (Pc × Pt). */
export const PS_PRISM_LABEL = 'Ps (PRISM estimate)';

// ---------------------------------------------------------------------------
// Gate deliverables reference
// ---------------------------------------------------------------------------

const GATE_DELIVERABLES: Record<number, string[]> = {
  1: [
    'Initial market/technical assessment',
    'Alignment with strategic objectives',
    'Preliminary resource estimate',
    'Go/Kill/Hold/Recycle decision',
  ],
  2: [
    'Voice-of-Customer (VoC) research completed',
    'Competitive analysis documented',
    'Preliminary business case with ECV estimate',
    'Technical feasibility assessment',
    'Project plan and resource plan',
  ],
  3: [
    'Full business case with financial model (ECV, Ps, PV)',
    'Detailed market research (VoC, segmentation, positioning)',
    'Validated technical plan (proof-of-concept or prototype)',
    'Operations/manufacturing plan',
    'Risk assessment with mitigation plans',
    'Launch plan outline',
  ],
  4: [
    'Product development complete (beta or pre-production)',
    'Test/validation plan results',
    'Operations ready for launch',
    'Marketing launch plan finalized',
    'Customer beta feedback documented',
    'Updated financial projections',
  ],
  5: [
    'Validation/testing complete (all must-meet criteria satisfied)',
    'Launch plan finalized with budget approved',
    'Sales force and distribution channel ready',
    'Post-launch review plan in place',
    'Final go/no-go on commercialization',
  ],
};

const GATE_KEY_QUESTIONS: Record<number, string[]> = {
  1: [
    'Does this project align with the portfolio strategy?',
    'Is there a real customer problem worth solving?',
    'Does the concept appear technically feasible at high level?',
    'Is further investment (Stage 1 Scoping) justified?',
  ],
  2: [
    'Is the market attractiveness confirmed by VoC research?',
    'Is the product concept well-defined and differentiated?',
    'Does the business case show positive ECV?',
    'Are technical risks understood and manageable?',
    'Is the team and resource plan realistic?',
  ],
  3: [
    'Is the business case compelling and financially robust?',
    'Does the product concept deliver clear product advantage?',
    'Are technical risks resolved to an acceptable level?',
    'Is the launch plan realistic and resourced?',
    `Is the PRISM score at or above ${PRISM_GATE_CUTOFF}?`,
  ],
  4: [
    'Does the developed product meet the product definition from Gate 3?',
    'Do test results confirm technical and market assumptions?',
    'Is manufacturing/operations ready for commercial launch?',
    'Is the financial projection still positive post-development?',
    'Is the launch plan fully resourced and ready to execute?',
  ],
  5: [
    'Have all must-meet criteria been satisfied without exception?',
    'Does market testing confirm commercial viability?',
    'Is the organization fully prepared for launch?',
    'Are post-launch review metrics and triggers defined?',
    'Is the financial ROI still acceptable given current information?',
  ],
};

// ---------------------------------------------------------------------------
// Helper: format project context block
// ---------------------------------------------------------------------------

/**
 * The project as a prompt sees it. For AI scoring (`forAiScoring`) it leaves out the
 * team's own judgments, Pc, Pt and the PRISM score and Ps, so the AI scores on its own
 * and the AI jury compares two independent views (roadmap P-03).
 */
function formatProjectContext(project: PrismProject, { forAiScoring = false } = {}): string {
  const f = project.financials;
  const latestEval = currentEvaluation(project);

  const financialBlock = [
    f.ecv === null ? '  - ECV: N/A (Gate 1, scorecard only)' : `  - ECV: $${f.ecv.toLocaleString()}`,
    `  - Present Value (S): $${f.pv.toLocaleString()}`,
    `  - Development Cost (D): $${f.devCost.toLocaleString()}`,
    `  - Commercialization Cost (C): $${f.commercializationCost.toLocaleString()}`,
    `  - Resources Remaining: $${f.resourcesRemaining.toLocaleString()} (${f.resourcesRemainingUnit})`,
    f.productivityIndex !== undefined
      ? `  - Productivity Index (PI): ${f.productivityIndex.toFixed(2)}`
      : null,
    forAiScoring ? null : `  - Pc (commercial success probability): ${(f.probabilityCommercialSuccess * 100).toFixed(1)}%`,
    !forAiScoring && f.probabilityTechnicalSuccess !== undefined
      ? `  - Pt (technical success probability): ${(f.probabilityTechnicalSuccess * 100).toFixed(1)}%`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const latestCalc = latestEval?.calculations;
  const prismBlock =
    latestEval && latestCalc
      ? [
          isPrismComplete(latestCalc)
            ? `  - PRISM Total Score: ${latestCalc.totalScore.toFixed(1)} / 100\n  - Ps (overall success probability): ${latestCalc.ps.toFixed(1)}%`
            : `  - PRISM: ${latestCalc.scoredCriteria} of 7 criteria scored, so no total score or Ps yet`,
          `  - Evaluation name: "${latestEval.name}"`,
          `  - Scored: ${latestEval.updatedAt.slice(0, 10)}`,
        ].join('\n')
      : '  - No PRISM evaluation on record yet.';

  const canvas = project.canvas;
  const canvasBlock = canvas
    ? [
        canvas.productDescription
          ? `  - Product Description: ${canvas.productDescription}`
          : null,
        canvas.targetMarket ? `  - Target Market: ${canvas.targetMarket}` : null,
        canvas.valueProposition
          ? `  - Value Proposition: ${canvas.valueProposition}`
          : null,
        canvas.technicalApproach
          ? `  - Technical Approach: ${canvas.technicalApproach}`
          : null,
        canvas.competitiveLandscape
          ? `  - Competitive Landscape: ${canvas.competitiveLandscape}`
          : null,
      ]
        .filter(Boolean)
        .join('\n')
    : null;

  return `
PROJECT CONTEXT
===============
Name: ${project.name}
Description: ${project.description}
Stage: ${project.stage}
Gate Number: ${project.gateNumber}
Innovation Type: ${project.innovationType}
Process Variant: ${project.processVariant}
Track Type: ${project.trackType}
Status: ${project.status}
TRL: ${project.trl} / 9
Project Lead: ${project.lead}
Sponsor: ${project.sponsor}
Tags: ${project.tags.join(', ') || 'none'}
${project.vocEvidenceNotes ? `VoC Evidence: ${project.vocEvidenceNotes}` : ''}
${canvasBlock ? `\nProject Canvas\n--------------\n${canvasBlock}` : ''}

Financial Model
---------------
${financialBlock}
${forAiScoring ? '' : `\nCurrent PRISM Score\n-------------------\n${prismBlock}`}
`.trim();
}

// ---------------------------------------------------------------------------
// Helper: format PRISM criteria reference block
// ---------------------------------------------------------------------------

function formatPrismCriteriaReference(): string {
  const lines: string[] = [
    'PRISM CRITERIA REFERENCE (Cooper, 2025)',
    '=======================================',
    'Score each criterion 0–10. The total weighted score (0–100) maps to Ps via Cooper\'s',
    'calibrated lookup model.',
    '',
    'Criterion weights: PA(2.8) + MA(1.8) + LMS(1.4) + LTS(1.4) + CNL(1.4) + TF(0.8) + EF(0.4) = 10.0',
    '',
  ];

  for (const criterion of PRISM_CRITERIA) {
    lines.push(
      `[${criterion.id}] ${criterion.name} — weight: ${criterion.weight} (${(criterion.weight * 10).toFixed(0)}% of total)`
    );
    lines.push(`  Sub-factors (score each 0–10):`);
    for (const sf of criterion.subFactors) {
      lines.push(`    • ${sf.id}: ${sf.name} (weight ${sf.weight})`);
      lines.push(`        Low (1–3): ${sf.lowGuidance}`);
      lines.push(`        High (8–10): ${sf.highGuidance}`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Helper: format existing evaluation scores for comparison
// ---------------------------------------------------------------------------

function formatExistingEvaluation(evaluation: PrismEvaluationModel): string {
  const lines: string[] = [
    `EXISTING EVALUATION FOR COMPARISON: "${evaluation.name}"`,
    '='.repeat(60),
    ...(isPrismComplete(evaluation.calculations)
      ? [
          `Total Score: ${evaluation.calculations.totalScore.toFixed(1)} / 100`,
          `Ps: ${evaluation.calculations.ps.toFixed(1)}% (${PS_DISCLAIMER})`,
        ]
      : [`${evaluation.calculations.scoredCriteria} of 7 criteria scored, so no total score or Ps yet`]),
    '',
    'Per-Criterion Scores (0–10):',
  ];

  for (const [criterionId, score] of Object.entries(evaluation.calculations.mainScores)) {
    const criterion = PRISM_CRITERIA.find((c) => c.id === criterionId);
    const name = criterion ? criterion.name : criterionId;
    lines.push(`  ${criterionId} ${name}: ${score.toFixed(1)}`);
  }

  if (evaluation.calculations.groupStats?.debateZones?.length) {
    lines.push('');
    lines.push(
      `Debate Zones (σ > 1.5): ${evaluation.calculations.groupStats.debateZones.join(', ')}`
    );
  }

  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// 1. generatePrismPrompt
// ---------------------------------------------------------------------------

/**
 * Generates a structured PRISM scoring prompt for any LLM.
 *
 * Follows Cooper's AI-PRISM methodology: the AI conducts independent research
 * beyond the project description and scores each of the 7 PRISM criteria.
 * Implements Cooper's recommendation for independent online research.
 *
 * @see Cooper, R.G. (2025). "AI-PRISM: Using AI to Score New-Product Projects." PDMA kHUB.
 * @see docs/research/05-ai-in-npd.md — 10-run reliability method.
 */
export function generatePrismPrompt(
  project: PrismProject,
  evaluation?: PrismEvaluationModel
): string {
  const criteriaRef = formatPrismCriteriaReference();
  const projectCtx = formatProjectContext(project, { forAiScoring: true });
  const existingSection = evaluation ? `\n${formatExistingEvaluation(evaluation)}\n` : '';

  return `You are an NPD portfolio analyst and product innovation expert applying Cooper's PRISM framework (Product Risk and Innovation Success Model, Cooper 2025). Your task is to independently score the following new-product project on all 7 PRISM criteria.

IMPORTANT: Do not limit your analysis to the information provided below. Conduct independent research on:
- The target market: size, growth trends, competitive landscape, customer pain points
- The technology domain: feasibility, maturity, IP landscape
- The company/team capabilities relative to what this project requires
- Relevant regulatory or macro-trend factors

Apply Cooper's PRISM framework rigorously as an objective outside evaluator, not as a promoter of the project.

${projectCtx}

${existingSection}
${criteriaRef}

SCORING INSTRUCTIONS
====================
For each of the 7 PRISM criteria:
1. Score the criterion 0–10 using the sub-factor guidance above
2. Provide a 2–4 sentence rationale citing specific evidence from your research
3. Note any key uncertainties that affect your confidence in the score

REQUIRED OUTPUT FORMAT
======================
Provide your response in this exact structure:

## PRISM Scoring: ${project.name}

### Criterion Scores

**[PA] Product Advantage (weight 2.8)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[MA] Market Attractiveness (weight 1.8)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[LMS] Leverages Marketing Strengths (weight 1.4)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[LTS] Leverages Technological Strengths (weight 1.4)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[CNL] Customer Need Level (weight 1.4)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[TF] Technical Feasibility (weight 0.8)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

**[EF] Environmental Factors (weight 0.4)**
Score: [0–10]
Rationale: [2–4 sentences]
Key uncertainties: [any]

### Summary

Do not compute a total score or Ps: PrismOS computes both from your sub-factor scores. For reference, Cooper reports ${PRISM_GATE_CUTOFF} out of 100 as the cut-off typically used at gate meetings.

**Key Strengths:**
- [Bullet list of 2–4 strongest aspects of the project]

**Key Weaknesses / Risks:**
- [Bullet list of 2–4 areas that most threaten success]

**Recommended Gate Action:** [Go / Kill / Hold / Recycle] — with 1–2 sentence justification

---
Note: ${PS_DISCLAIMER}
This prompt was generated by PrismOS (open-source, MIT license) implementing Cooper's PRISM framework.
Methodology: Cooper, R.G. (2025). "Predicting New-Product Success." Research-Technology Management, 68(4).

JSON OUTPUT SCHEMA
==================
After your narrative response above, please also return your evaluation as JSON in this exact format:

\`\`\`json
{
  "scores": {
    "PA1": <0-10>,
    "PA2": <0-10>,
    "PA3": <0-10>,
    "MA1": <0-10>,
    "MA2": <0-10>,
    "MA3": <0-10>,
    "LMS1": <0-10>,
    "LMS2": <0-10>,
    "LMS3": <0-10>,
    "LTS1": <0-10>,
    "LTS2": <0-10>,
    "LTS3": <0-10>,
    "CNL1": <0-10>,
    "CNL2": <0-10>,
    "CNL3": <0-10>,
    "TF1": <0-10>,
    "TF2": <0-10>,
    "TF3": <0-10>,
    "EF1": <0-10>,
    "EF2": <0-10>
  },
  "reasoning": {
    "PA1": "explanation...",
    "PA2": "explanation...",
    "PA3": "explanation...",
    "MA1": "explanation...",
    "MA2": "explanation...",
    "MA3": "explanation...",
    "LMS1": "explanation...",
    "LMS2": "explanation...",
    "LMS3": "explanation...",
    "LTS1": "explanation...",
    "LTS2": "explanation...",
    "LTS3": "explanation...",
    "CNL1": "explanation...",
    "CNL2": "explanation...",
    "CNL3": "explanation...",
    "TF1": "explanation...",
    "TF2": "explanation...",
    "TF3": "explanation...",
    "EF1": "explanation...",
    "EF2": "explanation..."
  }
}
\`\`\``;
}

// ---------------------------------------------------------------------------
// 2. generatePortfolioAnalysisPrompt
// ---------------------------------------------------------------------------

/**
 * Generates a portfolio-level analysis prompt for any LLM.
 *
 * Asks the AI to evaluate the full portfolio: strategic balance, resource allocation,
 * kill candidates, and gaps — using Cooper's portfolio management frameworks.
 *
 * @see Cooper, R.G. (2024). Portfolio Management for New Products. Strategic Buckets method.
 * @see docs/research/04-portfolio-management.md
 */
export function generatePortfolioAnalysisPrompt(projects: PrismProject[]): string {
  const projectRows = projects
    .map((p) => {
      const calc = currentEvaluation(p)?.calculations;
      const prismScore = !calc ? 'N/A' : calc.totalScore === null ? `${calc.scoredCriteria} of 7 scored` : calc.totalScore.toFixed(1);
      const ps = calc?.ps == null ? 'N/A' : `${calc.ps.toFixed(1)}%`;
      const ecv = p.financials.ecv === null ? 'N/A' : `$${p.financials.ecv.toLocaleString()}`;
      const pi =
        p.financials.productivityIndex !== undefined
          ? p.financials.productivityIndex.toFixed(2)
          : 'N/A';

      return `| ${p.name} | ${p.stage} | ${p.gateNumber} | ${p.innovationType} | ${prismScore} | ${ps} | ${ecv} | ${pi} | ${p.status} |`;
    })
    .join('\n');

  const innovationTypeCounts = projects.reduce<Record<string, number>>((acc, p) => {
    acc[p.innovationType] = (acc[p.innovationType] ?? 0) + 1;
    return acc;
  }, {});

  const stageCounts = projects.reduce<Record<string, number>>((acc, p) => {
    acc[p.stage] = (acc[p.stage] ?? 0) + 1;
    return acc;
  }, {});

  const activeProjects = projects.filter(isActiveProject);
  const totalEcv = activeProjects.reduce((sum, p) => sum + (p.financials.ecv ?? 0), 0);

  return `You are an NPD portfolio analyst applying Cooper's portfolio management frameworks (Strategic Buckets, Productivity Index ranking, bubble chart analysis). Your task is to evaluate the following innovation portfolio and provide strategic recommendations.

PORTFOLIO OVERVIEW
==================
Total projects: ${projects.length}
Active projects: ${activeProjects.length}
Total active ECV: $${totalEcv.toLocaleString()}

Innovation Type Distribution:
${Object.entries(innovationTypeCounts)
  .map(([type, count]) => `  ${type}: ${count} (${((count / projects.length) * 100).toFixed(0)}%)`)
  .join('\n')}

Stage Distribution:
${Object.entries(stageCounts)
  .map(([stage, count]) => `  ${stage}: ${count}`)
  .join('\n')}

PROJECT SUMMARY TABLE
=====================
| Project Name | Stage | Gate | Innovation Type | PRISM Score | Ps | ECV | PI | Status |
|---|---|---|---|---|---|---|---|---|
${projectRows}

Note on PI (Productivity Index): PI = ECV / Resources Remaining. Higher PI = better return per dollar still to be invested. Cooper recommends ranking projects by PI to allocate constrained resources.

Note on Ps: ${PS_DISCLAIMER}

ANALYSIS INSTRUCTIONS
=====================
Please provide a comprehensive portfolio analysis covering:

1. **Strategic Balance Assessment**
   - Is the innovation type mix appropriate? (Cooper's benchmark: ~70% incremental, ~20% adjacent, ~10% transformational/radical)
   - Are there strategic gaps — innovation types or market segments not covered?
   - Does the portfolio align with a coherent growth strategy?

2. **Resource Allocation Analysis**
   - Which projects have the highest PI and should receive priority resources?
   - Are resources spread too thin across too many projects (pipeline gridlock)?
   - Cooper's rule: it is better to kill weak projects than to starve strong ones.

3. **Kill/Hold Candidates**
   - Which projects (if any) should be recommended for Kill or Hold based on PRISM score, ECV, PI, and strategic fit?
   - Apply Cooper's "gates with teeth" principle: a project that cannot justify continued investment should not receive it.

4. **Pipeline Balance**
   - Is the portfolio front-heavy (too many early-stage ideas) or launch-heavy (execution risk)?
   - Are there enough projects in mid-stage development to sustain the revenue pipeline?

5. **Strategic Gaps and Recommendations**
   - What types of projects are missing from the portfolio?
   - What are the top 3 strategic actions the portfolio team should take in the next 90 days?

REQUIRED OUTPUT FORMAT
======================

## Portfolio Analysis

### Strategic Balance
[Assessment]

### Priority Projects (by PI)
[Ranked list with brief justification]

### Kill/Hold Recommendations
[List with reasoning — or "None identified" if all projects appear justified]

### Pipeline Balance
[Assessment]

### Top 3 Strategic Recommendations
1. [Action — Owner — Timeline]
2. [Action — Owner — Timeline]
3. [Action — Owner — Timeline]

### Portfolio Health Summary
[2–3 sentence executive summary]

---
This prompt was generated by PrismOS (open-source, MIT license) implementing Cooper's portfolio management frameworks.
Methodology: Cooper, R.G. (2023). "Maximizing Productivity in Product Innovation." PDMA.`;
}

// ---------------------------------------------------------------------------
// 3. generateGateReviewPrompt
// ---------------------------------------------------------------------------

/**
 * Generates a gate review prompt for a specific gate number.
 *
 * Includes gate-specific deliverables, key questions, and requests a
 * Go/Kill/Hold/Recycle recommendation with reasoning.
 *
 * @see Cooper, R.G. (2021). "Unlocking Pipeline Gridlock." Innovation Management.
 * @see docs/research/03-stage-gate-process.md — gates with teeth 3-layer architecture.
 */
export function generateGateReviewPrompt(project: PrismProject, gateNumber: number): string {
  const deliverables = GATE_DELIVERABLES[gateNumber] ?? GATE_DELIVERABLES[3]!;
  const keyQuestions = GATE_KEY_QUESTIONS[gateNumber] ?? GATE_KEY_QUESTIONS[3]!;
  const projectCtx = formatProjectContext(project);

  const latestEval = currentEvaluation(project);
  const latestCalc = latestEval?.calculations;

  const prismScoreSection = latestEval && latestCalc
    ? `
PRISM EVALUATION ON FILE
========================
Evaluation: "${latestEval.name}"
${isPrismComplete(latestCalc) ? `Total PRISM Score: ${latestCalc.totalScore.toFixed(1)} / 100
Ps: ${latestCalc.ps.toFixed(1)}%
${PS_DISCLAIMER}` : `${latestCalc.scoredCriteria} of 7 criteria scored, so no total score or Ps yet`}

Per-Criterion Scores:
${PRISM_CRITERIA.map((c) => {
  const score = latestEval.calculations.mainScores[c.id];
  return `  ${c.id} ${c.name}: ${score !== undefined ? score.toFixed(1) : 'N/A'} / 10`;
}).join('\n')}
`.trim()
    : 'No PRISM evaluation on file for this project.';

  return `You are an experienced NPD gate reviewer applying Cooper's stage-gate process framework. Your role is to act as an objective gatekeeper — not a project advocate. Your task is to evaluate whether project "${project.name}" should pass Gate ${gateNumber}.

Cooper's gate philosophy: Gates should have teeth. A gate review is not a rubber stamp. Projects that cannot justify continued investment should be killed or recycled — freeing resources for stronger projects.

${projectCtx}

GATE ${gateNumber} REVIEW
${'='.repeat(`GATE ${gateNumber} REVIEW`.length)}

Expected Deliverables at Gate ${gateNumber}
-------------------------------------------
${deliverables.map((d, i) => `${i + 1}. ${d}`).join('\n')}

Key Gate ${gateNumber} Questions
---------------------------------
${keyQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

${prismScoreSection}

REVIEW INSTRUCTIONS
===================
Evaluate this project against Gate ${gateNumber} criteria. Consider:
1. Are the required deliverables complete and of sufficient quality?
2. Do the answers to the key gate questions support moving forward?
3. Does the PRISM score and Ps indicate an acceptable risk profile?
4. Is continued investment justified given ECV, PI, and strategic fit?
5. Are there must-meet criteria that are not satisfied (automatic Kill)?

Cooper's gate decision options:
- **Go**: Project passes all gate criteria; proceed to next stage with full resource commitment
- **Kill**: Project fails one or more must-meet criteria or cannot justify investment; stop now
- **Hold**: Project is not ready to proceed but circumstances may change; revisit in [timeframe]
- **Recycle**: Project needs additional work on specific deliverables before gate re-review

REQUIRED OUTPUT FORMAT
======================

## Gate ${gateNumber} Review: ${project.name}

### Deliverables Assessment
| Deliverable | Status | Notes |
|---|---|---|
${deliverables.map((d) => `| ${d} | [Complete/Incomplete/Unknown] | [observation] |`).join('\n')}

### Key Question Responses
${keyQuestions.map((q, i) => `**Q${i + 1}: ${q}**\n[Your assessment — 2–3 sentences]\n`).join('\n')}

### Must-Meet Criteria Check
[List any must-meet criteria that are NOT satisfied — automatic Kill triggers]
[If all must-meet criteria are satisfied, state: "All must-meet criteria appear satisfied."]

### Should-Meet Criteria Assessment
[Assess the should-meet criteria — items that strengthen the case but are not automatic kills]

### Financial Justification
[ECV, Ps, and PI assessment — is the return worth the remaining investment?]

### Gate Decision Recommendation
**Recommended Decision: [Go / Kill / Hold / Recycle]**

**Rationale:** [3–5 sentences explaining the recommendation]

**Conditions (if Go or Hold):**
- [Any conditions the team must meet — or "None" if unconditional Go]

**Risk Flags:**
- [Key risks to monitor in the next stage]

---
Gate ${gateNumber} framework reference: Cooper, R.G. (2021). "Unlocking Pipeline Gridlock." Innovation Management.
This prompt was generated by PrismOS (open-source, MIT license).`;
}

// ---------------------------------------------------------------------------
// 4. copyToClipboard
// ---------------------------------------------------------------------------

/**
 * Copies text to the system clipboard.
 *
 * Uses the modern navigator.clipboard.writeText API with a fallback to the
 * legacy document.execCommand approach for older browsers.
 *
 * @returns Promise<boolean> — true on success, false on failure.
 */
export async function copyToClipboard(text: string): Promise<boolean> {
  // Modern clipboard API (requires secure context: HTTPS or localhost)
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy approach
    }
  }

  // Legacy fallback: create a temporary textarea and execCommand
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    // Prevent scroll to bottom of page in MS Edge
    textarea.style.position = 'fixed';
    textarea.style.top = '0';
    textarea.style.left = '0';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const success = document.execCommand('copy');
    document.body.removeChild(textarea);
    return success;
  } catch {
    return false;
  }
}
