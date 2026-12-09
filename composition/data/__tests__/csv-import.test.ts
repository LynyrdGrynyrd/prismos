import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { calculateAllFinancials } from '@/modules/financials/model/financial-calculator';
import { exportProjectsToCsv } from '@/modules/projects/model/project-csv';

import { importProjectsFromCsv } from '../csv-import';

const TEMPLATE = fs.readFileSync(path.resolve(process.cwd(), 'public/prismos-import-template.csv'), 'utf-8');

function projectsOf(text: string) {
  const result = importProjectsFromCsv(text, 'portfolio-1');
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
    expect(beta).toMatchObject({ name: 'Example Project Beta', stage: 'business-case', gateNumber: 3, trl: 5 });
    // Gate 3: S × Ps − C × Pt − V × Pd − D, with Pt = 0.5 × 0.7 and Ps = 0.4 × Pt.
    expect(calculateAllFinancials(beta!.financials, beta!.gateNumber).ecv).toBeCloseTo(-920_000, 0);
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

    expect(importProjectsFromCsv(exported, 'portfolio-1')).toEqual({
      error: 'This is an export file. Use Import JSON to restore.',
    });
  });

  it('names the template columns a file is missing', () => {
    const csv = TEMPLATE.replace('prob_feasibility', 'p_feas').replace('trl,', 'level,');

    expect(importProjectsFromCsv(csv, 'portfolio-1')).toEqual({ error: 'Missing columns: trl, prob_feasibility.' });
  });

  it('refuses an empty file, or one with no named rows', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const [header = ''] = TEMPLATE.split(/\r?\n/);

    const noProjects = { error: 'No valid projects found in CSV. Check that the "name" column is filled.' };

    expect(importProjectsFromCsv(`${header}\n,no name\n`, 'portfolio-1')).toEqual(noProjects);
    expect(importProjectsFromCsv('', 'portfolio-1')).toEqual(noProjects);
    expect(importProjectsFromCsv('\uFEFF\r\n', 'portfolio-1')).toEqual(noProjects);
  });
});
