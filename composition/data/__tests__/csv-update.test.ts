import { describe, expect, it } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { EVEN_PROBABILITIES, STAGES, deriveFinancials, type PrismProject } from '@/modules/projects/model';
import { changedCells, exportProjectsToCsv } from '@/modules/projects/model/project-csv';
import { allowedStageMoves } from '@/modules/projects/model/stage-gate-map';
import { importProjectsFromCsv } from '../csv-import';

const derived = (project: PrismProject): PrismProject => ({ ...project, financials: deriveFinancials(project) });
const materials = DEMO_SETS[0].projects.map(derived);
const HFFR = 'Halogen-Free Flame-Retardant PA6';
const AI = 'AI Formulation Assistant';

/** The rows of an exported file, whose quoted cells may hold commas and line breaks. */
function parse(csv: string): string[][] {
  const cells = [...csv.matchAll(/("(?:[^"]|"")*"|[^,\n]*)(,|\n|$)/g)];
  const rows: string[][] = [[]];
  for (const [, cell = '', end] of cells.slice(0, csv.endsWith('\n') ? undefined : -1)) {
    rows.at(-1)!.push(cell.startsWith('"') ? cell.slice(1, -1).replaceAll('""', '"') : cell);
    if (end === '\n') rows.push([]);
  }
  return rows;
}
const write = (rows: string[][], separator = ',') =>
  rows.map((row) => row.map((cell) => (/["\n\r]/.test(cell) || cell.includes(separator) ? `"${cell.replaceAll('"', '""')}"` : cell)).join(separator)).join('\r\n');
const eachCell = (rows: string[][], change: (cell: string, header: string) => string) =>
  rows.map((row, i) => (i === 0 ? row : row.map((cell, j) => (cell === '' ? '' : change(cell, rows[0]![j]!)))));

/** The same file as a spreadsheet writes it once it is saved there. */
const SAVED_BY: Record<string, (csv: string) => string> = {
  'nothing: as exported': (csv) => csv,
  'Excel in the US': (csv) =>
    write(
      eachCell(parse(csv), (cell, header) => {
        if (header.endsWith('_date')) return cell.replace(/^(\d+)-0?(\d+)-0?(\d+)$/, '$2/$3/$1');
        if (header.startsWith('prob_')) return `${(Number(cell) * 100).toFixed(2)}%`;
        return /^payoff_pv$|_cost$/.test(header) ? `$${Number(cell).toLocaleString('en-US', { minimumFractionDigits: 2 })}` : cell;
      }),
    ),
  'Excel for Mac in the US, with two-digit years': (csv) =>
    write(eachCell(parse(csv), (cell, header) => (header.endsWith('_date') ? cell.replace(/^\d\d(\d\d)-0?(\d+)-0?(\d+)$/, '$2/$3/$1') : cell))),
  'Excel in Germany': (csv) =>
    write(
      eachCell(parse(csv), (cell, header) => (header.endsWith('_date') ? cell.replace(/^(\d+)-(\d+)-(\d+)$/, '$3.$2.$1') : /^\d+\.\d+$/.test(cell) ? cell.replace('.', ',') : cell)),
      ';',
    ),
};

function update(csv: string, stored: readonly PrismProject[] = materials) {
  const result = importProjectsFromCsv(csv, 'p', 0.05, stored);
  if (!('changes' in result)) throw new Error(JSON.stringify(result));
  return result;
}
const problemsOf = (csv: string, stored: readonly PrismProject[] = materials) => {
  const result = importProjectsFromCsv(csv, 'p', 0.05, stored);
  return 'problems' in result ? result.problems.map(({ column, problem }) => `${column}: ${problem}`) : result;
};
/** The export with some cells of one project's row typed over. */
function edited(name: string, cells: Record<string, string>, stored: readonly PrismProject[] = materials): string {
  const rows = parse(exportProjectsToCsv([...stored]));
  const row = rows.find(([first]) => first === name)!;
  for (const [header, value] of Object.entries(cells)) row[rows[0]!.indexOf(header)] = value;
  return write(rows);
}
const only = (csv: string, stored?: readonly PrismProject[]) => {
  const { changes } = update(csv, stored);
  expect(changes).toHaveLength(1);
  return changes[0]!;
};

describe('a file that was exported and saved again', () => {
  for (const { label, projects } of DEMO_SETS) {
    it.each(Object.keys(SAVED_BY))(`changes nothing in ${label}, saved by %s`, (by) => {
      const stored = projects.map(derived);
      const { changes, projects: added, unchanged, notes } = update(SAVED_BY[by]!(exportProjectsToCsv(stored)), stored);
      expect({ changes, added, unchanged }).toEqual({ changes: [], added: [], unchanged: stored.length });
      expect(notes.filter((note) => !note.startsWith('Dates are read'))).toEqual([]);
      for (const project of stored) expect(update(SAVED_BY[by]!(exportProjectsToCsv([project])), [project]).changes).toEqual([]);
    });
  }

  it('changes nothing the second time an edited file is imported', () => {
    const csv = `${edited(HFFR, { development_cost: '1234567.5', payoff_pv: '20000000' })}\r\nBrand new,x,development,3,,,,,,0`;
    const { changes, projects } = update(csv);
    const after = [...materials.map((project) => changes.find(({ before }) => before.id === project.id)?.after ?? project), ...projects];
    expect(update(csv, after)).toMatchObject({ changes: [], projects: [], unchanged: materials.length + 1 });
  });
});

describe('what an edited cell changes', () => {
  it('an edited cost changes that cost and what follows from it, and keeps the yearly cash flows', () => {
    const { before, after, warnings } = only(edited(HFFR, { development_cost: '$1,234,567.89' }));
    expect(changedCells(before, after)).toEqual([{ column: 'development_cost', from: '1400000', to: '1234567.89' }]);
    expect(after.financials.cashFlows).toEqual(before.financials.cashFlows);
    expect(warnings).toEqual([]);
    const { financials: _was, updatedAt: _then, ...rest } = before;
    expect(after).toMatchObject(rest);
    expect(after.financials).toEqual(deriveFinancials({ ...before, financials: { ...before.financials, devCost: 1234567.89 } }));
  });

  it('keeps the yearly cash flows when a spreadsheet has rewritten the payoff cell and only a cost was edited', () => {
    const { before, after, warnings } = only(SAVED_BY['Excel in the US']!(edited(HFFR, { development_cost: '1234567.89' })));
    expect(after.financials.cashFlows).toEqual(before.financials.cashFlows);
    expect(after.financials.probabilitiesSetAt).toBe(before.financials.probabilitiesSetAt);
    expect(warnings).toEqual([]);
  });

  it('an edited payoff takes the place of the yearly cash flows, and says so', () => {
    const { after, warnings } = only(edited(HFFR, { payoff_pv: '20000000' }));
    expect(after.financials.cashFlows).toEqual([{ year: 0, amount: 20_000_000 }]);
    expect(warnings).toEqual(['Replaces 6 yearly cash flows']);
  });

  it('a payoff or a cost of 0 is an estimate of $0', () => {
    const { after } = only(edited(HFFR, { payoff_pv: '0', validation_cost: '0' }));
    expect(after.financials).toMatchObject({ pv: 0, validationCost: 0, zeroCosts: ['validationCost'] });
    expect(after.financials.ecv).toBeLessThan(0);
  });

  it('one chance typed where nobody had entered any lists all four, since the other three now count as entered', () => {
    const base = makeProject();
    const project = derived({ ...base, financials: { ...base.financials, ...EVEN_PROBABILITIES } });
    const { before, after } = only(`name,prob_commercial_success\n${project.name},40%`, [project]);
    expect(changedCells(before, after).map(({ column, from, to }) => [column, from, to])).toEqual([
      ['prob_feasibility', '', '0.5'],
      ['prob_development', '', '0.5'],
      ['prob_validation', '', '0.5'],
      ['prob_commercial_success', '', '0.4'],
    ]);
  });

  it('a status sets and clears its date; a lead leaves the team as it is, and says so', () => {
    const { after, warnings } = only(edited(HFFR, { status: 'Killed', lead: 'Dana' }));
    expect(after.killedAt).toBeDefined();
    expect(only(edited(HFFR, { status: 'active' }, [after]), [after]).after).not.toHaveProperty('killedAt');
    expect(after.teamMembers).toEqual(materials.find(({ name }) => name === HFFR)!.teamMembers);
    expect(warnings).toEqual(['The team still lists Tomás Herrera as Project Leader']);
  });

  it('a killed project keeps its reason, which no column holds, until a status revives it', () => {
    const killed: PrismProject = { ...materials.find(({ name }) => name === HFFR)!, status: 'killed', killedAt: new Date().toISOString(), killReason: 'spun-out' };
    expect(only(edited(HFFR, { lead: 'Dana' }, [killed]), [killed]).after.killReason).toBe('spun-out');
    expect(only(edited(HFFR, { status: 'active' }, [killed]), [killed]).after).not.toHaveProperty('killReason');
  });

  it('a payoff below 0 that a spreadsheet wrote its own way is no edit; a new one is refused', () => {
    const base = makeProject();
    const project = derived({ ...base, financials: { ...base.financials, cashFlows: [{ year: 1, amount: -500_000 }] } });
    const { pv } = project.financials;
    expect(update(`name,payoff_pv\n${project.name},($${Math.abs(Math.round(pv))}.00)`, [project]).changes).toEqual([]);
    expect(problemsOf(`name,payoff_pv\n${project.name},-7`, [project])).toEqual(['payoff_pv: “-7” is below 0.']);
  });

  it('a blank cell keeps what is stored', () => {
    expect(update(edited(HFFR, { trl: '', lead: '', payoff_pv: '', next_gate_date: '', stage: '' })).changes).toEqual([]);
  });

  it('technical success is Pd times Pv, with the stored Pv when the file has none', () => {
    const base = derived(makeProject());
    expect(update(`name,prob_technical_success,prob_market_validation\n${base.name},0.5,0.8`, [base]).changes).toEqual([]);
    expect(only(`name,prob_technical_success\n${base.name},0.4`, [base]).after.financials.probabilityDevelopmentSuccess).toBeCloseTo(0.5);
  });

  it('says when the project has changed since the file was exported, and names a column it does not read only when a cell in it was edited', () => {
    expect(only(edited(HFFR, { sponsor: 'Dana', Updated: '2020-01-01T00:00:00.000Z' })).warnings).toEqual(['Changed in PrismOS since this file was exported']);
    expect(update(edited(HFFR, { MRL: '9' })).notes).toEqual(['Not read: MRL.']);
  });

  it('a date typed over in a file whose other dates show their order is read that way; where they do not agree, it asks', () => {
    const dated = (id: string, nextGateDate: string) => derived(makeProject({ id, name: id, nextGateDate }));
    const stored = [dated('a', '2027-03-10'), dated('b', '2027-06-25'), dated('c', '2027-06-05')];
    expect(only('name,next_gate_date\na,03.10.2027\nb,25.06.2027', stored).after.nextGateDate).toBe('2027-10-03');
    expect(problemsOf('name,next_gate_date\na,03.10.2027\nc,05.06.2027', stored)).toHaveLength(2);
  });
});

describe('dates and cells that would be read wrongly in silence', () => {
  const dated = (id: string, nextGateDate: string) => derived(makeProject({ id, name: id, nextGateDate }));

  it('one date typed in the order of another country moves no other date', () => {
    const stored = [dated('a', '2027-03-04'), dated('b', '2027-05-06'), dated('c', '2027-01-20'), dated('d', '2027-02-15')];
    // Month first, as c still shows; 25/12 was typed day first over d.
    const { before, after } = only('name,next_gate_date\na,3/4/2027\nb,5/6/2027\nc,1/20/2027\nd,25/12/2027', stored);
    expect([before.name, after.nextGateDate]).toEqual(['d', '2027-12-25']);
    // With nothing untouched to go by, it asks.
    expect(problemsOf('name,next_gate_date\na,3/4/2027\nd,25/12/2027', stored)).toEqual(['next_gate_date: “3/4/2027” could be two dates. Write it as YYYY-MM-DD.']);
  });

  it('a two-digit year is read only where it is the year of the stored date', () => {
    const stored = [dated('a', '2027-03-20')];
    expect(only('name,next_gate_date\na,3/21/27', stored).after.nextGateDate).toBe('2027-03-21');
    expect(problemsOf('name,next_gate_date\na,3/20/28', stored)).toEqual(['next_gate_date: “3/20/28” is not a date. Write it as YYYY-MM-DD.']);
  });

  it('a cell past the last column stops the file: 600,000 without quotes would be stored as $600', () => {
    expect(problemsOf(`name,development_cost\n${HFFR},600,000`)).toEqual(['column 3: “000” is past the last column. An amount such as 600,000 needs quotes, or no comma.']);
    expect(update(`name,development_cost,,\n${HFFR},1400000,,`).changes).toEqual([]);
  });

  it('names a column without a name when a cell in it says something', () => {
    expect(update(`name,trl,\n${HFFR},,ask Dana`).notes).toEqual(['Not read: column 3.']);
  });
});

describe('what the project page refuses, a file cannot do', () => {
  const at = (change: Partial<PrismProject>) => derived(makeProject({ name: 'A', ...change }));

  it('completes a project only in launch or post-launch', () => {
    expect(problemsOf('name,status\nA,completed', [at({ stage: 'development', gateNumber: 3 })])).toEqual(['status: A project can be completed only in launch or post-launch.']);
    expect(only('name,status\nA,completed', [at({ stage: 'launch', gateNumber: 5 })]).after.status).toBe('completed');
  });

  it('restores a killed project for 30 days, and moves no stage while it is killed', () => {
    const killed = (days: number) => at({ status: 'killed', stage: 'launch', gateNumber: 5, killedAt: new Date(Date.now() - days * 86_400_000).toISOString() });
    expect(only('name,status\nA,active', [killed(29)]).after.status).toBe('active');
    expect(problemsOf('name,status\nA,active', [killed(31)])).toEqual(['status: The project was killed more than 30 days ago and can no longer be restored.']);
    expect(problemsOf('name,stage\nA,post-launch', [killed(1)])).toEqual(['stage: The project is killed. Make it active before you move its stage.']);
  });

  it('puts no launch before the start', () => {
    const stored = [at({ startDate: '2027-01-10', targetLaunchDate: '2027-06-01' })];
    expect(problemsOf('name,target_launch_date\nA,2027-01-09', stored)).toEqual(['target_launch_date: The launch is before the start date.']);
    expect(problemsOf('name,start_date\nA,2027-06-02', stored)).toEqual(['target_launch_date: The launch is before the start date.']);
  });

  it('edits no project in a stage its process lacks, but lets its untouched row pass', () => {
    const stored = [at({ processVariant: 'td', trackType: 'technology-development', stage: 'testing', gateNumber: 4 })];
    expect(update(exportProjectsToCsv(stored), stored)).toMatchObject({ changes: [], unchanged: 1 });
    expect(problemsOf('name,sponsor\nA,Dana', stored)).toHaveLength(1);
  });
});

describe('where a project stands', () => {
  it('a stage moves only where no gate stands: every sample project, every stage', () => {
    for (const { projects } of DEMO_SETS) {
      const stored = projects.map(derived);
      for (const project of stored) {
        for (const stage of STAGES.filter((other) => other !== project.stage)) {
          const csv = edited(project.name, { stage }, stored);
          if (allowedStageMoves(project).includes(stage)) expect(only(csv, stored).after.stage).toBe(stage);
          else expect(problemsOf(csv, stored)).toHaveLength(1);
        }
      }
    }
  });

  it('says every cell it refuses at once', () => {
    expect(problemsOf(edited(HFFR, { stage: 'Launch', gate_number: '5' }))).toEqual([
      'stage: The project is in testing. Moving it to launch takes a gate decision.',
      'gate_number: The project is at Gate 4. A gate decision moves it.',
    ]);
    expect(problemsOf(edited(AI, { stage: 'scoping', innovation_type: 'radical', trl: '4' }))).toEqual([
      'stage: The RAPID process has no scoping stage.',
      'innovation_type: An AI-adoption project has no innovation type.',
      'trl: An AI-adoption project has no TRL.',
    ]);
  });
});

describe('names', () => {
  it('match whatever their case and spaces, and past the length the export cuts nothing from', () => {
    expect(only(edited(HFFR, { name: '  halogen-free   flame-retardant pa6 ', trl: '8' })).after.name).toBe(HFFR);
    const long = derived(makeProject({ name: 'n'.repeat(130) }));
    expect(update(exportProjectsToCsv([long]), [long])).toMatchObject({ changes: [], projects: [] });
  });

  it('a name that is new adds a full-process commercial project', () => {
    const { changes, projects } = update('name,stage\nGamma,development');
    expect(changes).toEqual([]);
    expect(projects).toMatchObject([{ name: 'Gamma', stage: 'development', gateNumber: 3, processVariant: 'full', trackType: 'commercial', portfolioId: 'p' }]);
  });

  it('two rows with one name, or a changed row that two projects answer to, stop the file', () => {
    expect(problemsOf('name,trl\nAlpha,4\n alpha ,5')).toEqual(['name: Row 2 has this name too.']);
    const [a, b] = [derived(makeProject({ id: 'a', trl: 4 })), derived(makeProject({ id: 'b', trl: 5 }))];
    expect(update(exportProjectsToCsv([a, b]), [a, b])).toMatchObject({ changes: [], unchanged: 2 });
    // The second row, edited until it says what the first project has, is an edit all the same.
    expect(problemsOf(exportProjectsToCsv([a, a]), [a, b])).toEqual(['name: 2 projects have this name. Rename all but one in PrismOS first.']);
  });
});
