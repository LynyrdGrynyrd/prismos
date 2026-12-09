import { describe, expect, it } from 'vitest';
import { DEMO_PROJECTS } from '@/composition/demo/demo-portfolio';
import { calculateAllFinancials } from '@/modules/financials/model';
import { isActiveProject, nextGateNumber, settleProject } from '../project-lifecycle';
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

describe('nextGateNumber', () => {
  it('keeps the stored gate while the stage is unchanged', () => {
    expect(nextGateNumber({ stage: 'business-case', gateNumber: 2 }, 'business-case')).toBe(2);
  });

  it("gives the new stage's gate when the stage changes", () => {
    expect(nextGateNumber({ stage: 'business-case', gateNumber: 2 }, 'testing')).toBe(4);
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

  it('keeps a gate the edit set together with the stage', () => {
    const settled = settleProject({ ...before, stage: 'testing', gateNumber: 5 }, before, NOW);

    expect(settled.gateNumber).toBe(5);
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

  it('re-derives financials when an input changes', () => {
    const edited = { ...before, financials: { ...before.financials, commercializationCost: 0 } };
    const settled = settleProject(edited, before, NOW);

    expect(settled.financials.ecv).toBe(calculateAllFinancials(edited.financials, 3).ecv);
    expect(settled.financials.ecv).toBeGreaterThan(before.financials.ecv!);
  });
});
