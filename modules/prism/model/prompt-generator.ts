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
import type { PrismProject, Stage1StepId } from '@/modules/projects/model';
import { STAGE1_STEPS, currentEvaluation, isPrismComplete } from '@/modules/projects/model';
import { formatDate, formatPercent } from '@/shared/lib/format-utils';

// ---------------------------------------------------------------------------
// Ps disclaimer — required near any Ps output (CLAUDE.md mandate)
// ---------------------------------------------------------------------------

export const PS_DISCLAIMER =
  'Ps approximation based on published validation data (Cooper, 2025). The exact algorithm was not disclosed.';

/** The name for Ps read off a PRISM score, so it never reads as the ECV's Ps (Pc × Pt). */
export const PS_PRISM_LABEL = 'Ps (PRISM estimate)';

/** A PRISM Ps as every screen shows it: a whole percent, as fits an approximation (U-38). */
export function formatPs(ps: number): string {
  return formatPercent(ps, 0);
}

// ---------------------------------------------------------------------------
// Helper: format project context block
// ---------------------------------------------------------------------------

/**
 * The project as a prompt sees it. For AI scoring (`forAiScoring`) it leaves out the
 * team's own judgments: Pc, Pt, the ECV and PI built from them, and the PRISM score and
 * Ps, so the AI scores on its own and the AI jury compares two independent views
 * (roadmap P-03).
 */
export function formatProjectContext(project: PrismProject, { forAiScoring = false } = {}): string {
  const f = project.financials;
  const latestEval = currentEvaluation(project);

  const financialBlock = [
    forAiScoring ? null : f.ecv === null ? '  - ECV: N/A (Gate 1, scorecard only)' : `  - ECV: $${f.ecv.toLocaleString()}`,
    `  - Present Value (S): $${f.pv.toLocaleString()}`,
    `  - Development Cost (D): $${f.devCost.toLocaleString()}`,
    `  - Commercialization Cost (C): $${f.commercializationCost.toLocaleString()}`,
    `  - Resources Remaining: $${f.resourcesRemaining.toLocaleString()} (${f.resourcesRemainingUnit})`,
    !forAiScoring && f.productivityIndex !== undefined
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

/**
 * The Stage 1 findings the team has reviewed on the current evaluation, in step order, or null
 * when there are none; with `before`, only the steps that run before it (P-06). A step counts only
 * while every step before it is reviewed, as the panel locks the steps after an unticked one.
 * Customer voice keeps its simulated mark: Cooper and Brem say VoC "must be verified by humans".
 */
export function formatReviewedFindings(project: PrismProject, before?: Stage1StepId): string | null {
  const research = currentEvaluation(project)?.stage1;
  const end = before === undefined ? STAGE1_STEPS.length : STAGE1_STEPS.findIndex((step) => step.id === before);
  const blocks: string[] = [];
  for (const step of STAGE1_STEPS.slice(0, end)) {
    const finding = research?.[step.id];
    if (!finding?.reviewedAt || !finding.reviewed.trim()) break;
    const simulated = step.id === 'customerVoice' ? 'simulated by AI, not yet checked with real customers; ' : '';
    blocks.push(`${step.label} (${simulated}reviewed by the team ${formatDate(finding.reviewedAt)}):\n${finding.reviewed.trim()}`);
  }
  return blocks.length > 0 ? blocks.join('\n\n') : null;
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
// 1. generatePrismPrompt
// ---------------------------------------------------------------------------

/**
 * The scoring prompt's version, printed in its header and stored with every copy and run (P-05).
 * Bump it when the prompt's instructions or output format change.
 */
export const PRISM_PROMPT_VERSION = 'prism-score/5';

/**
 * Generates a structured PRISM scoring prompt for any LLM.
 *
 * Follows Cooper's AI-PRISM methodology: the AI conducts independent research
 * beyond the project description and scores each of the 7 PRISM criteria.
 * Implements Cooper's recommendation for independent online research.
 *
 * @see Cooper, R.G. (2025). "AI-PRISM: Using AI to Score New-Product Projects." PDMA kHUB.
 * @see docs/research/05-ai-in-npd.md — 10-run reliability method.
 * @see Cooper, R.G. & Brem, A.M. (2026). "Stage-Gate Agentic." Product Development Institute, Table 1: AI-PRISM
 * "Integrates all prior tasks", so the team's reviewed Stage 1 findings go in as evidence (P-06).
 */
export function generatePrismPrompt(project: PrismProject): string {
  const criteriaRef = formatPrismCriteriaReference();
  const projectCtx = formatProjectContext(project, { forAiScoring: true });
  const findings = formatReviewedFindings(project);
  const evidence = findings
    ? `\nSTAGE 1 EVIDENCE\n================\nThe project team ran these Stage 1 research tasks with AI and reviewed the findings. Weigh them with your own research; they do not replace it.\n\n${findings}\n`
    : '';

  return `Prompt version: ${PRISM_PROMPT_VERSION}

You are an NPD portfolio analyst and product innovation expert applying Cooper's PRISM framework (Product Risk and Innovation Success Model, Cooper 2025). Your task is to independently score the following new-product project on all 7 PRISM criteria.

IMPORTANT: Do not limit your analysis to the information provided below. Conduct independent research on:
- The target market: size, growth trends, competitive landscape, customer pain points
- The technology domain: feasibility, maturity, IP landscape
- The company/team capabilities relative to what this project requires
- Regulatory hurdles, and the time and cost of approvals

Apply Cooper's PRISM framework rigorously as an objective outside evaluator, not as a promoter of the project.

${projectCtx}
${evidence}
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

**Key Weaknesses:**
- [Bullet list of 2–4 areas that most threaten success]

**Bear Case:** [What happens if the key assumptions prove wrong, in 2–4 sentences]

**Risk Register:**
- [Each risk with its likelihood (low, medium or high), its impact (low, medium or high) and the action that mitigates it]

**Next Steps:**
- [The 2–5 actions that would most reduce the uncertainty]

**Recommended Gate Action:** [Go / Conditional Go / Kill / Hold / Recycle] — with 1–2 sentence justification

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
  },
  "factorSd": {
    "PA": <0-10>,
    "MA": <0-10>,
    "LMS": <0-10>,
    "LTS": <0-10>,
    "CNL": <0-10>,
    "TF": <0-10>,
    "EF": <0-10>
  },
  "totalSd": <0-100>,
  "strengths": ["..."],
  "weaknesses": ["..."],
  "bearCase": "...",
  "risks": [
    { "risk": "...", "likelihood": "low | medium | high", "impact": "low | medium | high", "mitigation": "..." }
  ],
  "nextSteps": ["..."],
  "recommendation": "Go / Conditional Go / Kill / Hold / Recycle, with 1–2 sentences why"
}
\`\`\`

"factorSd" and "totalSd" are your own uncertainty: one standard deviation around each criterion score (0–10) and around the total (0–100). Lists hold at most 10 items and "risks" at most 20; each text is at most 4,000 characters, and the whole JSON at most 40,000. Do not include a total score or Ps.`;
}

// ---------------------------------------------------------------------------
// 2. copyToClipboard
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
