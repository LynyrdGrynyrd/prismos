import { describe, expect, it } from 'vitest';
import { parseAiRunOutput } from '../ai-run-output';

/** A full AI-PRISM run in the shape the prompt asks for (Cooper & Brem 2026, Table 1, tool 15). */
const FULL_RUN = {
  scores: { PA1: 8, PA2: 7 },
  factorSd: { PA: 1.2, MA: 0.8, LMS: 1.5, LTS: 0.6, CNL: 1, TF: 2, EF: 0.4 },
  totalSd: 6.5,
  reasoning: { PA1: 'Clear halogen-free advantage.', PA2: 'Meets the cable makers\' flame tests.' },
  strengths: ['Strong technical lead', 'Committed lead customer'],
  weaknesses: ['Unproven at scale'],
  bearCase: 'The incumbent matches the price within a year and the lead customer delays its line.',
  risks: [
    { risk: 'Scale-up yield', likelihood: 'medium', impact: 'high', mitigation: 'Pilot run at the toll compounder first.' },
    { risk: 'Raw material supply', likelihood: 'Low', impact: 'Medium', mitigation: 'Qualify a second supplier.' },
  ],
  nextSteps: ['Run the pilot batch', 'Book the UL test'],
  recommendation: 'Go, with the pilot batch as a condition.',
};

describe('parseAiRunOutput (P-04)', () => {
  it('keeps every section of a full run', () => {
    const { output, dropped, ignored } = parseAiRunOutput(FULL_RUN);
    expect(dropped).toEqual([]);
    expect(ignored).toEqual([]);
    expect(output).toEqual({
      factorSd: FULL_RUN.factorSd,
      totalSd: 6.5,
      reasoning: FULL_RUN.reasoning,
      strengths: FULL_RUN.strengths,
      weaknesses: FULL_RUN.weaknesses,
      bearCase: FULL_RUN.bearCase,
      risks: [
        FULL_RUN.risks[0],
        { risk: 'Raw material supply', likelihood: 'low', impact: 'medium', mitigation: 'Qualify a second supplier.' },
      ],
      nextSteps: FULL_RUN.nextSteps,
      recommendation: FULL_RUN.recommendation,
    });
  });

  it('never keeps a stated total or Ps, and names what it ignored', () => {
    const { output, ignored } = parseAiRunOutput({ ...FULL_RUN, ps: 99, totalScore: 99, probability: 0.99, tps: 99 });
    expect(ignored).toEqual(['ps', 'probability', 'totalScore', 'tps']);
    expect(JSON.stringify(output)).not.toContain('99');
  });

  it('drops only a bad risks section and names it', () => {
    const { output, dropped } = parseAiRunOutput({
      ...FULL_RUN,
      risks: [...FULL_RUN.risks, { risk: 'Price war', likelihood: 'certain', impact: 'high', mitigation: 'None' }],
    });
    expect(dropped).toEqual(['risks']);
    expect(output.risks).toBeUndefined();
    expect(output.bearCase).toBe(FULL_RUN.bearCase);
    expect(output.nextSteps).toEqual(FULL_RUN.nextSteps);
  });

  it('drops a section with an unknown id, an SD out of range, or an empty list', () => {
    const { output, dropped } = parseAiRunOutput({
      ...FULL_RUN,
      factorSd: { ...FULL_RUN.factorSd, XX: 1 },
      totalSd: 140,
      reasoning: { PA9: 'No such sub-factor' },
      strengths: [],
    });
    expect(dropped).toEqual(['factorSd', 'totalSd', 'reasoning', 'strengths']);
    expect(Object.keys(output)).toEqual(['weaknesses', 'bearCase', 'risks', 'nextSteps', 'recommendation']);
  });

  it('caps lists and text', () => {
    const { dropped } = parseAiRunOutput({
      nextSteps: Array.from({ length: 11 }, (_, i) => `Step ${i}`),
      bearCase: 'x'.repeat(4_001),
      risks: Array.from({ length: 21 }, () => FULL_RUN.risks[0]),
    });
    expect(dropped).toEqual(['bearCase', 'risks', 'nextSteps']);
  });

  it('returns nothing for scores alone', () => {
    expect(parseAiRunOutput({ scores: { PA1: 8 } })).toEqual({ output: {}, dropped: [], ignored: [] });
  });
});
