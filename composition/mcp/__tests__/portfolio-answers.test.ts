import { describe, expect, it } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import type { GateReviewRecord } from '@/modules/gates/model';
import type { PrismProject } from '@/modules/projects/model';
import { getProject, listGateReviews, listProjects, listRisks, portfolioSummary, settled, type PortfolioData } from '../portfolio-answers';

const cooper = DEMO_SETS.find(({ projects }) => projects.some(({ id }) => id === 'proj-robo-picker'))!;
const roboPicker = cooper.projects.find(({ id }) => id === 'proj-robo-picker')!;

const withProjects = (projects: PrismProject[], rest: Partial<PortfolioData> = {}): PortfolioData =>
  settled({ projects, ideas: [], portfolio: null, gateReviews: [], ...rest });

describe('what the MCP server answers', () => {
  it("gives Cooper's Robo-Picker its $1,112,500, whatever the file says", () => {
    const stale = { ...roboPicker, financials: { ...roboPicker.financials, ecv: 5, productivityIndex: 9 } };
    expect(getProject(withProjects([stale]), 'proj-robo-picker').project).toMatchObject({ ecv: 1_112_500, productivityIndex: 0.62, resourcesRemaining: 1_800_000, rank: 1, noRankReason: null });
  });

  it('says why a number is missing instead of giving a zero', () => {
    const early = { ...roboPicker, id: 'early', stage: 'discovery' as const, gateNumber: 1, prismEvaluations: [] };
    const adoption = { ...roboPicker, id: 'adoption', trackType: 'ai-adoption' as const, processVariant: 'rapid' as const };
    const uncosted = { ...roboPicker, id: 'uncosted', financials: { ...roboPicker.financials, validationCost: 0 } };
    const killed = { ...roboPicker, id: 'killed', status: 'killed' as const };
    const { projects } = listProjects(withProjects([early, adoption, uncosted, killed]), {});
    const byId = Object.fromEntries(projects.map((project) => [project.id, project]));
    expect(byId['early']).toMatchObject({ ecv: null, noEcvReason: 'Too early at Gate 1', rank: null, prismScore: null, psPrismEstimate: null });
    expect(byId['adoption']).toMatchObject({ ecv: null, noEcvReason: 'Not computed for AI-adoption projects', productivityIndex: null, prismScore: null });
    expect(byId['uncosted']).toMatchObject({ rank: null, noRankReason: 'Testing cost not entered' });
    expect(byId['killed']).toMatchObject({ rank: null, noRankReason: 'Not an open project' });
    expect(getProject(withProjects([uncosted]), 'uncosted').project.costs).toContainEqual({ name: 'Testing', estimate: null, spent: null });
  });

  it('says why a project was killed, or where it went, and still calls it killed', () => {
    const sold = { ...roboPicker, id: 'sold', name: 'Sold', status: 'killed' as const, killReason: 'licensed-out' as const };
    const old = { ...roboPicker, id: 'old', name: 'Old', status: 'killed' as const };
    const after = { stage: 'development', gateNumber: 3, status: 'killed', killReason: 'market' } as const;
    const review: GateReviewRecord = { id: 'a', projectId: 'sold', gateNumber: 4, decision: 'kill', rationale: 'No buyer yet', reviewDate: '2026-01-05', attendees: [], deliverables: [], mustMeet: [], shouldMeet: [], createdAt: '2026-01-05T00:00:00Z', updatedAt: '' };
    const data = withProjects([sold, old, roboPicker], { gateReviews: [{ ...review, after }, { ...review, id: 'b', projectId: 'old' }] });

    const { projects } = listProjects(data, {});
    expect(Object.fromEntries(projects.map(({ id, status, killReason }) => [id, [status, killReason]]))).toEqual({
      sold: ['killed', 'licensed-out'], old: ['killed', null], 'proj-robo-picker': ['active', null],
    });
    expect(listProjects(data, { status: 'killed' }).projects).toHaveLength(2);
    expect(portfolioSummary(data).byStatus).toEqual({ killed: 2, active: 1 });
    // The review keeps what the meeting decided; the project was licensed out since.
    expect(getProject(data, 'sold').gateReviews).toMatchObject([{ decision: 'kill', killReason: 'market' }]);
    expect(getProject(data, 'old').gateReviews).toMatchObject([{ decision: 'kill', killReason: null }]);
  });

  it('puts the best rank first and narrows by status and stage', () => {
    const data = withProjects(cooper.projects);
    const ranks = listProjects(data, {}).projects.flatMap(({ rank }) => rank ?? []);
    expect(ranks).toEqual(ranks.map((_, i) => i + 1));
    expect(ranks.length).toBeGreaterThan(1);
    const development = listProjects(data, { stage: 'development', status: 'active' }).projects;
    expect(development.length).toBeGreaterThan(0);
    expect(development.every(({ stage, status }) => stage === 'development' && status === 'active')).toBe(true);
  });

  it('finds a project by its name in any case, and asks for an id when two share one', () => {
    const data = withProjects([roboPicker]);
    expect(getProject(data, ` ${roboPicker.name.toUpperCase()} `).project.id).toBe('proj-robo-picker');
    expect(() => getProject(data, 'Nothing')).toThrow('No project is called “Nothing”');
    expect(() => getProject(withProjects([roboPicker, { ...roboPicker, id: 'twin' }]), roboPicker.name)).toThrow('Ask by id: proj-robo-picker, twin.');
  });

  it('adds up only what is open', () => {
    const killed = { ...roboPicker, id: 'killed', status: 'killed' as const };
    expect(portfolioSummary(withProjects([roboPicker, killed]))).toMatchObject({ projects: 2, openProjects: 1, totalEcv: 1_112_500, projectsWithEcv: 1, openByStage: { [roboPicker.stage]: 1 }, byStatus: { active: 1, killed: 1 } });
  });

  it('lists the open risks of open projects, the most severe first', () => {
    const risk = { id: 'r', title: 'Late tooling', category: 'schedule' as const, likelihood: 'low' as const, impact: 'low' as const, status: 'open' as const, createdAt: '2026-01-01T00:00:00Z' };
    const risky = { ...roboPicker, risks: [risk, { ...risk, id: 's', title: 'Resin price', likelihood: 'high' as const, impact: 'high' as const }, { ...risk, id: 't', title: 'Solved', status: 'closed' as const }] };
    const { risks } = listRisks(withProjects([risky, { ...risky, id: 'killed', status: 'killed' }]));
    expect(risks.map(({ title, band }) => [title, band])).toEqual([['Resin price', 'high'], ['Late tooling', 'low']]);
  });

  it("tells a project's assumptions apart from its risks, and counts them in no risk figure", () => {
    const risk = { id: 'r', title: 'Late tooling', category: 'schedule' as const, likelihood: 'high' as const, impact: 'high' as const, status: 'open' as const, createdAt: '2026-01-01T00:00:00Z' };
    const assumptions = [
      { id: 'a', text: 'Converters pay the premium', gate: 3, result: { held: false, note: '1 of 5 would', at: '2026-03-01T00:00:00Z' }, createdAt: '2026-01-01T00:00:00Z' },
      { id: 'b', text: 'No new air permit', gate: 4, test: 'Ask the agency', owner: 'Kenji', createdAt: '2026-01-01T00:00:00Z' },
      { id: 'c', text: 'The line holds its yield', gate: 3, result: { held: true, at: '2026-02-01T00:00:00Z' }, createdAt: '2026-01-02T00:00:00Z' },
    ];
    const data = withProjects([{ ...roboPicker, risks: [risk], assumptions }]);
    const answer = getProject(data, roboPicker.id);
    expect(answer.risks).toHaveLength(1);
    expect(answer.project.openRisks).toBe(1);
    expect(portfolioSummary(data).openRisksByBand).toEqual({ high: 1 });
    expect(listRisks(data).risks).toHaveLength(1);
    expect(answer.assumptions).toEqual([
      { text: 'No new air permit', gate: 4, test: 'Ask the agency', owner: 'Kenji', result: 'untested', note: null, answeredAt: null },
      { text: 'Converters pay the premium', gate: 3, test: null, owner: null, result: 'proved-wrong', note: '1 of 5 would', answeredAt: '2026-03-01T00:00:00Z' },
      { text: 'The line holds its yield', gate: 3, test: null, owner: null, result: 'held-up', note: null, answeredAt: '2026-02-01T00:00:00Z' },
    ]);
  });

  it('lists the gate decisions, the latest first, for all projects or one', () => {
    const review = { projectId: 'proj-robo-picker', gateNumber: 3, attendees: [], deliverables: [], mustMeet: [], shouldMeet: [], rationale: 'Strong case', updatedAt: '' };
    const gateReviews = [
      { ...review, id: 'a', decision: 'go' as const, reviewDate: '2026-01-05', createdAt: '2026-01-05T00:00:00Z' },
      { ...review, id: 'b', projectId: 'other', decision: 'hold' as const, reviewDate: '2026-03-05', createdAt: '2026-03-05T00:00:00Z' },
    ];
    const data = withProjects([roboPicker, { ...roboPicker, id: 'other', name: 'Other' }], { gateReviews });
    expect(listGateReviews(data).gateReviews.map(({ project, decision }) => [project, decision])).toEqual([['Other', 'hold'], [roboPicker.name, 'go']]);
    expect(listGateReviews(data, 'other').gateReviews).toHaveLength(1);
  });
});
