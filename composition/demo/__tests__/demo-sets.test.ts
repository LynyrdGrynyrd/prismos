import { describe, expect, it } from 'vitest';

import { DEMO_SET_INDEX, findDemoSet, shownDemoSet } from '../demo-set-index';
import { DEMO_SETS } from '../demo-sets';
import { DEFAULT_PS_MODEL } from '@/modules/prism/model/ps-model';
import { calculateAllFinancials } from '@/modules/financials/model/financial-calculator';
import { calculateAllPrism, raterResult } from '@/modules/prism/model/prism-calculator';
import { formatPs } from '@/modules/prism/model';
import { calculateAiJury } from '@/modules/prism/model/ai-jury';
import { gatesFor, openingGate } from '@/modules/projects/model/stage-gate-map';
import { calculateBucketAllocation, calculatePortfolioBalance } from '@/modules/strategy/model';
import { IdeaModelSchema } from '@/modules/ideas/model/idea-model';
import { PortfolioSchema } from '@/modules/portfolio/model/prism-portfolio';
import { PrismProjectSchema } from '@/modules/projects/model/prism-project';
import { DEFAULT_GATE_DELIVERABLES, GateReviewRecordSchema } from '@/modules/gates/model/gate-review';
import { getCanvasCompletionStatus } from '@/modules/prism/model';
import { conditionStatus } from '@/modules/gates/model/gate-conditions';
import { monitorProject } from '@/modules/gates/model/gate-monitor';
import {
  ScorecardRecordSchema,
  sparkDisagreements,
  sparkGatekeeperMeans,
  sparkScoredCount,
  sparkTotal,
  vbsDisagreements,
  vbsGatekeeperMeans,
  vbsScoredCount,
  vbsTotal,
} from '@/modules/strategy/model';
import { deriveFinancials, isProductProject, reviewedGate } from '@/modules/projects/model';

const materials = DEMO_SETS.find((set) => set.id === 'materials')!;
const cooper = DEMO_SETS.find((set) => set.id === 'cooper')!;

describe('demo sets', () => {
  it('seeds the specialty-materials set first and keeps the Cooper set second', () => {
    expect(DEMO_SETS.map((set) => set.id)).toEqual(['materials', 'cooper']);
  });

  it.each(DEMO_SETS)('$label parses as stored data', ({ projects, ideas, portfolio, gateReviews }) => {
    for (const project of projects) expect(PrismProjectSchema.safeParse(project).error).toBeUndefined();
    for (const review of gateReviews) expect(GateReviewRecordSchema.safeParse(review).error).toBeUndefined();
    for (const idea of ideas) expect(IdeaModelSchema.safeParse(idea).error).toBeUndefined();
    expect(PortfolioSchema.safeParse(portfolio).error).toBeUndefined();
  });

  it.each(DEMO_SETS)('$label keeps every project in its portfolio', ({ projects, portfolio }) => {
    for (const project of projects) expect(project.portfolioId).toBe(portfolio.id);
  });

  it('names the same sets, in the same order, in the index the dashboard loads', () => {
    expect(DEMO_SET_INDEX).toEqual(
      DEMO_SETS.map(({ id, label, portfolio, projects, objectives }) => ({
        id,
        label,
        portfolioId: portfolio.id,
        projectIds: projects.map((project) => project.id),
        objectiveIds: objectives.map((objective) => objective.id),
      })),
    );
  });

  it('finds each set by its portfolio, and nothing else', () => {
    expect(findDemoSet(materials.portfolio.id)?.label).toBe(materials.label);
    expect(findDemoSet(cooper.portfolio.id)?.label).toBe(cooper.label);
    expect(findDemoSet('imported-portfolio')).toBeUndefined();
  });

  it('calls a portfolio sample data only while it holds a project of the set', () => {
    const own = { id: 'my-project' };
    expect(shownDemoSet(materials.portfolio.id, materials.projects)?.label).toBe(materials.label);
    expect(shownDemoSet(materials.portfolio.id, [own, materials.projects[0]!])?.label).toBe(materials.label);
    expect(shownDemoSet(materials.portfolio.id, [own])).toBeUndefined();
    expect(shownDemoSet('imported-portfolio', materials.projects)).toBeUndefined();
    expect(shownDemoSet(undefined, [])).toBeUndefined();
  });

  it('scores all 18 demo evaluations 7 of 7, so re-deriving keeps every total and Ps', () => {
    const evaluations = DEMO_SETS.flatMap((set) => set.projects.flatMap((p) => p.prismEvaluations));
    expect(evaluations).toHaveLength(18);
    for (const evaluation of evaluations) {
      const derived = calculateAllPrism(evaluation, DEFAULT_PS_MODEL);
      expect(derived.scoredCriteria).toBe(7);
      expect(derived.totalScore).toBeCloseTo(evaluation.calculations.totalScore ?? NaN, 1);
      expect(derived.ps).toBeCloseTo(evaluation.calculations.ps ?? NaN, 1);
    }
    const flagship = materials.projects.find((p) => p.id === 'proj-hffr-pa6')!.prismEvaluations[0]!;
    expect(calculateAllPrism(flagship, DEFAULT_PS_MODEL)).toMatchObject({ totalScore: expect.closeTo(74.4, 1), ps: expect.closeTo(68.5, 1) });
  });

  it("scores every demo evaluation on Cooper's sub-factor wording, spread where its notes say (P-14)", () => {
    const evaluations = DEMO_SETS.flatMap((set) => set.projects.flatMap((p) => p.prismEvaluations));
    expect(evaluations.every((evaluation) => evaluation.criteriaVersion === 2)).toBe(true);
    // The flagship: a written sourcing rule makes the need clear (CNL2), but few makers have it (CNL3).
    const flagship = materials.projects.find((p) => p.id === 'proj-hffr-pa6')!.prismEvaluations[0]!;
    const lead = flagship.raterScores.find((r) => r.raterId === 'rater-th')!;
    const cnl = lead.criterionScores.find((c) => c.criterionId === 'CNL')!.subFactorScores.map((sf) => sf.score);
    expect(cnl).toEqual([8, 9, 7]);
  });

  it('gives the flagship team real disagreement: the spread varies and one criterion is a debate zone', () => {
    const flagship = materials.projects.find((p) => p.id === 'proj-hffr-pa6')!.prismEvaluations[0]!;
    const { groupStats } = calculateAllPrism(flagship, DEFAULT_PS_MODEL);
    const spreads = new Set(Object.values(groupStats!.standardDeviations).map((sd) => sd.toFixed(2)));
    expect(spreads.size).toBeGreaterThanOrEqual(3);
    expect(groupStats!.debateZones).toEqual(['LMS']);
  });

  it('gives the flagship a sample AI jury of 3 models that leaves its team score alone (P-03)', () => {
    const flagship = materials.projects.find((p) => p.id === 'proj-hffr-pa6')!.prismEvaluations[0]!;
    const runs = flagship.raters.filter((r) => r.type === 'ai-generated');
    expect(runs.map((r) => [r.name, r.model])).toEqual([
      ['Sample run (Claude)', 'Claude'],
      ['Sample run (Perplexity Pro)', 'Perplexity Pro'],
      ['Sample run (DeepSeek)', 'DeepSeek'],
    ]);
    const jury = calculateAiJury(flagship, DEFAULT_PS_MODEL);
    expect(jury.votes.map((v) => [v.model, Number(v.total.toFixed(1)), v.inBand])).toEqual([
      ['Claude', 64.8, true],
      ['Perplexity Pro', 68, true],
      ['DeepSeek', 74.8, false],
    ]);
    expect(jury.consensus).toBeCloseTo(66.4, 1);
    expect(jury.gap).toBeCloseTo(8, 1);
    expect(flagship.calculations).toMatchObject({ totalScore: expect.closeTo(74.4, 1), ps: expect.closeTo(68.5, 1) });
  });

  it('splits the materials buckets by the cost still ahead: Incremental 9.2%, Pipeline Balance 59%', () => {
    const { buckets, excluded } = calculateBucketAllocation(materials.projects, materials.portfolio.settings.strategicBuckets);
    expect(buckets.map((b) => [b.bucketName, Number(b.actualPercent?.toFixed(1))])).toEqual([
      // By hand from each project's costs less its spend: $1.18M, $8.94M and $2.75M of $12.87M.
      ['Incremental', 9.2],
      ['Adjacent', 69.5],
      ['Transformational', 21.4],
      ['Radical', 0],
    ]);
    expect(excluded).toEqual({ aiAdoption: 1, onHold: 1, otherUnit: 0, noBucket: 0 });
    expect(calculatePortfolioBalance(materials.projects, materials.portfolio.settings.strategicBuckets)?.scorePercent).toBe(59);
  });

  it.each([materials, cooper].flatMap((set) => (['2', '3'] as const).map((gate) => [set.id, gate, set] as const)))(
    "%s asks Gate %s for Cooper's 65-point PRISM score, as the defaults do (P-07)",
    (_id, gate, set) => {
      const shouldMeet = set.portfolio.settings.gateTemplates[gate]?.shouldMeet ?? [];
      expect(shouldMeet).toContain('PRISM score ≥ 65');
      expect(shouldMeet.some((criterion) => criterion.includes('Ps'))).toBe(false);
    },
  );

  it.each(DEMO_SETS)('$label records every gate decision at a gate its project\'s variant has', ({ projects, gateReviews }) => {
    for (const review of gateReviews) {
      const project = projects.find((candidate) => candidate.id === review.projectId);
      expect(project, review.id).toBeDefined();
      expect(gatesFor(project!.processVariant), `${review.id} on ${project!.id} (${project!.processVariant})`).toContain(review.gateNumber);
    }
  });

  it.each(DEMO_SETS)('$label puts every project at a gate its process variant has (A-16)', ({ projects }) => {
    for (const project of projects) {
      expect(gatesFor(project.processVariant), `${project.id} (${project.processVariant})`).toContain(project.gateNumber);
    }
  });

  it('leaves the Robo-Picker Gate 3 fixture at $1,112,500', () => {
    const roboPicker = cooper.projects.find((p) => p.id === 'proj-robo-picker')!;
    expect(calculateAllFinancials(roboPicker.financials, roboPicker.gateNumber).ecv).toBeCloseTo(1_112_500, 0);
  });
});

describe('specialty-materials demo', () => {

  const { projects, portfolio } = materials;
  const active = projects.filter((p) => p.status !== 'killed' && p.status !== 'completed');
  // The AI Formulation Assistant (S-12) has no newness, readiness, markets or PRISM: SPARK scores it.
  const activeProducts = active.filter(isProductProject);

  it('carries two Conditional Gos, each waiting on a customer stage: HFFR open, chemically recycled PE overdue', () => {
    const conditional = materials.gateReviews.filter((r) => r.decision === 'conditional-go');
    expect(conditional.map((r) => [r.projectId, r.gateNumber])).toEqual([
      ['proj-hffr-pa6', 4],
      ['proj-chem-recycled-pe', 3],
    ]);
    const status = conditional.map((review) => {
      const project = projects.find((p) => p.id === review.projectId)!;
      const [condition] = review.conditions!;
      return [condition!.qualificationLink, condition!.dueDate, conditionStatus(condition!, project, '2026-12-10')];
    });
    expect(status).toEqual([
      [{ customerQualificationId: 'cq-hffr-1', stage: 'spec-approval' }, '2027-02-15', 'open'],
      [{ customerQualificationId: 'cq-cpe-1', stage: 'plant-trial' }, '2026-09-30', 'overdue'],
    ]);
  });

  it('flags four projects for a gate review on 2026-12-10, chemically recycled PE drifting from its Gate 3 plan', () => {
    const flagged = materials.projects.flatMap((stored) => {
      const project = { ...stored, financials: calculateAllFinancials(stored.financials, stored.gateNumber) };
      const signals = monitorProject(project, materials.gateReviews, '2026-12-10')?.signals ?? [];
      return signals.length > 0 ? [[project.id, signals.map((signal) => signal.kind)]] : [];
    });
    expect(flagged).toEqual([
      ['proj-long-glass-pp', ['score-below', 'gate-date-passed']],
      ['proj-laser-mark', ['score-below']],
      ['proj-chem-recycled-pe', ['ecv-drop', 'pi-drop', 'gate-date-passed', 'conditions-overdue', 'mrl-lag']],
      ['proj-strain-pigment', ['ecv-negative', 'score-below', 'hold-age']],
    ]);
  });

  it('leaves money already spent out of the ECV and the PI', () => {
    const chemPe = projects.find((p) => p.id === 'proj-chem-recycled-pe')!.financials;
    // $50K of Development left: 0.5 x (0.7 x (0.6 x 26,333,716 - 1.5M) - 1.2M) - 50K, over $2.75M still to spend.
    expect(chemPe.ecv).toBeCloseTo(0.5 * (0.7 * (0.6 * chemPe.pv - 1_500_000) - 1_200_000) - 50_000, 0);
    expect(chemPe.resourcesRemaining).toBe(2_750_000);
    expect(chemPe.productivityIndex).toBeCloseTo(1.58, 2);
  });

  it('stores the numbers the formulas give', () => {
    for (const project of projects) {
      expect(project.financials).toEqual(deriveFinancials(project));
      for (const evaluation of project.prismEvaluations) {
        expect(evaluation.calculations).toEqual(calculateAllPrism(evaluation, DEFAULT_PS_MODEL));
      }
    }
  });

  /** Stored before the per-variant map (G-02); the owner kept stored demo gates as they are. */
  const GATES_BEFORE_THE_MAP = new Set([
    'proj-bio-tpe',
    'proj-long-glass-pp',
    'proj-strain-pigment',
    'proj-low-voc-interior',
  ]);

  it('puts each project at the gate that opens its stage in its variant', () => {
    for (const project of projects) {
      if (GATES_BEFORE_THE_MAP.has(project.id)) continue;
      expect(project.gateNumber, project.id).toBe(openingGate(project.processVariant, project.stage));
    }
  });

  it('covers every stage, status and innovation type the charts show', () => {
    expect(new Set(projects.map((p) => p.stage)).size).toBe(7);
    expect(new Set(projects.map((p) => p.status))).toEqual(
      new Set(['active', 'on-hold', 'killed', 'completed', 'red-flag']),
    );
    expect(new Set(projects.map((p) => p.innovationType)).size).toBe(4);
  });

  it('fills the newness matrix, roadmap and PRISM views for every open product project', () => {
    for (const project of activeProducts) {
      expect(project.technologyNewness, project.id).toBeDefined();
      expect(project.marketNewness, project.id).toBeDefined();
      expect(project.prismEvaluations.length, project.id).toBeGreaterThan(0);
    }
    const pastScoping = active.filter((p) => p.gateNumber >= 3);
    for (const project of pastScoping) expect(project.targetLaunchDate, project.id).toBeDefined();
    expect(projects.some((p) => p.actualLaunchDate)).toBe(true);
  });

  it('fills the commercialization fields, linking only to objectives and key results that exist', () => {
    const okrIds = new Set(materials.objectives.map((objective) => objective.id));
    expect(okrIds.size).toBeGreaterThan(0);
    expect(portfolio.settings).not.toHaveProperty('okrs');
    for (const project of projects) {
      for (const id of project.okrIds ?? []) expect(okrIds, `${project.id} -> ${id}`).toContain(id);
      // A key result belongs to an objective the project names (S-07).
      const named = materials.objectives.filter((objective) => project.okrIds?.includes(objective.id));
      for (const id of project.keyResultIds ?? []) {
        expect(named.flatMap((o) => o.keyResults.map((kr) => kr.id)), `${project.id} -> ${id}`).toContain(id);
      }
    }
    // The S-05 links: six projects serve a key result, and okr-speed stays uncovered.
    expect(projects.filter((p) => (p.keyResultIds?.length ?? 0) > 0)).toHaveLength(6);
    expect(projects.some((p) => p.okrIds?.includes('okr-speed'))).toBe(false);
    expect(projects.some((p) => p.customerQualifications?.some((q) => q.trials.length > 0))).toBe(true);
    for (const project of activeProducts) {
      expect(project.mrl, project.id).toBeDefined();
      expect(project.endMarkets?.length, project.id).toBeGreaterThan(0);
    }
  });

  it('gives every project at Gate 2 or later the brief its gate and variant require (U-16)', () => {
    const atGate2 = materials.projects.filter((p) => p.gateNumber >= 2 && isProductProject(p));
    expect(atGate2).toHaveLength(9);
    for (const project of atGate2) {
      const status = getCanvasCompletionStatus(project, project.gateNumber);
      expect([project.id, status.scope, status.missing]).toEqual([project.id, `commercial-${project.processVariant}`, []]);
    }
  });

  it("records the flagship's Gate 3 and Gate 4 reviews with its team, that gate's deliverables done and a rationale (U-16)", () => {
    const flagship = materials.projects.find((p) => p.id === 'proj-hffr-pa6')!;
    const reviews = materials.gateReviews.filter((r) => r.projectId === flagship.id).map((r) => GateReviewRecordSchema.parse(r));
    expect(reviews.map((r) => r.gateNumber)).toEqual([3, 4]);
    for (const review of reviews) {
      expect(review.attendees.map((a) => [a.name, a.role, a.signedOff])).toEqual(flagship.teamMembers.map((m) => [m.name, m.role, true]));
      expect(review.deliverables.map((d) => [d.label, d.required, d.complete])).toEqual(
        DEFAULT_GATE_DELIVERABLES[review.gateNumber as 3 | 4].map((label) => [label, true, true]),
      );
      expect(review.rationale.length).toBeGreaterThanOrEqual(20);
    }
  });

  it('has a strategic bucket for every innovation type in use', () => {
    const bucketNames = new Set(portfolio.settings.strategicBuckets.map((b) => b.name.toLowerCase()));
    for (const project of projects) expect(bucketNames).toContain(project.innovationType);
    const targets = portfolio.settings.strategicBuckets.reduce((sum, b) => sum + b.targetAllocationPercent, 0);
    expect(targets).toBe(100);
  });

  it("scores HFFR PA6's Value-Based Scorecard for the gate its review decides, with NPV the one disagreement (S-09)", () => {
    expect(materials.scorecards.map((s) => s.kind)).toEqual(['vbs-2023', 'spark-2025']);
    const record = materials.scorecards.find((s) => s.kind === 'vbs-2023');
    expect(ScorecardRecordSchema.safeParse(record).success).toBe(true);
    const project = materials.projects.find((p) => p.id === record!.projectId)!;
    expect(record!.gateNumber).toBe(reviewedGate(project));
    expect(record!.gateNumber).toBe(5);
    expect(record!.raters.every((rater) => rater.role === 'gatekeeper' && vbsScoredCount(rater.scores) === 10)).toBe(true);
    expect(vbsTotal(vbsGatekeeperMeans(record!.raters))).toBeCloseTo(68.99, 1);
    expect(vbsDisagreements(record!.raters)).toEqual(['R1']);
  });

  it('scores the AI Formulation Assistant with SPARK for the gate its review decides, positive, split on data (S-11, S-12)', () => {
    const tool = projects.find((p) => p.trackType === 'ai-adoption')!;
    expect(projects.filter((p) => p.trackType === 'ai-adoption')).toEqual([tool]);
    expect([tool.processVariant, tool.stage, tool.gateNumber, tool.financials.ecv]).toEqual(['rapid', 'development', 2, null]);
    const record = materials.scorecards.find((s) => s.kind === 'spark-2025')!;
    expect(ScorecardRecordSchema.safeParse(record).success).toBe(true);
    expect([record.projectId, record.gateNumber]).toEqual([tool.id, reviewedGate(tool)]);
    expect(record.raters.every((rater) => rater.role === 'gatekeeper' && sparkScoredCount(rater.scores) === 7)).toBe(true);
    expect(sparkTotal(sparkGatekeeperMeans(record.raters))).toBeCloseTo(69.83, 2);
    expect(sparkDisagreements(record.raters)).toEqual(['data']);
  });
});

// Derived values are never written by hand: a review quotes the PRISM score or Ps the app shows.
describe('Cooper demo review text', () => {
  const evaluation = (projectId: string) => cooper.projects.find((p) => p.id === projectId)!.prismEvaluations[0]!;
  const review = (projectId: string, gate: number) => cooper.gateReviews.find((r) => r.projectId === projectId && r.gateNumber === gate)!;

  it("quotes SynFlow's PRISM score, not a Ps the app never shows", () => {
    const { rationale, shouldMeet } = review('proj-synflow-valve', 1);
    const text = [rationale, ...shouldMeet.map((c) => c.notes ?? '')].join('\n');
    expect(calculateAllPrism(evaluation('proj-synflow-valve'), DEFAULT_PS_MODEL).totalScore).toBe(44);
    expect(text).toContain('PRISM score 44 confirms poor fit');
    expect(text).not.toMatch(/22%/);
  });

  it("quotes Robo-Crop's two debate zones with the spreads the app shows", () => {
    const stats = calculateAllPrism(evaluation('proj-robo-crop'), DEFAULT_PS_MODEL).groupStats!;
    expect(stats.debateZones).toEqual(['LMS', 'LTS']);
    const { rationale } = review('proj-robo-crop', 2);
    expect(rationale).toContain(`Leverages Technological Strengths (σ=${stats.standardDeviations['LTS']!.toFixed(2)})`);
    expect(rationale).toContain(`Leverages Marketing Strengths (σ=${stats.standardDeviations['LMS']!.toFixed(2)})`);
  });

  it("quotes Robo-Crop's group, TAM and LEC Ps as the app shows them", () => {
    const ev = evaluation('proj-robo-crop');
    const ps = (name: string) => raterResult(ev.raters.find((r) => r.name === name)!, ev.raterScores, DEFAULT_PS_MODEL).ps!;
    const group = calculateAllPrism(ev, DEFAULT_PS_MODEL).ps!;
    expect(review('proj-robo-crop', 3).rationale).toContain(`Ps ${formatPs(group)} (TAM ${formatPs(ps('TAM'))}, LEC ${formatPs(ps('LEC'))})`);
  });
});
