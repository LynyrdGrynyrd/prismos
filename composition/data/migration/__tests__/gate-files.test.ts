import { strToU8, zipSync } from 'fflate/browser';
import { describe, expect, it } from 'vitest';
import { readGateFiles } from '../gate-files';
import { reviewedRows } from '../review';

function office(name: string, parts: Record<string, string>) {
  const archive = zipSync(Object.fromEntries(Object.entries(parts).map(([part, xml]) => [part, strToU8(xml)])));
  return new File([new Uint8Array(archive)], name);
}

function table(rows: string[][]) {
  return `<a:tbl>${rows.map((row) => `<a:tr>${row.map((cell) =>
    `<a:tc><a:txBody><a:p><a:r><a:t>${cell}</a:t></a:r></a:p></a:txBody></a:tc>`).join('')}</a:tr>`).join('')}</a:tbl>`;
}

describe('legacy gate files', () => {
  it('links a sparse shared-string workbook and a reordered slide to two competing costs, with no automatic selection', async () => {
    const book = office('Costs.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="urn:r"><sheets><sheet name="North" r:id="rId3"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId3" Target="worksheets/sheet2.xml"/></Relationships>',
      'xl/sharedStrings.xml': '<sst><si><t>Project</t></si><si><r><t>Sea</t></r><r><t>foam</t></r></si></sst>',
      'xl/worksheets/sheet2.xml': `<worksheet><sheetData>
        <row r="3"><c r="A3" t="s"><v>0</v></c><c r="C3" t="inlineStr"><is><t>Development cost</t></is></c><c r="D3" t="inlineStr"><is><t>ECV</t></is></c></row>
        <row r="7"><c r="A7" t="s"><v>1</v></c><c r="C7"><v>205000</v></c><c r="D7"><f>C7+2</f><v>205002</v></c></row>
      </sheetData></worksheet>`,
    });
    const deck = office('Gate.pptx', {
      'ppt/presentation.xml': '<presentation xmlns:r="urn:r"><sldIdLst><sldId id="9" r:id="id4"/></sldIdLst></presentation>',
      'ppt/_rels/presentation.xml.rels': '<Relationships><Relationship Id="id4" Target="slides/slide6.xml"/></Relationships>',
      'ppt/slides/slide6.xml': '<sld xmlns:a="a"><a:p><a:r><a:t>Project: Seafoam</a:t></a:r></a:p><a:p><a:r><a:t>Development cost: </a:t></a:r><a:r><a:t>$210,000</a:t></a:r></a:p></sld>',
    });
    const batch = await readGateFiles([book, deck]);
    const cost = batch.projects[0]!.fields.find((input) => input.field === 'development_cost')!;
    expect(cost.sources).toMatchObject([{ file: 'Costs.xlsx', location: 'North!C7', value: '205000' }, { file: 'Gate.pptx', location: 'Slide 1', value: '210000' }]);
    expect(reviewedRows(batch, new Map()).conflicts).toBe(1);
    const resolved = reviewedRows(batch, new Map([[cost, '210000']]));
    expect(resolved.csv).toContain('Seafoam');
    expect(resolved.csv).toContain('210000');
    expect(resolved.csv).not.toMatch(/205000|205002/);
    expect(batch.skipped).toMatchObject([{ location: 'North!D7' }]);
  });

  it('finds four known numbers in CSV and Word, rejects unsourced values and never reads Ps as Pc', async () => {
    const csv = new File(['\uFEFFname,stage,PV,Pc,testing cost,Ps\r\n"Ferry, West",development,"$1,200,000",50%,,65%'], 'Projects.csv');
    const minutes = office('Minutes.docx', {
      'word/document.xml': '<w:document xmlns:w="w"><w:body><w:p><w:r><w:t>Project: Ferry, West</w:t></w:r></w:p><w:p><w:r><w:t>Launch cost: 0</w:t></w:r></w:p><w:p><w:r><w:t>Pd: 80%</w:t></w:r></w:p></w:body></w:document>',
    });
    const batch = await readGateFiles([csv, minutes]);
    const readings = batch.projects.flatMap(({ fields }) => fields.flatMap((field) => field.sources));
    expect(readings.filter(({ value }) => /\d/.test(value)).map(({ location, value }) => [location, value])).toEqual([
      ['C2', '1200000'], ['D2', '0.5'], ['Paragraph 2', '0'], ['Paragraph 3', '0.8'],
    ]);
    expect(batch.skipped).toMatchObject([{ location: 'F2', raw: '65%' }]);
    expect(batch.projects[0]!.fields.map(({ field }) => field)).not.toContain('validation_cost');
  });

  it('leaves unassigned, unlabelled and ambiguous values out, and treats repeated equal values as corroboration', async () => {
    const notes = new File(['Pc: 20%\nProject: East\nPd: 70%\nPd: 0.7\nForecast: 95%\nFeasibility cost: -\nValidation cost: 3M\nDevelopment cost: $500 or $550'], 'Board.txt');
    const batch = await readGateFiles([notes]);
    const { fields } = batch.projects[0]!;
    const cost = fields.find(({ field }) => field === 'development_cost')!;
    expect(batch.skipped.map(({ location }) => location)).toEqual(['Line 1', 'Line 5', 'Line 6', 'Line 7']);
    expect(reviewedRows(batch, new Map()).conflicts).toBe(1);
    expect(cost.sources.map(({ value }) => value)).toEqual(['500', '550']);
    const skipped = reviewedRows(batch, new Map([[cost, '']]));
    expect(skipped.conflicts).toBe(0);
    expect(skipped.csv).toContain('0.7');
    expect(skipped.csv).not.toMatch(/0\.2|0\.95|500|550|3M/);
  });

  it('rejects unreadable and oversize files before they can turn into empty imports', async () => {
    await expect(readGateFiles([new File(['broken'], 'Damaged.xlsx')])).rejects.toThrow(/Damaged.xlsx/);
    const file = new File(['ignored'], 'Large.csv');
    Object.defineProperty(file, 'size', { value: 20 * 1024 ** 2 });
    await expect(readGateFiles([file])).rejects.toThrow(/MB/);
  });

  it('pairs explicit labels and values across cells in a two-column Word table', async () => {
    const row = (label: string, value: string) => `<w:tr><w:tc><w:p><w:r><w:t>${label}</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>${value}</w:t></w:r></w:p></w:tc></w:tr>`;
    const file = office('Minutes.docx', {
      'word/document.xml': `<w:document xmlns:w="w"><w:tbl>${row('Project', 'Seafoam')}${row('Development cost', '$203,000')}</w:tbl></w:document>`,
    });
    const { projects } = await readGateFiles([file]);
    expect(projects[0]).toMatchObject({ name: 'Seafoam', fields: [{ sources: [{ location: 'Paragraph 4', value: '203000' }] }] });
  });

  it('traces horizontal tables in a deck and minutes without inheriting a project or choosing a competing value', async () => {
    const deck = office('Review.pptx', {
      'ppt/presentation.xml': '<presentation xmlns:r="urn:r"><sldIdLst><sldId id="9" r:id="id4"/></sldIdLst></presentation>',
      'ppt/_rels/presentation.xml.rels': '<Relationships><Relationship Id="id4" Target="slides/slide6.xml"/></Relationships>',
      'ppt/slides/slide6.xml': `<sld xmlns:a="a">
        <a:p><a:t>Project: Lighthouse</a:t></a:p><a:p><a:t>Launch cost: 555</a:t></a:p>
        ${table([['Project', 'Pc'], ['Seafoam', '80%'], ['', '20%']])}
        ${table([['Costs'], ['Development cost', 'Name', 'Ps'], ['$203,000', 'Seafoam', '95%'], ['0', 'Dune', '']])}
      </sld>`,
    });
    const minutes = office('Minutes.docx', {
      'word/document.xml': `<w:document xmlns:w="w"><w:body>${table([
        ['Name', 'Development cost'], ['Seafoam', '202000'],
      ]).replaceAll('a:', 'w:').replaceAll(/<\/?w:txBody>/g, '')}</w:body></w:document>`,
    });

    const batch = await readGateFiles([deck, minutes]);
    const seafoam = batch.projects.find(({ name }) => name === 'Seafoam');
    expect(seafoam?.fields).toMatchObject([
      { field: 'prob_commercial_success', sources: [{ location: 'Slide 1 · Table 1!B2', raw: '80%', value: '0.8' }] },
      { field: 'development_cost', sources: [
        { location: 'Slide 1 · Table 2!A3', raw: '$203,000', value: '203000' },
        { location: 'Table 1!B2', raw: '202000', value: '202000' },
      ] },
    ]);
    expect(batch.projects.find(({ name }) => name === 'Dune')?.fields).toMatchObject([
      { field: 'development_cost', sources: [{ location: 'Slide 1 · Table 2!A4', value: '0' }] },
    ]);
    expect(batch.projects.find(({ name }) => name === 'Lighthouse')?.fields).toMatchObject([
      { field: 'commercialization_cost', sources: [{ location: 'Slide 1', value: '555' }] },
    ]);
    expect(batch.skipped).toMatchObject([
      { location: 'Slide 1 · Table 1!B3', raw: '20%' },
      { location: 'Slide 1 · Table 2!C3', label: 'Ps', raw: '95%' },
    ]);
    expect(reviewedRows(batch, new Map()).conflicts).toBe(1);
    const chosen = reviewedRows(batch, new Map([[seafoam!.fields[1]!, '202000']]));
    expect(chosen.evidence.get('seafoam')?.slice(1)).toMatchObject([
      { file: 'Review.pptx', location: 'Slide 1 · Table 2!A3', selected: false },
      { file: 'Minutes.docx', location: 'Table 1!B2', selected: true },
    ]);
  });

  it('resets column meanings at repeated headers, including after a delimiter-free title', async () => {
    const file = new File(['Gate review\nProject;Pc;Development cost\nSeafoam;0,6;100\n\nDevelopment cost;Name;Pc\n120;Seafoam;\n;Dune;0,8'], 'Costs.csv');
    const batch = await readGateFiles([file]);
    expect(batch.projects).toMatchObject([
      { name: 'Seafoam', fields: [
        { field: 'prob_commercial_success', sources: [{ location: 'B3', value: '0.6' }] },
        { field: 'development_cost', sources: [{ location: 'C3', value: '100' }, { location: 'A6', value: '120' }] },
      ] },
      { name: 'Dune', fields: [{ field: 'prob_commercial_success', sources: [{ location: 'C7', value: '0.8' }] }] },
    ]);
    expect(batch.skipped).toHaveLength(0);
    expect(reviewedRows(batch, new Map()).conflicts).toBe(1);
  });

  it('shows numbers on unlabelled cover sheets as skipped, preserving sparse cell references on labelled sheets', async () => {
    const file = office('Review.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="Cover" r:id="a"/><sheet name="Inputs" r:id="b"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/><Relationship Id="b" Target="worksheets/sheet2.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': '<worksheet><row r="2"><c r="B2"><v>2022</v></c></row></worksheet>',
      'xl/worksheets/sheet2.xml': `<worksheet>
        <row r="4"><c r="A4"><v>Name</v></c><c r="D4"><v>PV</v></c></row>
        <row r="7"><c r="A7"><v>Dune</v></c><c r="D7"><v>700</v></c></row>
        <row r="9"><c r="C9"><v>Development cost</v></c><c r="F9"><v>Project</v></c></row>
        <row r="10"><c r="C10"><v>50</v></c><c r="F10"><v>Dune</v></c></row>
      </worksheet>`,
    });
    const batch = await readGateFiles([file]);
    expect(batch.projects).toMatchObject([{ name: 'Dune', fields: [
      { field: 'payoff_pv', sources: [{ location: 'Inputs!D7', value: '700' }] },
      { field: 'development_cost', sources: [{ location: 'Inputs!C10', value: '50' }] },
    ] }]);
    expect(batch.skipped).toMatchObject([{ location: 'Cover!B2', raw: '2022' }]);
  });

  it('stops at merged Word cells instead of guessing which cost they represent', async () => {
    const word = table([['Project', 'Launch cost', 'Development cost'], ['Dune', '750']])
      .replaceAll('a:', 'w:').replaceAll(/<\/?w:txBody>/g, '')
      .replace('<w:tc><w:p><w:r><w:t>750', '<w:tc><w:tcPr><w:gridSpan w:val="2"/></w:tcPr><w:p><w:r><w:t>750');
    const file = office('Decision.docx', { 'word/document.xml': `<w:document xmlns:w="w">${word}</w:document>` });
    await expect(readGateFiles([file])).rejects.toThrow(/Table 1.*merged/i);
  });

  it('keeps line breaks between different numbers and clears the previous project after a table', async () => {
    const word = table([['Project', 'Launch cost'], ['Dune', '100'], ['Seafoam', '200']])
      .replaceAll('a:', 'w:').replaceAll(/<\/?w:txBody>/g, '')
      .replace('<w:t>100</w:t>', '<w:t>100</w:t><w:br/><w:t>300</w:t>');
    const file = office('Decision.docx', {
      'word/document.xml': `<w:document xmlns:w="w"><w:p><w:t>Project: Prior</w:t></w:p>${word}
        <w:p><w:t>Launch cost: 900</w:t></w:p></w:document>`,
    });
    const batch = await readGateFiles([file]);
    expect(batch.projects).toMatchObject([{ name: 'Seafoam', fields: [{ sources: [{ value: '200' }] }] }]);
    expect(batch.skipped).toMatchObject([
      { location: 'Table 1!B2', raw: '100\n300' }, { location: 'Paragraph 8', raw: '900' },
    ]);
  });

  it('keeps the column map when a project name or description matches a heading', async () => {
    const file = new File(['Name,Development cost,Description\nProject,100,Name\nDune,120,Project\nLater,490,Review'], 'Notes.csv');
    const batch = await readGateFiles([file]);
    expect(batch.projects.map(({ name, fields }) => [name, fields[0]?.sources[0]?.value])).toEqual([
      ['Project', '100'], ['Dune', '120'], ['Later', '490'],
    ]);
  });

  it('recognizes explicit portfolio export headings and keeps differently worded evidence for the same input', async () => {
    const exportFile = new File([
      'Project Name,Pipeline Status,Current Stage,Current Gate,Project Lead Name,Estimated Development Cost (USD),Testing Cost Estimate,Estimated Launch Cost,Estimated Feasibility Cost\n' +
      'Dune,On Hold,Development,Gate #3,Alex Reed,35000,24000,12000,5000',
    ], 'Pipeline.csv');
    const minutes = new File(['Project: Dune\nGate: 3\nStatus: on-hold\nDevelopment cost: 38000'], 'Minutes.txt');
    const batch = await readGateFiles([exportFile, minutes]);
    expect(batch.projects).toMatchObject([{ name: 'Dune', fields: [
      { field: 'status', sources: [{ label: 'Pipeline Status', raw: 'On Hold', value: 'on-hold' }, { value: 'on-hold' }] },
      { field: 'stage', sources: [{ value: 'development' }] },
      { field: 'gate_number', sources: [{ label: 'Current Gate', raw: 'Gate #3', value: '3' }, { value: '3' }] },
      { field: 'lead', sources: [{ value: 'Alex Reed' }] },
      { field: 'development_cost', sources: [{ location: 'F2', value: '35000' }, { raw: '38000' }] },
      { field: 'validation_cost', sources: [{ location: 'G2', value: '24000' }] },
      { field: 'commercialization_cost', sources: [{ location: 'H2', value: '12000' }] },
      { field: 'feasibility_cost', sources: [{ location: 'I2', value: '5000' }] },
    ] }]);
    expect(reviewedRows(batch, new Map()).conflicts).toBe(1);
    expect(batch.skipped).toHaveLength(0);
  });

  it('shows ambiguous text, totals, results and unsupported workflow values as left out', async () => {
    const file = new File([
      'Project Title,Owner,Pipeline Status,Current Stage,Current Gate,Total Cost,Cost,Estimated Revenue,Estimated Development Cost (EUR),Pt,Ps,ECV\n' +
      'Dune,Alex Reed,Go,Prototype,Gate 2 or 3,10000,5000,30000,1500,90%,75%,20000',
    ], 'Pipeline.csv');
    const batch = await readGateFiles([file]);
    expect(batch.projects).toEqual([]);
    expect(batch.skipped.map(({ label }) => label)).toEqual([
      'Owner', 'Pipeline Status', 'Current Stage', 'Current Gate', 'Total Cost', 'Cost', 'Estimated Revenue',
      'Estimated Development Cost (EUR)', 'Pt', 'Ps', 'ECV',
    ]);
  });

  it.each(['B3', 'A2', '2'])('rejects an inconsistent or duplicate workbook coordinate %s', async (address) => {
    const book = office('Costs.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="r"><sheets><sheet name="Costs" r:id="a"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': `<worksheet>
        <row r="1"><c r="A1"><v>Name</v></c><c r="B1"><v>PV</v></c></row>
        <row r="2"><c r="A2"><v>Dune</v></c><c r="${address}"><v>100</v></c></row>
      </worksheet>`,
    });
    await expect(readGateFiles([book])).rejects.toThrow(/cell reference/i);
  });

  it('offers only unambiguous values when the text contains an alternative with unknown units', async () => {
    const notes = new File(['Project: East\nDevelopment cost: 32 or 12M\nPv: 45%\nPV: 35000\npv: 0.25'], 'Board.txt');
    const batch = await readGateFiles([notes]);
    expect(batch.skipped.map(({ location }) => location)).toEqual(['Line 2', 'Line 5']);
    const { csv } = reviewedRows(batch, new Map());
    expect(csv).not.toContain('32');
    expect(csv).toContain('0.45');
    expect(csv).toContain('35000');
  });
});

it('locates blank inputs once per project and field without creating values or dropping explicit zeroes', async () => {
  const sheet = new File(['Name,Launch cost,Development cost,Owner\nSeafoam,,15000,Casey\nDune,,25000,\nSeafoam,,15000,'], 'sheet.csv');
  const notes = new File(['Project: dune\nLaunch cost: 0'], 'notes.txt');
  const batch = await readGateFiles([sheet, notes]);
  expect(batch.missing).toEqual([{ project: 'Seafoam', label: 'Launch cost', location: 'B2', file: 'sheet.csv', raw: '' }]);
  expect(batch.skipped[0]).toMatchObject({ project: 'Seafoam', label: 'Owner', location: 'D2' });
  const { evidence } = reviewedRows(batch, new Map());
  expect(evidence.get('seafoam')?.some((source) => source.field === 'commercialization_cost')).toBe(false);
  expect(evidence.get('dune')).toContainEqual(expect.objectContaining({ field: 'commercialization_cost', value: '0' }));
});

describe('migration parsing limits', () => {
  it('parses long whitespace-padded lines in linear time without backtracking hangs', async () => {
    const text = new File([' '.repeat(5000) + 'a'], 'Spaces.txt');
    const start = performance.now();
    await readGateFiles([text]);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it('rejects a workbook that references the same worksheet more than once', async () => {
    const book = office('Repeated.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="urn:r"><sheets><sheet name="One" r:id="a"/><sheet name="Two" r:id="b"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/><Relationship Id="b" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': '<worksheet><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c><c r="B1" t="inlineStr"><is><t>PV</t></is></c></row></worksheet>',
    });
    await expect(readGateFiles([book])).rejects.toThrow(/more than once/i);
  });

  it('rejects shared-string text amplification past the workbook text budget', async () => {
    const big = 'x'.repeat(200_000);
    const rows = Array.from({ length: 70 }, (_, i) => `<row r="${i + 2}"><c r="A${i + 2}" t="s"><v>0</v></c></row>`).join('');
    const book = office('Amplify.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="urn:r"><sheets><sheet name="One" r:id="a"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/sharedStrings.xml': `<sst><si><t>${big}</t></si></sst>`,
      'xl/worksheets/sheet1.xml': `<worksheet><row r="1"><c r="A1" t="inlineStr"><is><t>Name</t></is></c></row>${rows}</worksheet>`,
    });
    await expect(readGateFiles([book])).rejects.toThrow(/12 MB of text/i);
  });

  it('reports a missing part cleanly when a relationship targets an Object.prototype property', async () => {
    const book = office('Proto.xlsx', {
      'xl/workbook.xml': '<workbook xmlns:r="urn:r"><sheets><sheet name="One" r:id="a"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="a" Target="/toString"/></Relationships>',
    });
    await expect(readGateFiles([book])).rejects.toThrow('Missing toString.');
  });
});
