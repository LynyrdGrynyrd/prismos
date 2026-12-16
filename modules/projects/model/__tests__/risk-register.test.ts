import { describe, expect, it } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { PrismProjectSchema } from '../prism-project';
import { openRisksAcross, openRisksBySeverity, riskBand, riskSeverity, type ProjectRisk } from '../risk-register';
import type { RiskLevel } from '../prism-evaluation';

function risk(id: string, likelihood: RiskLevel, impact: RiskLevel, overrides: Partial<ProjectRisk> = {}): ProjectRisk {
  return { id, title: `Risk ${id}`, category: 'technical', likelihood, impact, status: 'open', createdAt: '2026-12-01T00:00:00.000Z', ...overrides };
}

describe('risk severity and band', () => {
  it.each([
    ['low', 'low', 1, 'low'],
    ['low', 'medium', 2, 'low'],
    ['medium', 'low', 2, 'low'],
    ['low', 'high', 3, 'medium'],
    ['high', 'low', 3, 'medium'],
    ['medium', 'medium', 4, 'medium'],
    ['medium', 'high', 6, 'high'],
    ['high', 'medium', 6, 'high'],
    ['high', 'high', 9, 'high'],
  ] as const)('likelihood %s by impact %s is %i, %s', (likelihood, impact, severity, band) => {
    expect(riskSeverity({ likelihood, impact })).toBe(severity);
    expect(riskBand({ likelihood, impact })).toBe(band);
  });
});

describe('openRisksBySeverity', () => {
  it('drops closed risks and puts the most severe first', () => {
    const risks = [risk('a', 'low', 'low'), risk('b', 'high', 'high', { status: 'closed' }), risk('c', 'medium', 'high'), risk('d', 'medium', 'medium')];

    expect(openRisksBySeverity(risks).map((r) => r.id)).toEqual(['c', 'd', 'a']);
  });

  it('breaks a tie on the higher impact, then the older risk', () => {
    const risks = [
      risk('likely', 'high', 'low'),
      risk('newer', 'low', 'high', { createdAt: '2026-12-03T00:00:00.000Z' }),
      risk('older', 'low', 'high', { createdAt: '2026-12-02T00:00:00.000Z' }),
    ];

    expect(openRisksBySeverity(risks).map((r) => r.id)).toEqual(['older', 'newer', 'likely']);
  });
});

describe('a project with risks', () => {
  it('loads with none when the record has no register', () => {
    const parsed = PrismProjectSchema.parse(makeProject({ id: 'p1' }));

    expect('risks' in parsed).toBe(false);
  });

  it('keeps a risk with every field, and refuses a review date that is not a day', () => {
    const full = risk('a', 'high', 'medium', { owner: 'Plant lead', mitigation: 'Second supplier', reviewDate: '2027-01-15' });

    expect(PrismProjectSchema.parse(makeProject({ id: 'p1', risks: [full] })).risks).toEqual([full]);
    expect(PrismProjectSchema.safeParse(makeProject({ id: 'p1', risks: [{ ...full, reviewDate: '15/01/2027' }] })).success).toBe(false);
  });
});

describe('openRisksAcross', () => {
  it("lists every project's open risks with its project, most severe first", () => {
    const projects = [
      { id: 'p1', risks: [risk('a', 'low', 'medium'), risk('b', 'high', 'high', { status: 'closed' })] },
      { id: 'p2' },
      { id: 'p3', risks: [risk('c', 'high', 'medium')] },
    ];

    expect(openRisksAcross(projects).map(({ project, risk: r }) => `${project.id}:${r.id}`)).toEqual(['p3:c', 'p1:a']);
  });
});
