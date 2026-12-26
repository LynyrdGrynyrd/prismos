import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { GATE_2_PAYOFF_NOTE } from '@/modules/financials/model';
import { PS_DISCLAIMER } from '@/modules/prism/model';
import { getFrameworkById, METHODOLOGY_FRAMEWORKS } from '../methodology-frameworks';

describe('the PRISM methodology entry', () => {
  const theory = getFrameworkById('prism')!.theory;

  it('scores each criterion 1-10', () => {
    expect(theory).toContain('scores each criterion 1-10');
  });

  it("says the default reproduces Cooper's 2025 data, and what 2026 changed", () => {
    expect(theory).toContain('2025');
    expect(theory).toContain('2026');
    expect(theory).toContain('15-18 points');
    expect(theory).toContain('project type');
    expect(theory).toContain('relative index');
  });

  // Cooper's conversion is undisclosed (registry): the fitted table is Pippin's, not part of his model.
  it("names Pippin, not Cooper's model, as what converts the score through the fitted table", () => {
    expect(theory).toContain("Pippin makes that conversion through a lookup table fitted to Cooper's published examples");
  });

  it('shows Ps as a whole percent', () => {
    expect(theory).toContain('71.26 gives 80%, where the 2025 conversion gives 65%');
    expect(theory).not.toMatch(/\d+\.\d+%/);
  });
});

describe('the Ps disclaimer in framework texts', () => {
  it('gives the PRISM formula notes PS_DISCLAIMER, not a hand-typed wording', () => {
    expect(getFrameworkById('prism')!.formula.notes).toContain(PS_DISCLAIMER);
  });

  it('has no other wording of the disclaimer in any framework', () => {
    const texts = METHODOLOGY_FRAMEWORKS.flatMap((f) => [f.theory, f.formula.notes ?? '']).map((text) => text.replaceAll(PS_DISCLAIMER, ''));
    for (const text of texts) expect(text).not.toMatch(/undisclosed|not disclosed|Ps is an approximation/i);
  });
});

describe('the ECV Standard entry', () => {
  it('defines Pts as the overall probability of success, as calculateEcvStandard does', () => {
    const pts = getFrameworkById('ecv-standard')!.formula.variables!.find((v) => v.symbol === 'Pts');
    expect(pts?.description).toBe('Overall probability of success (technical and commercial)');
  });
});

// Cooper equation registry, 2026-12-15: corrections that change no number.
describe('the ECV entries, against the registry', () => {
  const ecvIds = ['ecv-standard', 'ecv-two-factor', 'ecv-gate-specific'];

  it('calls S the present value of future earnings, never of revenues', () => {
    for (const id of ecvIds) {
      const payoff = getFrameworkById(id)!.formula.variables!.find((v) => v.symbol === 'S' || v.symbol === 'PV');
      expect(payoff?.description).toMatch(/^Present value of future earnings/);
    }
  });

  it('says the standard form is one-stage, with no option to stop', () => {
    const theory = getFrameworkById('ecv-standard')!.theory;
    expect(theory).toContain('one-stage version');
    expect(theory).not.toMatch(/captures that optionality|real option/);
  });

  it('does not credit the two-factor form to ECV 2023, which does not print it', () => {
    expect(getFrameworkById('ecv-two-factor')!.citations.map((c) => c.text).join('\n')).not.toMatch(/2023/);
  });

  it('notes that Cooper prints the Gate 2 payoff term without Pf', () => {
    expect(getFrameworkById('ecv-gate-specific')!.formula.notes).toContain(GATE_2_PAYOFF_NOTE);
  });
});

describe('the frameworks\' calls to action', () => {
  it.each(METHODOLOGY_FRAMEWORKS.map((f) => [f.id, f] as const))('%s leads to an app page, not back to its own page', (id, framework) => {
    expect(framework.tryItHref.startsWith(`/methodology/${id}`)).toBe(false);
  });
});

// Research pass, 2026-12-15: each method page says where its numbers stop holding.
describe('the method limits from the literature pass', () => {
  const notes = (id: string) => getFrameworkById(id)!.formula.notes ?? '';
  const sources = (id: string) => getFrameworkById(id)!.citations.map((c) => c.text).join('\n');

  it('Table 1: corner cells are model endpoints, and success is U-shaped in innovativeness', () => {
    expect(notes('success-probabilities')).toMatch(/corner cells are the model's endpoints/);
    expect(sources('success-probabilities')).toMatch(/Castellion.*Markham[\s\S]*Kleinschmidt.*Cooper, R\.G\. \(1991\)/);
  });

  it('PI: optimal only for divisible projects under one limit, with Cooper cited first', () => {
    expect(notes('productivity-index')).toMatch(/optimal only when projects can be funded in part/);
    expect(getFrameworkById('productivity-index')!.citations[0]!.text).toMatch(/^Cooper/);
    expect(sources('productivity-index')).toMatch(/Lorie.*Savage.*1955/);
  });

  it('gate-specific ECV: a portfolio total assumes independent projects', () => {
    expect(notes('ecv-gate-specific')).toMatch(/as if the projects were independent/);
    expect(sources('ecv-gate-specific')).toMatch(/Blau.*2004/);
  });

  it('gates with teeth: kills split where Development starts, as on the Portfolio page', () => {
    expect(notes('gates-with-teeth')).toMatch(/under 10%/);
    expect(notes('gates-with-teeth')).not.toMatch(/overall ~50% attrition/);
    expect(sources('gates-with-teeth')).toMatch(/Edgett.*2011/);
  });

  // The prose uses short names; only the calculator below reproduces the tables' printed wording.
  it("Success Probabilities: claims Cooper's printed wording for the calculator's tables only", () => {
    const theory = getFrameworkById('success-probabilities')!.theory;
    expect(theory).toContain("The calculator below gives both tables in Cooper's printed wording");
    expect(theory).not.toMatch(/Every title, label/);
  });

  it('gates with teeth: one survey found strict gates hurt novel products', () => {
    expect(notes('gates-with-teeth')).toMatch(/One survey of 120 projects .* \(Sethi & Iqbal 2008\)/);
    expect(sources('gates-with-teeth')).toMatch(/Sethi, R\., & Iqbal, Z\. \(2008\)/);
  });
});

// Cooper's 1981 paper is 10.1109/TEM.1981.6448587; ...6448589 is Steward's design structure paper.
describe('Cooper (1981) citation', () => {
  it('links every citation of the paper to its own DOI', () => {
    const citations = METHODOLOGY_FRAMEWORKS.flatMap((framework) => framework.citations)
      .filter((citation) => citation.text.includes('An Empirically Derived New Product Project Selection Model'));
    expect(citations.length).toBeGreaterThan(1);
    for (const citation of citations) expect(citation.doi).toBe('10.1109/TEM.1981.6448587');
  });
});

// Report 31, section 5: no study gives a figure for what a premortem achieves, and the popular one is a misquote.
describe('the premortem', () => {
  const FIGURE = /\d\s*(%|per ?cent|times\b)/i;

  it('has a method page with no figure for what it achieves', () => {
    expect(JSON.stringify(getFrameworkById('premortem'))).not.toMatch(FIGURE);
  });

  it('is named beside no figure anywhere in the app', () => {
    const lines = ['app', 'modules', 'composition', 'shared']
      .flatMap((root) => fs.readdirSync(root, { recursive: true, encoding: 'utf8' }).map((file) => path.join(root, file)))
      .filter((file) => /\.tsx?$/.test(file) && !file.includes('__tests__'))
      .flatMap((file) => fs.readFileSync(file, 'utf8').split('\n'))
      .filter((line) => /pre-?mortem/i.test(line));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) expect(line).not.toMatch(FIGURE);
  });
});
