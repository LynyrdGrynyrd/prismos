import { describe, expect, it } from 'vitest';
import type { PrismRater, PrismRaterScores } from '@/modules/projects/model';
import { calculateAiJury, JURY_AGREEMENT_BAND, JURY_GAP_FLAG } from '../ai-jury';
import { calculateAllPrism, calculatePs } from '../prism-calculator';
import { PRISM_CRITERIA } from '../prism-criteria';
import { DEFAULT_PS_MODEL } from '../ps-model';

/** Every sub-factor scored `score`, so the run's total is 10 × score. */
function uniform(raterId: string, score: number): PrismRaterScores {
  return {
    raterId,
    criterionScores: PRISM_CRITERIA.map((c) => ({
      criterionId: c.id,
      subFactorScores: c.subFactors.map((sf) => ({ subFactorId: sf.id, score })),
    })),
  };
}

const human: PrismRater = { id: 'team', name: 'Team', type: 'human' };
const ai = (id: string, model?: string): PrismRater => ({
  id,
  name: id,
  type: 'ai-generated',
  ...(model !== undefined && { model }),
});

function jury(raters: PrismRater[], raterScores: PrismRaterScores[]) {
  const evaluation = { raters: [human, ...raters], raterScores: [uniform('team', 8), ...raterScores] };
  return calculateAiJury({ ...evaluation, calculations: calculateAllPrism(evaluation, DEFAULT_PS_MODEL) }, DEFAULT_PS_MODEL);
}

/** CORE, Table 2: the five models' mean totals over 36 projects (Cooper, 2026). */
const CORE_TABLE_2 = [
  ['Claude', 62.5],
  ['Gemini', 67.5],
  ['Perplexity Pro', 61.8],
  ['DeepSeek', 72.5],
  ['ChatGPT', 63.8],
] as const;

describe('calculateAiJury (P-03)', () => {
  it('names the conventions: a 5-point band around the median model, a 10-point team gap', () => {
    expect([JURY_AGREEMENT_BAND, JURY_GAP_FLAG]).toEqual([5, 10]);
  });

  it("finds CORE's consensus in Table 2: 4 models agree on 63.9, DeepSeek is outside the band", () => {
    const result = jury(
      CORE_TABLE_2.map(([model]) => ai(model, model)),
      CORE_TABLE_2.map(([model, total]) => uniform(model, total / 10)),
    );
    expect(result.median).toBeCloseTo(63.8, 5);
    expect(result.votes.filter((v) => v.inBand).map((v) => v.model)).toEqual(['Claude', 'Gemini', 'Perplexity Pro', 'ChatGPT']);
    expect(result.votes.find((v) => v.model === 'DeepSeek')?.inBand).toBe(false);
    expect(result.consensus).toBeCloseTo(63.9, 5);
    expect(result.consensusPs).toBeCloseTo(calculatePs(63.9, DEFAULT_PS_MODEL), 5);
    expect(result.spread).toBeCloseTo(4.43, 2);
  });

  it('compares the team with the consensus: 80 against 63.9 is a flagged 16.1-point gap', () => {
    const result = jury(
      CORE_TABLE_2.map(([model]) => ai(model, model)),
      CORE_TABLE_2.map(([model, total]) => uniform(model, total / 10)),
    );
    expect(result.gap).toBeCloseTo(16.1, 5);
    expect(result.gapFlagged).toBe(true);
    expect(result.criterionGaps.every((row) => row.flagged && row.gap > 1.5)).toBe(true);
  });

  it('flags a gap of exactly 10 points, and not one just under', () => {
    const runs = { raters: [ai('a', 'Claude'), ai('b', 'Gemini')], raterScores: [uniform('a', 5), uniform('b', 5)] };
    const none = calculateAllPrism(runs, DEFAULT_PS_MODEL);
    const { consensus } = calculateAiJury({ ...runs, calculations: none }, DEFAULT_PS_MODEL);
    // The team's total is set from the consensus, so the gap is 10 to the last digit.
    const against = (gap: number) => calculateAiJury({ ...runs, calculations: { ...none, totalScore: consensus! + gap } }, DEFAULT_PS_MODEL);
    expect(against(10)).toMatchObject({ gap: 10, gapFlagged: true });
    expect(against(-10)).toMatchObject({ gap: -10, gapFlagged: true });
    expect(against(9.9).gapFlagged).toBe(false);
  });

  it('counts one model once however its name is typed: "claude" is a later run of "Claude"', () => {
    const result = jury([ai('c1', 'Claude'), ai('c2', 'claude'), ai('g', 'Gemini')], [uniform('c1', 9), uniform('c2', 7), uniform('g', 7)]);
    expect(result.votes.map((v) => v.raterId)).toEqual(['c2', 'g']);
    expect(result.superseded).toEqual(['c1']);
  });

  it('gives no consensus when two models are 10 points apart', () => {
    const result = jury([ai('a', 'Claude'), ai('b', 'Gemini')], [uniform('a', 6.25), uniform('b', 7.25)]);
    expect(result.votes).toHaveLength(2);
    expect(result.votes.every((v) => !v.inBand)).toBe(true);
    expect(result).toMatchObject({ consensus: null, consensusPs: null, gap: null, gapFlagged: false, criterionGaps: [] });
  });

  it('needs two models: one model is no jury', () => {
    const result = jury([ai('a', 'Claude')], [uniform('a', 6.5)]);
    expect(result).toMatchObject({ median: null, consensus: null, spread: null, gap: null });
    expect(result.votes.map((v) => v.model)).toEqual(['Claude']);
  });

  it("counts a model's latest complete run once, and lists the earlier runs as superseded", () => {
    const result = jury(
      [ai('c1', 'Claude'), ai('g1', 'Gemini'), ai('c2', 'Claude')],
      [uniform('c1', 9), uniform('g1', 6.5), uniform('c2', 6.3)],
    );
    expect(result.votes.map((v) => [v.model, v.raterId])).toEqual([
      ['Claude', 'c2'],
      ['Gemini', 'g1'],
    ]);
    expect(result.superseded).toEqual(['c1']);
    expect(result.consensus).toBeCloseTo(64, 5);
  });

  it('leaves out a run with no model recorded, and a run not scored 7 of 7', () => {
    const partial: PrismRaterScores = { raterId: 'p', criterionScores: uniform('p', 6).criterionScores.slice(0, 6) };
    const result = jury(
      [ai('old'), ai('p', 'Gemini'), ai('c', 'Claude'), ai('d', 'DeepSeek')],
      [uniform('old', 1), partial, uniform('c', 6.4), uniform('d', 6.6)],
    );
    expect(result.noModel).toEqual(['old']);
    expect(result.incomplete).toEqual(['p']);
    expect(result.votes.map((v) => v.model)).toEqual(['Claude', 'DeepSeek']);
    expect(result.consensus).toBeCloseTo(65, 5);
  });

  it('has no team gap while the team has no total', () => {
    const evaluation = { raters: [ai('a', 'Claude'), ai('b', 'Gemini')], raterScores: [uniform('a', 6.4), uniform('b', 6.6)] };
    const result = calculateAiJury({ ...evaluation, calculations: calculateAllPrism(evaluation, DEFAULT_PS_MODEL) }, DEFAULT_PS_MODEL);
    expect(result.consensus).toBeCloseTo(65, 5);
    expect(result).toMatchObject({ gap: null, gapFlagged: false, criterionGaps: [] });
  });

  it('compares each criterion the team scored even before the team has a total', () => {
    const partTeam: PrismRaterScores = { raterId: 'team', criterionScores: uniform('team', 8).criterionScores.slice(0, 6) };
    const evaluation = {
      raters: [human, ai('a', 'Claude'), ai('b', 'Gemini')],
      raterScores: [partTeam, uniform('a', 6), uniform('b', 6)],
    };
    const result = calculateAiJury({ ...evaluation, calculations: calculateAllPrism(evaluation, DEFAULT_PS_MODEL) }, DEFAULT_PS_MODEL);
    expect(result.gap).toBeNull();
    expect(result.criterionGaps.map((row) => [row.criterionId, row.gap])).toEqual(
      PRISM_CRITERIA.slice(0, 6).map((c) => [c.id, 2]),
    );
  });

  it('flags a criterion only when team and consensus are more than 1.5 apart, as debate zones are', () => {
    const result = jury([ai('a', 'Claude'), ai('b', 'Gemini')], [uniform('a', 6.5), uniform('b', 6.5)]);
    expect(result.criterionGaps.map((row) => [row.gap, row.flagged])).toEqual(PRISM_CRITERIA.map(() => [1.5, false]));
  });
});
