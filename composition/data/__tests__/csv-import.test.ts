import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { calculateAllFinancials } from '@/modules/financials/model/financial-calculator';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { PROJECT_NAME_MAX } from '@/modules/projects/model';

import { importProjectsFromCsv } from '../csv-import';

const TEMPLATE = fs.readFileSync(path.resolve(process.cwd(), 'public/prismos-import-template.csv'), 'utf-8');

function projectsOf(text: string) {
  const result = importProjectsFromCsv(text, 'portfolio-1', 0.05);
  if (!('projects' in result)) throw new Error(JSON.stringify(result));
  return result.projects;
}

/** One RFC 4180 cell. */
const cell = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);

describe('importProjectsFromCsv', () => {
  it('imports the template with PV = payoff_pv and the gate ECV from its inputs', () => {
    const [alpha, beta] = projectsOf(TEMPLATE);

    expect(alpha).toMatchObject({ name: 'Example Project Alpha', stage: 'discovery', gateNumber: 1, trl: 3 });
    expect(calculateAllFinancials(alpha!.financials, alpha!.gateNumber).pv).toBe(5_000_000);
    expect(beta).toMatchObject({ name: 'Example Project Beta', stage: 'development', gateNumber: 3, trl: 5 });
    // Gate 3: S × Ps − C × Pt − V × Pd − D, with Pt = 0.5 × 0.7 and Ps = 0.4 × Pt.
    expect(calculateAllFinancials(beta!.financials, beta!.gateNumber).ecv).toBeCloseTo(-920_000, 0);
  });

  describe('a file made from the first template', () => {
    const OLD = 'name,description,stage,gate_number,status,innovation_type,trl,sponsor,lead,expected_revenue,development_cost,validation_cost,commercialization_cost,feasibility_cost,resources_remaining,prob_technical_success,prob_commercial_success,prob_market_validation,prob_feasibility';
    const robo = (pt: string, pv: string) => `${OLD}\nRobo-Picker,,development,3,active,adjacent,,,,8000000,600000,700000,500000,,99,${pt},0.6,${pv},`;

    it("reads technical success as Pt, so Cooper's Robo-Picker keeps its Pt of 0.5", () => {
      const result = importProjectsFromCsv(robo('0.5', '0.8'), 'portfolio-1', 0.05);
      if (!('projects' in result)) throw new Error(JSON.stringify(result));
      const [project] = result.projects;
      expect(project?.financials).toMatchObject({ probabilityDevelopmentSuccess: 0.625, probabilityValidationSuccess: 0.8 });
      // S × Ps − C × Pt − V × Pd − D = 8M × 0.3 − 0.5M × 0.5 − 0.7M × 0.625 − 0.6M.
      expect(calculateAllFinancials(project!.financials, 3).ecv).toBeCloseTo(1_112_500, 0);
      expect(result.notes).toEqual([
        'expected_revenue is read as the payoff: the present value of what the project earns, not its sales.',
        'resources_remaining is not read: PrismOS works it out from the costs still ahead.',
        'prob_technical_success is read as Pt, development times validation. Development success is Pt divided by prob_market_validation.',
      ]);
    });

    it('refuses a Pt it cannot split, naming the columns as the file does', () => {
      expect(importProjectsFromCsv(robo('0.5', ''), 'portfolio-1', 0.05)).toEqual({
        problems: [{ row: 2, project: 'Robo-Picker', column: 'prob_market_validation', problem: 'prob_technical_success needs it: technical success is development times validation.' }],
      });
      expect(importProjectsFromCsv(robo('0.9', '0.8'), 'portfolio-1', 0.05)).toEqual({
        problems: [{ row: 2, project: 'Robo-Picker', column: 'prob_technical_success', problem: '“0.9” is above prob_market_validation, which is one of its two parts.' }],
      });
    });
  });

  // Probabilities in the file are entered estimates; blank ones stay the defaults.
  it('records when the probabilities were entered for a row that gives them, and not for one that leaves them blank', () => {
    const [header = '', row = ''] = TEMPLATE.split(/\r?\n/);
    const names = header.split(',');
    const blank = row.split(',');
    for (const column of ['prob_development', 'prob_commercial_success', 'prob_validation', 'prob_feasibility']) {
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
    if (!('projects' in result)) throw new Error(JSON.stringify(result));

    expect(result.projects.map((project) => project.financials.discountRate)).toEqual([0.08, 0.08]);
  });

  it('cuts a name longer than PROJECT_NAME_MAX', () => {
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
    const [header = ''] = TEMPLATE.split(/\r?\n/);

    const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };

    expect(importProjectsFromCsv(`${header}\n,no name\n`, 'portfolio-1', 0.05)).toEqual(noProjects);
    expect(importProjectsFromCsv('', 'portfolio-1', 0.05)).toEqual(noProjects);
    expect(importProjectsFromCsv('\uFEFF\r\n', 'portfolio-1', 0.05)).toEqual(noProjects);
  });

  /** The template's Alpha row with some cells changed; a value may need quotes. */
  const [header = '', alpha = '', beta = ''] = TEMPLATE.split(/\r?\n/);
  const columns = header.split(',');
  const row = (cells: Record<string, string>, from = alpha) => {
    const values = from.split(',');
    for (const [column, value] of Object.entries(cells)) values[columns.indexOf(column)] = cell(value);
    return values.join(',');
  };
  const file = (...rows: string[]) => `${header}\n${rows.join('\n')}\n`;
  const read = (...rows: string[]) => importProjectsFromCsv(file(...rows), 'portfolio-1', 0.05);

  // $12,000,000 came in as 0 and "12,000,000" as 12, both with a success message (UX review, 2026-12-24).
  describe('amounts as Excel writes them', () => {
    it.each([
      ['12,000,000', 12_000_000],
      ['$12,000,000', 12_000_000],
      ['$12,000,000.50', 12_000_000.5],
      [' $ 1,234 ', 1234],
      ['12 000 000', 12_000_000],
      ['12\u00a0000\u00a0000', 12_000_000],
      ['1.2E+07', 12_000_000],
      ['.5', 0.5],
      ['$ -', 0],
      ['', 0],
    ])('reads %j', (text, amount) => {
      const [project] = projectsOf(file(row({ payoff_pv: text, development_cost: text })));

      expect(project!.financials.devCost).toBe(amount);
      expect(calculateAllFinancials(project!.financials, project!.gateNumber).pv).toBe(amount);
    });

    it.each(['$12M', '1,5', '12,00,000', '1.2.3', '12 5', 'n/a', '(', '$', '5-', '1e999', '12.000.000'])(
      '%j is a problem, never 0 or a part of itself',
      (text) => {
        expect(read(row({ payoff_pv: text }))).toEqual({
          problems: [{ row: 2, project: 'Example Project Alpha', column: 'payoff_pv', problem: `“${text}” is not an amount.` }],
        });
      },
    );

    it.each(['(1,234)', '$ (1,234)', '($1,234)', '-1234', '-$1,234', '$-1,234'])('%j is negative, which no amount here may be', (text) => {
      expect(read(row({ validation_cost: text }))).toEqual({
        problems: [{ row: 2, project: 'Example Project Alpha', column: 'validation_cost', problem: `“${text}” is below 0.` }],
      });
    });
  });

  describe('probabilities', () => {
    it.each([
      ['60%', 0.6],
      ['7.5 %', 0.075],
      ['0.6', 0.6],
      ['100%', 1],
      ['0', 0],
    ])('reads %j', (text, probability) => {
      expect(projectsOf(file(row({ prob_commercial_success: text })))[0]!.financials.probabilityCommercialSuccess).toBe(probability);
    });

    it.each(['60', '-2', '120%', '0,6', 'likely'])('%j is a problem', (text) => {
      expect(read(row({ prob_validation: text }))).toEqual({
        problems: [
          { row: 2, project: 'Example Project Alpha', column: 'prob_validation', problem: `“${text}” is not a probability from 0 to 1, or 0% to 100%.` },
        ],
      });
    });
  });

  describe('stage, status and innovation type', () => {
    it.each([
      ['Business Case', 'On Hold', 'Transformational', { stage: 'business-case', status: 'on-hold', innovationType: 'transformational' }],
      ['post_launch', 'RED-FLAG', ' radical ', { stage: 'post-launch', status: 'red-flag', innovationType: 'radical' }],
      ['BUSINESSCASE', 'onhold', 'Adjacent', { stage: 'business-case', status: 'on-hold', innovationType: 'adjacent' }],
      ['', '', '', { stage: 'discovery', status: 'active', innovationType: 'incremental' }],
    ])('reads %j, %j and %j', (stage, status, innovation_type, expected) => {
      expect(projectsOf(file(row({ stage, status, innovation_type, gate_number: '' })))[0]).toMatchObject(expected);
    });

    it('a value that is none of them is a problem that lists them, never the default', () => {
      expect(read(row({ innovation_type: 'Breakthrough' }))).toEqual({
        problems: [
          {
            row: 2,
            project: 'Example Project Alpha',
            column: 'innovation_type',
            problem: '“Breakthrough” is not one of incremental, adjacent, transformational, radical.',
          },
        ],
      });
    });
  });

  it.each(['0', '12', '4.5', 'high'])('a TRL of %j is a problem, never cut to fit', (trl) => {
    expect(read(row({ trl }))).toMatchObject({ problems: [{ column: 'trl', problem: `“${trl}” is not a whole number from 1 to 9.` }] });
  });

  it('refuses a gate that does not open the stage, and takes the one that does when gate_number is blank', () => {
    expect(read(row({ gate_number: '3' }))).toMatchObject({
      problems: [{ column: 'gate_number', problem: 'Gate “3” does not open the discovery stage; Gate 1 does.' }],
    });
    expect(projectsOf(file(row({ stage: 'testing', gate_number: '' })))[0]).toMatchObject({ stage: 'testing', gateNumber: 4 });
  });

  it('names every problem in the file at once, by the row a spreadsheet shows', () => {
    const result = read(
      row({ development_cost: '$2M', trl: '11' }),
      '',
      row({ name: 'Two\nlines', stage: 'Doing', gate_number: '' }, beta),
      row({ name: 'Last', status: 'Paused' }),
    );

    if (!('problems' in result)) throw new Error('the file was read');
    expect(result.problems.map(({ row: at, project, column }) => [at, project, column])).toEqual([
      [2, 'Example Project Alpha', 'trl'],
      [2, 'Example Project Alpha', 'development_cost'],
      [4, 'Two\nlines', 'stage'],
      [5, 'Last', 'status'],
    ]);
  });

  it('notes a row it skips for want of a name, and a name it cuts', () => {
    const result = read(alpha, row({ name: '' }), row({ name: 'n'.repeat(PROJECT_NAME_MAX + 1) }));

    if (!('projects' in result)) throw new Error('the file was refused');
    expect(result.projects).toHaveLength(2);
    expect(result.notes).toEqual(['Row 3 has no name, so it is skipped.', `Row 4: the name is cut to ${PROJECT_NAME_MAX} characters.`]);
  });
});
