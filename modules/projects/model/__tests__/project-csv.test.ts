/**
 * Unit tests for modules/projects/model/project-csv.ts
 *
 * Coverage targets: the template's columns come first, values are correct and import again, and
 * comma-quoting and formula guards work.
 */

import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { importProjectsFromCsv } from '@/composition/data/csv-import';
import { exportProjectsToCsv } from '../project-csv';
import { EVEN_PROBABILITIES, chancesUntouched } from '../new-project';
import { deriveFinancials } from '../project-lifecycle';
import type { PrismProject } from '../prism-project';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { applyPatch } from '@/shared/lib/patch';

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

describe('exportProjectsToCsv', () => {
  it('names the inputs as the import template does, in its order, then what PrismOS works out in words', () => {
    const header = exportProjectsToCsv([]).split(',');
    const template = readFileSync('public/prismos-import-template.csv', 'utf8').split(/\r?\n/)[0]!.split(',');
    expect(header.filter((name) => template.includes(name))).toEqual(template);
    expect(header.slice(0, 21)).toEqual([...template.slice(0, 18), 'start_date', 'next_gate_date', 'target_launch_date']);
    expect(header.slice(21, 27)).toEqual(['ECV', 'PI', 'Cost still ahead', 'Cost still ahead in', 'PRISM score', 'Ps (PRISM estimate) %']);
    // The import takes a file with both for an export of an older version.
    expect(header).not.toContain('id');
  });

  it('returns only the header line for empty array', () => {
    const csv = exportProjectsToCsv([]);
    const lines = csv.split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(1);
  });

  it('produces one data row per project plus header', () => {
    const projects = [makeProject({ id: 'p1' }), makeProject({ id: 'p2' }), makeProject({ id: 'p3' })];
    const lines = exportProjectsToCsv(projects).split('\n').filter((l) => l.length > 0);
    expect(lines).toHaveLength(4); // 1 header + 3 data rows
  });

  it('includes correct project field values in data row', () => {
    const project = makeProject({
      name: 'Robo-Picker',
      stage: 'development',
      gateNumber: 3,
      status: 'active',
      trl: 5,
      lead: 'Bob Cooper',
    });
    const csv = exportProjectsToCsv([project]);
    const dataRow = csv.split('\n')[1];

    expect(dataRow).toContain('Robo-Picker');
    expect(dataRow).toContain('development');
    expect(dataRow).toContain('3');
    expect(dataRow).toContain('active');
    expect(dataRow).toContain('5');
    expect(dataRow).toContain('Bob Cooper');
  });

  it('includes ECV value from financials', () => {
    const project = makeProject();
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('1112500');
  });

  it('includes tags as semicolon-separated values', () => {
    const project = makeProject({ tags: ['hardware', 'robotics', 'automation'] });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('hardware;robotics;automation');
  });

  it('uses empty string when productivityIndex is undefined', () => {
    const project = makeProject({
      financials: applyPatch({ ...makeProject().financials }, { productivityIndex: undefined }),
    });
    const csv = exportProjectsToCsv([project]);
    const lines = csv.split('\n');
    const headers = lines[0]!.split(',');
    const piIndex = headers.indexOf('PI');
    expect(piIndex).toBeGreaterThan(-1);
    const dataRow = lines[1]!.split(',');
    expect(dataRow[piIndex]).toBe('');
  });

  it('uses empty string for the PRISM score and Ps without an evaluation', () => {
    const project = makeProject({ prismEvaluations: [] });
    const csv = exportProjectsToCsv([project]);
    const headers = csv.split('\n')[0]!.split(',');
    const scoreIdx = headers.indexOf('PRISM score');
    const psIdx = headers.indexOf('Ps (PRISM estimate) %');
    const dataRow = csv.split('\n')[1]!.split(',');
    expect(dataRow[scoreIdx]).toBe('');
    expect(dataRow[psIdx]).toBe('');
  });

  it('leaves PRISM score and Ps blank until all 7 criteria are scored', () => {
    const project = makeProject({
      prismEvaluations: [
        {
          id: 'eval-partial',
          projectId: 'proj-1',
          name: 'Initial Evaluation',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: { PA: 9 }, scoredCriteria: 1, totalScore: null, ps: null, psModel: 'lookup' },
          createdAt: '2025-01-01T00:00:00.000Z',
          updatedAt: '2025-01-01T00:00:00.000Z',
        },
      ],
    });
    const [header, dataRow] = exportProjectsToCsv([project]).split(/\r?\n/).map((line) => line.split(','));
    expect(dataRow![header!.indexOf('PRISM score')]).toBe('');
    expect(dataRow![header!.indexOf('Ps (PRISM estimate) %')]).toBe('');
  });

  it('picks the most recent evaluation when multiple exist', () => {
    const project = makeProject({
      prismEvaluations: [
        {
          id: 'eval-old',
          projectId: 'proj-1',
          name: 'Old Review',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 40.0, ps: 30.0, psModel: 'lookup' },
          createdAt: '2025-01-01T00:00:00.000Z',
          updatedAt: '2025-01-01T00:00:00.000Z',
        },
        {
          id: 'eval-new',
          projectId: 'proj-1',
          name: 'New Review',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 72.5, ps: 66.0, psModel: 'lookup' },
          createdAt: '2025-06-01T00:00:00.000Z',
          updatedAt: '2025-06-01T00:00:00.000Z',
        },
      ],
    });
    const csv = exportProjectsToCsv([project]);
    // Most recent evaluation (72.5 / 66.0) should appear, not the old one (40.0 / 30.0)
    expect(csv).toContain('72.5');
    expect(csv).toContain('66');
    expect(csv).not.toContain('40');
    expect(csv).not.toContain('30');
  });

  it('exports no PRISM score or Ps for an AI-adoption project, even one keeping an evaluation', () => {
    const project = makeProject({
      trackType: 'ai-adoption',
      processVariant: 'rapid',
      gateNumber: 2,
      prismEvaluations: [
        {
          id: 'eval-left',
          projectId: 'proj-1',
          name: 'From the commercial track',
          mode: 'individual',
          raters: [],
          raterScores: [],
          calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 72.5, ps: 66.0, psModel: 'lookup' },
          createdAt: '2025-06-01T00:00:00.000Z',
          updatedAt: '2025-06-01T00:00:00.000Z',
        },
      ],
    });
    const [header, dataRow] = exportProjectsToCsv([project]).split('\n').map((line) => line.split(','));
    expect(dataRow![header!.indexOf('PRISM score')]).toBe('');
    expect(dataRow![header!.indexOf('Ps (PRISM estimate) %')]).toBe('');
  });

  it('wraps cell values containing commas in double-quotes', () => {
    const project = makeProject({ name: 'Project, With Comma' });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('"Project, With Comma"');
  });

  it('escapes double-quotes inside cell values', () => {
    const project = makeProject({ name: 'Project "Alpha"' });
    const csv = exportProjectsToCsv([project]);
    expect(csv).toContain('"Project ""Alpha"""');
  });

  it('still quotes a formula-guarded cell that holds a comma', () => {
    const csv = exportProjectsToCsv([makeProject({ name: '-20C impact, cold' })]);
    expect(csv.split('\n')[1]).toContain(`"'-20C impact, cold",`);
  });

  it('guards cells that start with a tab or carriage return', () => {
    const row = exportProjectsToCsv([makeProject({ name: '\tcmd', lead: '\rcmd' })]).split('\n').slice(1).join('\n');
    expect(row).toContain("'\tcmd,");
    expect(row).toContain(`,"'\rcmd",`);
  });
});

describe('exportProjectsToCsv commercialization columns', () => {
  const header = () => exportProjectsToCsv([]).split('\n')[0]!.split(',');
  const cells = (project: PrismProject) => {
    const names = header();
    const values = exportProjectsToCsv([project]).split('\n')[1]!.split(',');
    return Object.fromEntries(names.map((n, i) => [n, values[i]]));
  };

  it('writes raw codes, counts and ISO dates', () => {
    const row = cells(
      makeProject({
        mrl: 4,
        scaleUpStage: 'pilot',
        endMarkets: ['packaging', 'healthcare'],
        sustainability: ['recycled-content'],
        okrIds: ['okr-a', 'okr-b'],
        keyResultIds: ['okr-a-kr-1', 'okr-b-kr-2'],
        nextGateDate: '2027-03-10',
        targetLaunchDate: '2027-09-15',
        lcaStatus: 'preliminary',
        customerQualifications: [
          {
            id: 'q1',
            customer: 'Acme',
            stage: 'lab-trial',
            trials: [
              { id: 't1', date: '2026-10-01', grade: 'A', result: 'pass' },
              { id: 't2', date: '2026-11-01', grade: 'B', result: 'fail' },
            ],
          },
          { id: 'q2', customer: 'Beta', stage: 'plant-trial', trials: [{ id: 't3', date: '2026-11-02', grade: 'A', result: 'pass' }] },
        ],
      }),
    );
    expect(row).toMatchObject({
      MRL: '4',
      'Scale-up stage': 'pilot',
      'End markets': 'packaging;healthcare',
      Sustainability: 'recycled-content',
      'Objective ids': 'okr-a;okr-b',
      'Key result ids': 'okr-a-kr-1;okr-b-kr-2',
      'Customers in qualification': '2',
      'Furthest qualification stage': 'plant-trial',
      'Trials logged': '3',
      'Trials passed': '2',
      next_gate_date: '2027-03-10',
      target_launch_date: '2027-09-15',
      'Actual launch date': '',
      'Kill reason': '',
      LCA: 'preliminary',
    });
  });

  it('leaves unset fields empty and counts zero customers as 0', () => {
    expect(cells(makeProject())).toMatchObject({
      MRL: '',
      'Scale-up stage': '',
      'End markets': '',
      'Objective ids': '',
      'Key result ids': '',
      'Customers in qualification': '0',
      'Furthest qualification stage': '',
      'Trials logged': '0',
      'Trials passed': '0',
    });
  });
});

describe('exportProjectsToCsv numbers', () => {
  const cells = (project: PrismProject) => {
    const [names, values] = exportProjectsToCsv([project]).split('\n').map((line) => line.split(','));
    return Object.fromEntries(names!.map((name, i) => [name, values![i]]));
  };
  const base = makeProject();

  it('have the decimals the screens show', () => {
    const financials = { ...base.financials, ecv: 322400.00000000023, resourcesRemaining: 1_799_999.9999999998, productivityIndex: 0.6180555555555556, pv: 7_999_999.999999999, devCost: 0.1 + 0.2, probabilityDevelopmentSuccess: 0.30000000000000004 };
    const evaluation = {
      id: 'e', projectId: 'proj-1', name: 'E', mode: 'individual' as const, raters: [], raterScores: [],
      calculations: { mainScores: {}, scoredCriteria: 7, totalScore: 67.87333333333333, ps: 64.6, psModel: 'lookup' as const },
      createdAt: '2025-01-01T00:00:00.000Z', updatedAt: '2025-01-01T00:00:00.000Z',
    };
    expect(cells({ ...base, financials, prismEvaluations: [evaluation] })).toMatchObject({
      ECV: '322400', 'Cost still ahead': '1800000', PI: '0.62', 'PRISM score': '67.9', 'Ps (PRISM estimate) %': '65', payoff_pv: '8000000', development_cost: '0.3', prob_development: '0.3',
    });
  });

  it('are blank where nobody entered any: a payoff without a cash flow, a cost, and the chances a new project starts with', () => {
    const row = cells({ ...base, financials: { ...base.financials, ...EVEN_PROBABILITIES, cashFlows: [], pv: 0, devCost: 0, validationCost: 0, zeroCosts: ['validationCost'] } });
    expect(row).toMatchObject({ payoff_pv: '', development_cost: '', validation_cost: '0', prob_feasibility: '', prob_development: '', prob_validation: '', prob_commercial_success: '' });
  });
});

describe('an exported file, imported again', () => {
  const imported = (projects: PrismProject[]) => {
    const result = importProjectsFromCsv(exportProjectsToCsv(projects), 'portfolio-1', 0.05);
    if (!('projects' in result)) throw new Error(JSON.stringify(result));
    return result.projects;
  };

  it('gives a full-process project back with its inputs and its ECV', () => {
    const [back] = imported([makeProject({ name: '=Robo-Picker, "v2"', description: 'Two\nlines', innovationType: 'transformational', status: 'on-hold' })]);
    expect(back).toMatchObject({
      name: '=Robo-Picker, "v2"', description: 'Two\nlines', stage: 'development', gateNumber: 3, status: 'on-hold', innovationType: 'transformational',
      trl: 4, sponsor: 'Jane Sponsor', lead: 'John Lead',
      financials: { devCost: 600_000, validationCost: 700_000, commercializationCost: 500_000, feasibilityCost: 100_000, probabilityDevelopmentSuccess: 0.625, probabilityValidationSuccess: 0.8, probabilityCommercialSuccess: 0.6, probabilityFeasibilitySuccess: 0.8 },
    });
    expect(deriveFinancials(back!).ecv).toBeCloseTo(1_112_500, 0);
  });

  it('leaves chances nobody entered as chances nobody entered', () => {
    const base = makeProject();
    const [back] = imported([{ ...base, financials: { ...base.financials, ...EVEN_PROBABILITIES } }]);
    expect(chancesUntouched(back!.financials)).toBe(true);
  });
});

describe('exportProjectsToCsv with no ECV (Gate 1)', () => {
  it('writes an empty ECV cell, not "null"', () => {
    const project = makeProject({
      gateNumber: 1,
      financials: applyPatch({ ...makeProject().financials, ecv: null }, { productivityIndex: undefined }),
    });
    const csv = exportProjectsToCsv([project]);
    expect(csv).not.toContain('null');
  });
});
