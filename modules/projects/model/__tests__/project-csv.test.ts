/**
 * Unit tests for modules/projects/model/project-csv.ts
 *
 * Coverage targets: header row present, values correct, comma-quoting and formula guards work.
 */

import { describe, it, expect } from 'vitest';
import { exportProjectsToCsv } from '../project-csv';
import type { PrismProject } from '../prism-project';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { applyPatch } from '@/shared/lib/patch';

// ---------------------------------------------------------------------------
// CSV export
// ---------------------------------------------------------------------------

describe('exportProjectsToCsv', () => {
  it('returns header row as first line', () => {
    const csv = exportProjectsToCsv([]);
    const firstLine = csv.split('\n')[0];
    expect(firstLine).toContain('id');
    expect(firstLine).toContain('name');
    expect(firstLine).toContain('ecv');
    expect(firstLine).toContain('latestPrismScore');
    expect(firstLine).toContain('latestPs');
    expect(firstLine).toContain('productivityIndex');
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

    expect(dataRow).toContain('proj-1');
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
    // Column positions: productivityIndex is index 14 (0-based)
    const headers = lines[0]!.split(',');
    const piIndex = headers.indexOf('productivityIndex');
    expect(piIndex).toBeGreaterThan(-1);
    const dataRow = lines[1]!.split(',');
    expect(dataRow[piIndex]).toBe('');
  });

  it('uses empty string for latestPrismScore and latestPs when no evaluations', () => {
    const project = makeProject({ prismEvaluations: [] });
    const csv = exportProjectsToCsv([project]);
    const headers = csv.split('\n')[0]!.split(',');
    const scoreIdx = headers.indexOf('latestPrismScore');
    const psIdx = headers.indexOf('latestPs');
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
    expect(dataRow![header!.indexOf('latestPrismScore')]).toBe('');
    expect(dataRow![header!.indexOf('latestPs')]).toBe('');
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

  it('exports no PRISM score or Ps for an AI-adoption project, even one keeping an evaluation (S-11)', () => {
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
    expect(dataRow![header!.indexOf('latestPrismScore')]).toBe('');
    expect(dataRow![header!.indexOf('latestPs')]).toBe('');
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
    expect(csv.split('\n')[1]).toContain(`,"'-20C impact, cold",`);
  });

  it('guards cells that start with a tab or carriage return', () => {
    const row = exportProjectsToCsv([makeProject({ name: '\tcmd', lead: '\rcmd' })]).split('\n').slice(1).join('\n');
    expect(row).toContain(",'\tcmd,");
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

  it('keeps the original columns first and appends the new ones', () => {
    expect(header().slice(0, 2)).toEqual(['id', 'name']);
    expect(header().slice(18, 20)).toEqual(['createdAt', 'updatedAt']);
    expect(header().slice(20)).toEqual([
      'mrl',
      'scaleUpStage',
      'endMarkets',
      'sustainability',
      'okrIds',
      'keyResultIds',
      'qualificationCustomers',
      'qualificationFurthestStage',
      'trialsLogged',
      'trialsPassed',
      'nextGateDate',
      'targetLaunchDate',
      'actualLaunchDate',
      'lcaStatus',
    ]);
  });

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
      mrl: '4',
      scaleUpStage: 'pilot',
      endMarkets: 'packaging;healthcare',
      sustainability: 'recycled-content',
      okrIds: 'okr-a;okr-b',
      keyResultIds: 'okr-a-kr-1;okr-b-kr-2',
      qualificationCustomers: '2',
      qualificationFurthestStage: 'plant-trial',
      trialsLogged: '3',
      trialsPassed: '2',
      nextGateDate: '2027-03-10',
      targetLaunchDate: '2027-09-15',
      actualLaunchDate: '',
      lcaStatus: 'preliminary',
    });
  });

  it('leaves unset fields empty and counts zero customers as 0', () => {
    expect(cells(makeProject())).toMatchObject({
      mrl: '',
      scaleUpStage: '',
      endMarkets: '',
      okrIds: '',
      keyResultIds: '',
      qualificationCustomers: '0',
      qualificationFurthestStage: '',
      trialsLogged: '0',
      trialsPassed: '0',
    });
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
