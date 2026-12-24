import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import type { ScorecardRecord } from '@/modules/strategy/model';
import type { GateReviewRecord } from '../gate-review';
import { gateSheet } from '../gate-sheet';

const TODAY = '2026-12-24';
/** In development after Gate 3: the sheet is for Gate 4. */
const project = makeProject();
const TEMPLATES = { '4': { mustMeet: ['Trials passed'], shouldMeet: [] } };

function review(id: string, overrides: Partial<GateReviewRecord> = {}): GateReviewRecord {
  return {
    id, projectId: project.id, gateNumber: 3, reviewDate: '2026-02-24', attendees: [], deliverables: [],
    decision: 'go', rationale: 'Go.', mustMeet: [], shouldMeet: [],
    createdAt: '2026-02-24T10:00:00.000Z', updatedAt: '2026-02-24T10:00:00.000Z', ...overrides,
  };
}
const sheet = (p = project, reviews: GateReviewRecord[] = [], scorecards: ScorecardRecord[] = []) =>
  gateSheet(p, { reviews, scorecards, templates: TEMPLATES, today: TODAY });

describe('gateSheet', () => {
  it('is for the gate the next review decides, with its criteria', () => {
    expect(sheet()).toMatchObject({ gate: 4, criteria: TEMPLATES['4'], decided: null, impact: null, nextReview: null });
  });

  it("ticks this project's latest decision only when it was taken at this gate", () => {
    const hold = review('hold', { gateNumber: 4, decision: 'hold', createdAt: '2026-11-20T10:00:00.000Z' });
    expect(sheet(project, [hold, review('g3')]).decided?.id).toBe('hold');
    expect(sheet(project, [review('g3')]).decided).toBeNull();
    expect(sheet(project, [{ ...hold, projectId: 'other' }]).decided).toBeNull();
    // A later decision at another gate leaves this gate's boxes blank.
    expect(sheet(project, [hold, review('later', { createdAt: '2026-12-01T10:00:00.000Z' })]).decided).toBeNull();
  });

  it('lists the conditions still to meet, and none once the project has stopped', () => {
    const conditions = [
      { id: 'c1', text: 'Plant trial', owner: 'Priya', dueDate: '2026-09-30' },
      { id: 'c2', text: 'Food-contact letter', owner: 'Sam', dueDate: '2026-09-30', metAt: '2026-08-01T00:00:00Z' },
    ];
    const conditional = review('g3', { decision: 'conditional-go', conditions });
    expect(sheet(project, [conditional]).conditions.map(({ condition, status }) => [condition.id, status])).toEqual([['c1', 'overdue']]);
    expect(sheet({ ...project, status: 'killed' }, [conditional]).conditions).toEqual([]);
  });

  it('takes each checklist from the latest review that answered it', () => {
    const asked = review('g3', { supplyCheck: [{ item: 'regional-sourcing', answer: 'no' }] });
    const later = review('hold', { gateNumber: 4, decision: 'hold', supplyCheck: [], createdAt: '2026-11-20T10:00:00.000Z' });
    expect(sheet(project, [later, asked])).toMatchObject({ supplyReview: { id: 'g3' }, ecoReview: null });
  });

  it('plans the next review on its date, until that has passed', () => {
    expect(sheet({ ...project, nextGateDate: TODAY }).nextReview).toBe(TODAY);
    expect(sheet({ ...project, nextGateDate: '2026-12-23' }).nextReview).toBeNull();
    expect(sheet({ ...project, nextGateDate: TODAY, status: 'completed' }).nextReview).toBeNull();
  });

  it("shows this gate's SPARK for an AI tool, beside the last complete one while it is under way", () => {
    const tool = makeProject({ trackType: 'ai-adoption', processVariant: 'rapid', gateNumber: 2 });
    const spark = (gateNumber: number, scores: Record<string, number>): ScorecardRecord => ({
      id: `sc-${gateNumber}`, projectId: tool.id, kind: 'spark-2025', gateNumber,
      raters: [{ id: 'g', name: 'Gatekeeper', role: 'gatekeeper', scores, scoredAt: '2026-11-01T00:00:00.000Z' }],
      createdAt: '2026-11-01T00:00:00.000Z', updatedAt: '2026-11-01T00:00:00.000Z',
    });
    const all = (score: number) => Object.fromEntries(['alignment', 'impact', 'feasibility', 'data', 'cost', 'implementation', 'ethics'].map((id) => [id, score]));
    expect(sheet(tool, [], [spark(2, all(2)), spark(3, { alignment: 8 })]).scorecards).toEqual([
      { term: 'SPARK (Gate 2)', value: '20.0 of 100' },
      { term: 'SPARK (Gate 3)', value: '1 of 7 scored' },
    ]);
    expect(sheet(tool, [], [spark(3, all(7))]).scorecards).toEqual([{ term: 'SPARK (Gate 3)', value: '70.0 of 100' }]);
  });
});
