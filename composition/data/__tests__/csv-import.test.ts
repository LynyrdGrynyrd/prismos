import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { calculateAllFinancials } from '@/modules/financials/model/financial-calculator';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { PROJECT_NAME_MAX } from '@/modules/projects/model';

import { importProjectsFromCsv } from '../csv-import';

const TEMPLATE = fs.readFileSync(path.resolve(process.cwd(), 'public/prismos-import-template.csv'), 'utf-8');

function projectsOf(text: string) {
  const result = importProjectsFromCsv(text, 'portfolio-1', 0.05);
  if ('error' in result) throw new Error(result.error);
  return result.projects;
}

/** One RFC 4180 cell. */
const cell = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

describe('importProjectsFromCsv', () => {
  it('imports the template with PV = expected_revenue and the gate ECV from its inputs', () => {
    const [alpha, beta] = projectsOf(TEMPLATE);

    expect(alpha).toMatchObject({ name: 'Example Project Alpha', stage: 'discovery', gateNumber: 1, trl: 3 });
    expect(calculateAllFinancials(alpha!.financials, alpha!.gateNumber).pv).toBe(5_000_000);
    expect(beta).toMatchObject({ name: 'Example Project Beta', stage: 'development', gateNumber: 3, trl: 5 });
    // Gate 3: S × Ps − C × Pt − V × Pd − D, with Pt = 0.5 × 0.7 and Ps = 0.4 × Pt.
    expect(calculateAllFinancials(beta!.financials, beta!.gateNumber).ecv).toBeCloseTo(-920_000, 0);
  });

  // Handoff block 5: probabilities in the file are entered estimates; blank ones stay the defaults.
  it('records when the probabilities were entered for a row that gives them, and not for one that leaves them blank', () => {
    const [header = '', row = ''] = TEMPLATE.split(/\r?\n/);
    const names = header.split(',');
    const blank = row.split(',');
    for (const column of ['prob_technical_success', 'prob_commercial_success', 'prob_market_validation', 'prob_feasibility']) {
      blank[names.indexOf(column)] = '';
    }
    const [given, defaults] = projectsOf([header, row, blank.join(',')].join('\n'));

    expect(given?.financials.probabilitiesSetAt).toBe(given?.createdAt);
    expect(defaults?.financials).not.toHaveProperty('probabilitiesSetAt');
    expect(defaults?.financials.probabilityCommercialSuccess).toBe(0.5);
  });

  it('leaves the TRL unset for a row that leaves it blank', () => {
    const [header = '', row = ''] = TEMPLATE.split(/\r?\n/);
    const blank = row.split(',');
    blank[header.split(',').indexOf('trl')] = '';

    expect(projectsOf([header, blank.join(',')].join('\n'))[0]).not.toHaveProperty('trl');
  });

  // Owner, 2026-12-15: the Settings discount rate was ignored; every imported project got 5%.
  it("gives imported projects the portfolio's default discount rate", () => {
    const result = importProjectsFromCsv(TEMPLATE, 'portfolio-1', 0.08);
    if ('error' in result) throw new Error(result.error);

    expect(result.projects.map((project) => project.financials.discountRate)).toEqual([0.08, 0.08]);
  });

  it('cuts a name longer than PROJECT_NAME_MAX (B-32)', () => {
    const [header = '', row = ''] = TEMPLATE.split(/\r?\n/);
    const values = row.split(',');
    values[header.split(',').indexOf('name')] = 'n'.repeat(200);

    const [project] = projectsOf([header, values.join(',')].join('\n'));

    expect(project!.name).toBe('n'.repeat(PROJECT_NAME_MAX));
  });

  it('reads columns by header, in any order, with quoted commas, quotes and line breaks', () => {
    const [header = '', row = ''] = TEMPLATE.split(/\r?\n/);
    const names = header.split(',');
    const values = row.split(',');
    const description = 'Tough, "strong"\nfilm';
    values[names.indexOf('description')] = description;
    const order = names.map((_, i) => names.length - 1 - i);
    const csv = [order.map((i) => names[i]).join(','), order.map((i) => cell(values[i] ?? '')).join(',')].join('\r\n');

    const [project] = projectsOf(csv);

    expect(project).toMatchObject({ name: 'Example Project Alpha', description, stage: 'discovery', trl: 3 });
    expect(calculateAllFinancials(project!.financials, project!.gateNumber).pv).toBe(5_000_000);
  });

  it('keeps a quote inside an unquoted cell, as hand-edited files have it, without swallowing the rows after it', () => {
    const [header = '', alpha = '', beta = ''] = TEMPLATE.split(/\r?\n/);
    const names = header.split(',');
    const values = alpha.split(',');
    values[names.indexOf('description')] = '5" pipe';

    const projects = projectsOf([header, values.join(','), beta].join('\n'));

    expect(projects.map((p) => p.name)).toEqual(['Example Project Alpha', 'Example Project Beta']);
    expect(projects[0]).toMatchObject({ description: '5" pipe', stage: 'discovery', trl: 3 });
  });

  it("strips a byte-order mark and the export's formula guard", () => {
    const guarded = TEMPLATE.replace('Example Project Alpha', "'@Acme Alpha");

    const [project] = projectsOf(`﻿${guarded}`);

    expect(project?.name).toBe('@Acme Alpha');
  });

  it('refuses an export file', () => {
    const exported = exportProjectsToCsv(DEMO_SETS[0].projects);

    expect(importProjectsFromCsv(exported, 'portfolio-1', 0.05)).toEqual({
      error: 'This is an export file. Use Import JSON to restore.',
    });
  });

  it('names the template columns a file is missing', () => {
    const csv = TEMPLATE.replace('prob_feasibility', 'p_feas').replace('trl,', 'level,');

    expect(importProjectsFromCsv(csv, 'portfolio-1', 0.05)).toEqual({ error: 'Missing columns: trl, prob_feasibility.' });
  });

  it('refuses an empty file, or one with no named rows', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [header = ''] = TEMPLATE.split(/\r?\n/);

    const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };

    expect(importProjectsFromCsv(`${header}\n,no name\n`, 'portfolio-1', 0.05)).toEqual(noProjects);
    expect(importProjectsFromCsv('', 'portfolio-1', 0.05)).toEqual(noProjects);
    expect(importProjectsFromCsv('\uFEFF\r\n', 'portfolio-1', 0.05)).toEqual(noProjects);
  });

  // C-19: bad values passed the preview and failed at confirm with a bare "Import failed.", and a
  // gate was taken as written whatever the stage (the template had business-case at Gate 3).
  describe('refuses a row it cannot import, naming the row and column', () => {
    const [header = '', alpha = ''] = TEMPLATE.split(/\r?\n/);
    const columns = header.split(',');
    const withCell = (column: string, value: string) => {
      const cells = alpha.split(',');
      cells[columns.indexOf(column)] = value;
      return `${header}\n${cells.join(',')}\n`;
    };

    it.each([
      ['prob_technical_success', '7', 'Row 2: prob_technical_success must be a number from 0 to 1.'],
      ['prob_commercial_success', '-2', 'Row 2: prob_commercial_success must be a number from 0 to 1.'],
      ['prob_market_validation', '80%', 'Row 2: prob_market_validation must be a number from 0 to 1.'],
      ['development_cost', '-5', 'Row 2: development_cost must be an amount of 0 or more.'],
      ['resources_remaining', '"1,000"', 'Row 2: resources_remaining must be an amount of 0 or more.'],
      ['gate_number', '3', 'Row 2: gate_number 3 does not open the discovery stage; Gate 1 does.'],
    ])('%s = %s', (column, value, error) => {
      expect(importProjectsFromCsv(withCell(column, value), 'portfolio-1', 0.05)).toEqual({ error });
    });

    it('takes the gate that opens the stage when gate_number is blank', () => {
      const [project] = projectsOf(withCell('stage', 'testing').replace(/,1,active,/, ',,active,'));
      expect(project).toMatchObject({ stage: 'testing', gateNumber: 4 });
    });
  });
});
