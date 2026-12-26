import { describe, expect, it } from 'vitest';
import type { ProcessVariant } from '../prism-project';
import { allowedStageMoves, closingGate, gatesFor, openingGate, STAGES, stageOpenedBy, stagesFor } from '../stage-gate-map';

/** docs/specs/gates.md, G-02: gateNumber by stage, in STAGES order. */
const OPENING: Record<ProcessVariant, number[]> = {
  full: [1, 1, 2, 3, 4, 5, 5],
  lite: [1, 1, 1, 3, 3, 5, 5],
  xpress: [1, 1, 1, 3, 3, 3, 3],
  td: [1, 1, 2, 3],
  // docs/specs/strategy.md, S-12: discovery, business-case, development, testing, launch, post-launch.
  rapid: [1, 1, 2, 3, 4, 4],
};

/** The spec's gate-free forward moves: the stages whose next move passes no gate. */
const GATE_FREE: Record<ProcessVariant, string[]> = {
  full: ['launch'],
  lite: ['scoping', 'development', 'launch'],
  xpress: ['scoping', 'development', 'testing', 'launch'],
  td: [],
  rapid: ['launch'],
};

const VARIANTS = Object.keys(OPENING) as ProcessVariant[];

describe('stage-gate map', () => {
  it.each(VARIANTS)('%s: the gate that opens each stage', (variant) => {
    expect(stagesFor(variant).map((stage) => openingGate(variant, stage))).toEqual(OPENING[variant]);
  });

  it('holds the gates of each variant', () => {
    expect(VARIANTS.map((v) => gatesFor(v))).toEqual([[1, 2, 3, 4, 5], [1, 3, 5], [1, 3], [1, 2, 3, 4], [1, 2, 3, 4]]);
  });

  it.each(VARIANTS)('%s: a stage moves on without a gate exactly where the spec says', (variant) => {
    const stages = stagesFor(variant);
    const free = stages.filter((stage, i) => i < stages.length - 1 && closingGate(variant, stage) === null);
    expect(free).toEqual(GATE_FREE[variant]);
  });

  it.each(VARIANTS)('%s: the gate that closes a stage opens the next one', (variant) => {
    const stages = stagesFor(variant);
    stages.slice(0, -1).forEach((stage, i) => {
      const next = stages[i + 1]!;
      expect(openingGate(variant, next), `${stage} -> ${next}`).toBe(closingGate(variant, stage) ?? openingGate(variant, stage));
    });
  });

  it('knows the stage a Go at each gate opens, and that TD hands the project on at Gate 4', () => {
    expect(Object.fromEntries(VARIANTS.map((v) => [v, gatesFor(v).map((gate) => stageOpenedBy(v, gate))]))).toEqual({
      full: ['scoping', 'business-case', 'development', 'testing', 'launch'],
      lite: ['scoping', 'development', 'launch'],
      xpress: ['scoping', 'development'],
      td: ['scoping', 'business-case', 'development', null],
      rapid: ['business-case', 'development', 'testing', 'launch'],
    });
    expect(stageOpenedBy('lite', 4)).toBeNull();
  });

  it('offers TD up to development, and gives later stages its last gate', () => {
    expect(stagesFor('td')).toEqual(STAGES.slice(0, 4));
    expect(closingGate('td', 'development')).toBe(4);
    expect(openingGate('td', 'launch')).toBe(4);
  });

  it('offers RAPID its four stages around the idea and ongoing production, with no scoping', () => {
    expect(stagesFor('rapid')).toEqual(['discovery', 'business-case', 'development', 'testing', 'launch', 'post-launch']);
    expect((['discovery', 'business-case', 'development', 'testing'] as const).map((s) => closingGate('rapid', s))).toEqual([1, 2, 3, 4]);
  });

  it('uses only gates the variant holds', () => {
    for (const variant of VARIANTS) {
      for (const stage of stagesFor(variant)) {
        expect(gatesFor(variant)).toContain(openingGate(variant, stage));
        const closing = closingGate(variant, stage);
        if (closing !== null) expect(gatesFor(variant)).toContain(closing);
      }
    }
  });
});

describe('allowedStageMoves', () => {
  it('stays put where a gate closes the stage', () => {
    expect(allowedStageMoves({ processVariant: 'full', stage: 'development' })).toEqual(['development']);
    expect(allowedStageMoves({ processVariant: 'full', stage: 'testing' })).toEqual(['testing']);
    expect(allowedStageMoves({ processVariant: 'td', stage: 'development' })).toEqual(['development']);
  });

  it('moves forward through stages no gate closes', () => {
    expect(allowedStageMoves({ processVariant: 'full', stage: 'launch' })).toEqual(['launch', 'post-launch']);
    expect(allowedStageMoves({ processVariant: 'lite', stage: 'scoping' })).toEqual(['scoping', 'business-case']);
    expect(allowedStageMoves({ processVariant: 'lite', stage: 'development' })).toEqual(['development', 'testing']);
    expect(allowedStageMoves({ processVariant: 'xpress', stage: 'development' })).toEqual([
      'development',
      'testing',
      'launch',
      'post-launch',
    ]);
  });

  it('never moves back: that is a Recycle decision', () => {
    for (const variant of VARIANTS) {
      for (const stage of stagesFor(variant)) {
        const moves = allowedStageMoves({ processVariant: variant, stage });
        expect(moves[0]).toBe(stage);
        for (const move of moves) expect(STAGES.indexOf(move)).toBeGreaterThanOrEqual(STAGES.indexOf(stage));
      }
    }
  });

  it('keeps a stage the variant does not offer', () => {
    expect(allowedStageMoves({ processVariant: 'td', stage: 'testing' })).toEqual(['testing']);
  });
});
