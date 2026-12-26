import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { calculateAllFinancials, currentMonteCarlo } from '@/modules/financials/model';
import { deriveFinancials, ecvGate, isActiveProject, noEcvReason, isProductProject, nextGateNumber, reviewedGate, settleProject, wentElsewhere } from '../project-lifecycle';
import { KillReasonSchema, PROJECT_NAME_MAX, PrismProjectSchema, type PrismProject } from '../prism-project';

const NOW = '2026-12-09T12:00:00.000Z';

const roboPicker = DEMO_PROJECTS.find((p) => p.id === 'proj-robo-picker')!;
// Robo-Picker sits at the development stage, gate 3, with derived financials.
const before: PrismProject = {
  ...roboPicker,
  financials: calculateAllFinancials(roboPicker.financials, roboPicker.gateNumber),
};

describe('isActiveProject', () => {
  it('counts every project still in the pipeline', () => {
    const statuses = ['active', 'on-hold', 'red-flag', 'killed', 'completed'] as const;
    expect(statuses.filter((status) => isActiveProject({ status }))).toEqual([
      'active',
      'on-hold',
      'red-flag',
    ]);
  });
});

describe('wentElsewhere', () => {
  it('is a killed project licensed out or spun out, and no other', () => {
    const reasons = [undefined, ...KillReasonSchema.options];
    expect(reasons.filter((killReason) => wentElsewhere({ status: 'killed', ...(killReason && { killReason }) }))).toEqual(['licensed-out', 'spun-out']);
    expect(wentElsewhere({ status: 'active', killReason: 'licensed-out' })).toBe(false);
  });
});

describe('deriveFinancials', () => {
  it('takes the gate-specific ECV on a product track: Robo-Picker at Gate 3 is $1,112,500', () => {
    const derived = deriveFinancials(roboPicker);
    // The demo's cash flows discount to a PV a fraction of a cent off $5M.
    expect(derived.ecv).toBeCloseTo(1_112_500, 1);
    expect(derived).toEqual(calculateAllFinancials(roboPicker.financials, 3));
    expect(derived.productivityIndex).toBeDefined();
  });

  it.each([1, 2, 3, 4])('gives an AI-adoption project no ECV and no PI at Gate %i, and keeps its PV', (gate) => {
    const derived = deriveFinancials({ financials: roboPicker.financials, trackType: 'ai-adoption', gateNumber: gate, stage: 'development' });
    expect(derived.ecv).toBeNull();
    for (const key of ['productivityIndex', 'riskReturnRatio']) expect(key in derived).toBe(false);
    expect(derived.pv).toBe(calculateAllFinancials(roboPicker.financials, gate).pv);
  });

  it('uses the formula of the stages still ahead where a variant holds no gate', () => {
    // XPress holds Gates 1 and 3 only, so gateNumber stays 3 to the end; Lite opens Testing at Gate 3.
    expect(ecvGate({ gateNumber: 3, stage: 'development' })).toBe(3);
    expect(ecvGate({ gateNumber: 3, stage: 'testing' })).toBe(4);
    expect(ecvGate({ gateNumber: 3, stage: 'launch' })).toBe(5);
    expect(ecvGate({ gateNumber: 5, stage: 'launch' })).toBe(5);
    // RAPID opens its Development at Gate 2, with the business case behind it.
    expect(ecvGate({ gateNumber: 2, stage: 'development' })).toBe(3);
    expect(ecvGate({ gateNumber: 1, stage: 'business-case' })).toBe(1);
    // Robo-Picker: Gate 4 is $2,740,000, and at launch only C is ahead: 8,000,000 x 0.6 - 500,000.
    expect(deriveFinancials({ ...roboPicker, stage: 'testing' }).ecv).toBeCloseTo(2_740_000, 0);
    expect(deriveFinancials({ ...roboPicker, stage: 'launch' }).ecv).toBeCloseTo(4_300_000, 0);
  });

  it('says why a project has no ECV, and nothing when it has one', () => {
    const noCashFlow = { ...roboPicker, financials: { ...roboPicker.financials, cashFlows: [] } };
    expect(noEcvReason(roboPicker)).toBeNull();
    expect(noEcvReason(roboPicker, 1)).toBe('Too early at Gate 1');
    expect(noEcvReason(noCashFlow)).toBe('Needs a cash flow');
    expect(noEcvReason({ ...roboPicker, trackType: 'ai-adoption' })).toBe('Not computed for AI-adoption projects');
    for (const project of [noCashFlow, { ...roboPicker, gateNumber: 1, stage: 'discovery' as const }]) {
      expect(deriveFinancials(project).ecv).toBeNull();
    }
  });

  it('derives at the gate it is given', () => {
    expect(deriveFinancials(roboPicker, 1).ecv).toBeNull();
  });
});

describe('isProductProject', () => {
  it('leaves out AI-adoption projects only', () => {
    const tracks = ['commercial', 'technology-development', 'ai-adoption'] as const;
    expect(tracks.filter((trackType) => isProductProject({ trackType }))).toEqual(['commercial', 'technology-development']);
  });
});

describe('the track and variant rule', () => {
  it('runs AI adoption on RAPID, and only AI adoption', () => {
    const parse = (trackType: PrismProject['trackType'], processVariant: PrismProject['processVariant']) =>
      PrismProjectSchema.safeParse({ ...before, trackType, processVariant }).success;
    expect(parse('ai-adoption', 'rapid')).toBe(true);
    expect(parse('ai-adoption', 'full')).toBe(false);
    expect(parse('commercial', 'rapid')).toBe(false);
    expect(parse('commercial', 'full')).toBe(true);
  });
});

describe('reviewedGate', () => {
  it('is the gate that closes the stage, active or not, else the last gate passed', () => {
    expect(reviewedGate({ processVariant: 'full', stage: 'development', gateNumber: 3 })).toBe(4);
    expect(reviewedGate({ processVariant: 'full', stage: 'testing', gateNumber: 4 })).toBe(5);
    // Lite skips Gates 2 and 4: Gate 3 closes Business Case, and no gate closes Scoping, so Gate 1 stands.
    expect(reviewedGate({ processVariant: 'lite', stage: 'business-case', gateNumber: 1 })).toBe(3);
    expect(reviewedGate({ processVariant: 'lite', stage: 'scoping', gateNumber: 1 })).toBe(1);
    // RAPID: Gate 2 (Decision to Acquire) closes Due Diligence and Business Case.
    expect(reviewedGate({ processVariant: 'rapid', stage: 'business-case', gateNumber: 1 })).toBe(2);
    // Nothing closes post-launch: the last gate passed stands.
    expect(reviewedGate({ processVariant: 'full', stage: 'post-launch', gateNumber: 5 })).toBe(5);
  });
});

describe('nextGateNumber', () => {
  it('keeps the stored gate while the stage is unchanged', () => {
    expect(nextGateNumber({ stage: 'business-case', gateNumber: 2, processVariant: 'full' }, 'business-case')).toBe(2);
  });

  it("gives the gate that opens the new stage in the project's variant", () => {
    expect(nextGateNumber({ stage: 'business-case', gateNumber: 2, processVariant: 'full' }, 'testing')).toBe(4);
    expect(nextGateNumber({ stage: 'business-case', gateNumber: 1, processVariant: 'lite' }, 'testing')).toBe(3);
  });
});

describe('settleProject', () => {
  it('stamps updatedAt on every edit', () => {
    const settled = settleProject({ ...before, name: 'Renamed' }, before, NOW);

    expect(settled.updatedAt).toBe(NOW);
    expect(settled.name).toBe('Renamed');
  });

  it('cuts a name longer than PROJECT_NAME_MAX, without splitting an emoji', () => {
    const head = 'a'.repeat(PROJECT_NAME_MAX - 1);

    expect(settleProject({ ...before, name: `${head}🧪${'b'.repeat(50)}` }, before, NOW).name).toBe(`${head}🧪`);
    expect(settleProject({ ...before, name: 'Short' }, before, NOW).name).toBe('Short');
  });

  it('keeps the gate and stageChangedAt when the stage is unchanged', () => {
    const atGate2 = { ...before, stage: 'business-case' as const, gateNumber: 2 };
    const settled = settleProject({ ...atGate2, description: 'new' }, atGate2, NOW);

    expect(settled.gateNumber).toBe(2);
    expect(settled.stageChangedAt).toBe(atGate2.stageChangedAt);
  });

  it('moves the gate with the stage and records when the stage changed', () => {
    const settled = settleProject({ ...before, stage: 'testing' }, before, NOW);

    expect(settled.gateNumber).toBe(4);
    expect(settled.stageChangedAt).toBe(NOW);
  });

  it('keeps a gate the edit set on purpose, even one equal to before', () => {
    expect(settleProject({ ...before, stage: 'testing', gateNumber: 5 }, before, NOW, { gateEdited: true }).gateNumber).toBe(5);
    expect(settleProject({ ...before, stage: 'testing' }, before, NOW, { gateEdited: true }).gateNumber).toBe(3);
  });

  it('moves a project to the AI-adoption track at its RAPID gate, with no ECV or PI', () => {
    const settled = settleProject({ ...before, trackType: 'ai-adoption', processVariant: 'rapid' }, before, NOW);

    expect(settled.gateNumber).toBe(2);
    expect(settled.financials.ecv).toBeNull();
    expect(settled.financials.productivityIndex).toBeUndefined();
    expect(settled.financials.pv).toBe(before.financials.pv);
  });

  it('re-derives the gate from the map when the edit did not set it', () => {
    expect(settleProject({ ...before, stage: 'testing', gateNumber: 5 }, before, NOW).gateNumber).toBe(4);
  });

  it('moves the gate when the process variant changes', () => {
    const lite = { ...before, processVariant: 'lite' as const, stage: 'business-case' as const, gateNumber: 1 };
    const settled = settleProject({ ...lite, processVariant: 'full' }, lite, NOW);

    expect(settled.gateNumber).toBe(2);
    expect(settled.stageChangedAt).toBe(lite.stageChangedAt);
  });

  it('records when a project is killed, and clears it on restore', () => {
    const killed = settleProject({ ...before, status: 'killed' }, before, NOW);
    expect(killed.killedAt).toBe(NOW);

    const restored = settleProject({ ...killed, status: 'active' }, killed, '2026-12-10T00:00:00.000Z');
    expect(restored.killedAt).toBeUndefined();
  });

  it('keeps the reason of a Kill while the project is killed, and only then', () => {
    const killed = settleProject({ ...before, status: 'killed', killReason: 'licensed-out' }, before, NOW);
    expect(settleProject({ ...killed, name: 'Renamed' }, killed, NOW).killReason).toBe('licensed-out');

    const restored = settleProject({ ...killed, status: 'active' }, killed, NOW);
    expect(restored).not.toHaveProperty('killReason');
    // Killed again with no reason given: the old one does not come back.
    expect(settleProject({ ...restored, status: 'killed' }, restored, NOW)).not.toHaveProperty('killReason');
  });

  it('records when a project is completed, and clears it on reopen', () => {
    const completed = settleProject({ ...before, status: 'completed' }, before, NOW);
    expect(completed.completedAt).toBe(NOW);
    expect(completed.killedAt).toBeUndefined();

    const reopened = settleProject({ ...completed, status: 'active' }, completed, '2026-12-10T00:00:00.000Z');
    expect(reopened.completedAt).toBeUndefined();
  });

  it('clears the post-launch review flags when the stage leaves post-launch', () => {
    const reviewed: PrismProject = { ...before, stage: 'post-launch', postLaunchReviewComplete: true, hitRateMet: true };

    expect(settleProject({ ...reviewed, name: 'Renamed' }, reviewed, NOW)).toMatchObject({
      postLaunchReviewComplete: true,
      hitRateMet: true,
    });
    const moved = settleProject({ ...reviewed, stage: 'launch' }, reviewed, NOW);
    expect(moved).not.toHaveProperty('postLaunchReviewComplete');
    expect(moved).not.toHaveProperty('hitRateMet');
  });

  it('keeps status dates when the status is unchanged', () => {
    const killed = { ...before, status: 'killed' as const, killedAt: '2026-11-01T00:00:00.000Z' };
    const settled = settleProject({ ...killed, name: 'Renamed' }, killed, NOW);

    expect(settled.killedAt).toBe('2026-11-01T00:00:00.000Z');
  });

  it('re-derives financials for the resulting gate', () => {
    const settled = settleProject({ ...before, stage: 'discovery' }, before, NOW);

    expect(settled.gateNumber).toBe(1);
    expect(settled.financials.ecv).toBeNull();
    expect(settled.financials.productivityIndex).toBeUndefined();
  });

  it('keeps the Monte Carlo summary when the gate changes, tagged with the gate and the ECV it was run on', () => {
    expect(before.financials.monteCarlo?.gateNumber).toBe(3);

    const settled = settleProject({ ...before, stage: 'testing' }, before, NOW);

    expect(settled.gateNumber).toBe(4);
    expect(settled.financials.monteCarlo).toEqual({ ...before.financials.monteCarlo, ecv: before.financials.ecv });
    expect(currentMonteCarlo(settled.financials, 4)).toBeUndefined();
  });

  it('makes the Monte Carlo summary stale when an edit moves the ECV, and current again when it is undone', () => {
    const edited = settleProject({ ...before, financials: { ...before.financials, probabilityCommercialSuccess: 0.1 } }, before, NOW);
    expect(currentMonteCarlo(edited.financials, 3)).toBeUndefined();
    const undone = settleProject({ ...edited, financials: { ...edited.financials, probabilityCommercialSuccess: 0.6 } }, edited, NOW);
    expect(currentMonteCarlo(undone.financials, 3)).toBeDefined();
  });

  it('tags a summary saved before it carried a gate with the gate the project leaves', () => {
    const { gateNumber: _gate, ...legacySummary } = before.financials.monteCarlo!;
    const legacy = { ...before, financials: { ...before.financials, monteCarlo: legacySummary } };

    const settled = settleProject({ ...legacy, stage: 'testing' }, legacy, NOW);

    expect(settled.financials.monteCarlo).toEqual({ ...legacySummary, gateNumber: 3, ecv: before.financials.ecv });
  });

  it('keeps the Monte Carlo summary while the gate stays', () => {
    const settled = settleProject({ ...before, description: 'new' }, before, NOW);

    expect(currentMonteCarlo(settled.financials, 3)).toMatchObject(before.financials.monteCarlo!);
  });

  it('keeps a Monte Carlo summary saved before it carried a gate while the gate stays', () => {
    const { gateNumber: _gate, ...legacySummary } = before.financials.monteCarlo!;
    const legacy = { ...before, financials: { ...before.financials, monteCarlo: legacySummary } };
    const settled = settleProject({ ...legacy, description: 'new' }, legacy, NOW);

    expect(currentMonteCarlo(settled.financials, 3)).toMatchObject(legacySummary);
  });

  it('keeps a Monte Carlo summary run at another gate; it counts only there', () => {
    const stale = { ...before, financials: { ...before.financials, monteCarlo: { ...before.financials.monteCarlo!, gateNumber: 2 } } };
    const settled = settleProject({ ...stale, description: 'new' }, stale, NOW);

    expect(settled.financials.monteCarlo).toMatchObject(stale.financials.monteCarlo);
    expect(currentMonteCarlo(settled.financials, 3)).toBeUndefined();
  });

  it('re-derives financials when an input changes', () => {
    const edited = { ...before, financials: { ...before.financials, commercializationCost: 0 } };
    const settled = settleProject(edited, before, NOW);

    expect(settled.financials.ecv).toBe(calculateAllFinancials(edited.financials, 3).ecv);
    expect(settled.financials.ecv).toBeGreaterThan(before.financials.ecv!);
  });
});
