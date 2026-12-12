import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { calculateAllFinancials } from '@/modules/financials/model';
import { isActiveProject, nextGateNumber, reviewedGate, settleProject } from '../project-lifecycle';
import type { PrismProject } from '../prism-project';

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

describe('reviewedGate', () => {
  it('is the gate that closes the stage, active or not, else the last gate passed', () => {
    expect(reviewedGate({ processVariant: 'full', stage: 'development', gateNumber: 3 })).toBe(4);
    expect(reviewedGate({ processVariant: 'full', stage: 'testing', gateNumber: 4 })).toBe(5);
    // Lite skips Gates 2 and 4: Gate 3 closes Business Case, and no gate closes Scoping, so Gate 1 stands.
    expect(reviewedGate({ processVariant: 'lite', stage: 'business-case', gateNumber: 1 })).toBe(3);
    expect(reviewedGate({ processVariant: 'lite', stage: 'scoping', gateNumber: 1 })).toBe(1);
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

  it('keeps a gate the edit set on purpose, even one equal to before (SM-15)', () => {
    expect(settleProject({ ...before, stage: 'testing', gateNumber: 5 }, before, NOW, { gateEdited: true }).gateNumber).toBe(5);
    expect(settleProject({ ...before, stage: 'testing' }, before, NOW, { gateEdited: true }).gateNumber).toBe(3);
  });

  it('re-derives the gate from the map when the edit did not set it', () => {
    expect(settleProject({ ...before, stage: 'testing', gateNumber: 5 }, before, NOW).gateNumber).toBe(4);
  });

  it('moves the gate when the process variant changes (SM-08)', () => {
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

  it('records when a project is completed, and clears it on reopen', () => {
    const completed = settleProject({ ...before, status: 'completed' }, before, NOW);
    expect(completed.completedAt).toBe(NOW);
    expect(completed.killedAt).toBeUndefined();

    const reopened = settleProject({ ...completed, status: 'active' }, completed, '2026-12-10T00:00:00.000Z');
    expect(reopened.completedAt).toBeUndefined();
  });

  it('clears the post-launch review flags when the stage leaves post-launch (G-06)', () => {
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

  it('keeps the Monte Carlo summary, tagged with its gate, when the gate changes (G-09)', () => {
    expect(before.financials.monteCarlo?.gateNumber).toBe(3);

    const settled = settleProject({ ...before, stage: 'testing' }, before, NOW);

    expect(settled.gateNumber).toBe(4);
    expect(settled.financials.monteCarlo).toEqual(before.financials.monteCarlo);
  });

  it('tags a summary saved before it carried a gate with the gate the project leaves (G-09)', () => {
    const { gateNumber: _gate, ...legacySummary } = before.financials.monteCarlo!;
    const legacy = { ...before, financials: { ...before.financials, monteCarlo: legacySummary } };

    const settled = settleProject({ ...legacy, stage: 'testing' }, legacy, NOW);

    expect(settled.financials.monteCarlo).toEqual({ ...legacySummary, gateNumber: 3 });
  });

  it('keeps the Monte Carlo summary while the gate stays (G-09)', () => {
    const settled = settleProject({ ...before, description: 'new' }, before, NOW);

    expect(settled.financials.monteCarlo).toEqual(before.financials.monteCarlo);
  });

  it('keeps a Monte Carlo summary saved before it carried a gate while the gate stays (G-09)', () => {
    const { gateNumber: _gate, ...legacySummary } = before.financials.monteCarlo!;
    const legacy = { ...before, financials: { ...before.financials, monteCarlo: legacySummary } };
    const settled = settleProject({ ...legacy, description: 'new' }, legacy, NOW);

    expect(settled.financials.monteCarlo).toEqual(legacySummary);
  });

  it('keeps a Monte Carlo summary run at another gate; it counts only there (G-09)', () => {
    const stale = { ...before, financials: { ...before.financials, monteCarlo: { ...before.financials.monteCarlo!, gateNumber: 2 } } };
    const settled = settleProject({ ...stale, description: 'new' }, stale, NOW);

    expect(settled.financials.monteCarlo).toEqual(stale.financials.monteCarlo);
  });

  it('re-derives financials when an input changes', () => {
    const edited = { ...before, financials: { ...before.financials, commercializationCost: 0 } };
    const settled = settleProject(edited, before, NOW);

    expect(settled.financials.ecv).toBe(calculateAllFinancials(edited.financials, 3).ecv);
    expect(settled.financials.ecv).toBeGreaterThan(before.financials.ecv!);
  });
});
