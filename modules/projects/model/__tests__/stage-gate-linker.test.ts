import { describe, expect, it } from 'vitest';
import { getStageLabel } from '../stage-gate-linker';
import { stagesFor } from '../stage-gate-map';

describe('getStageLabel', () => {
  it('names the stages a RAPID project passes through by RAPID', () => {
    expect(stagesFor('rapid').map((stage) => getStageLabel(stage, 'rapid'))).toEqual([
      'AI Idea',
      'Due Diligence and Business Case (Stage 1)',
      'Acquisition and Testing (Stage 2)',
      'Pilot (Stage 3)',
      'Scale to Production (Stage 4)',
      'Ongoing Production',
    ]);
  });

  it('keeps the stage-gate names for every other variant', () => {
    expect(getStageLabel('business-case', 'full')).toBe('Business Case');
    expect(getStageLabel('business-case')).toBe('Business Case');
  });
});
