import { describe, expect, it } from 'vitest';
import {
  CANVAS_GATE_REQUIREMENTS,
  getCanvasCompletionStatus,
  isBriefComplete,
} from '../canvas-validation';
import type { ProcessVariant, TrackType } from '@/modules/projects/model';
import {
  COMPLETE_CANVAS,
  EMPTY_CANVAS,
  PARTIAL_CANVAS_GATE2,
  WHITESPACE_ONLY_CANVAS,
  makeProject,
} from '@/composition/testing/fixtures/canvas-fixtures';

describe('CANVAS_GATE_REQUIREMENTS', () => {
  it('Gate 1 requires only project name + description', () => {
    expect(CANVAS_GATE_REQUIREMENTS[1]).toHaveLength(2);
    expect(CANVAS_GATE_REQUIREMENTS[1].every((f) => f.source === 'project')).toBe(true);
  });

  it('Gate 2 adds targetMarket + valueProposition', () => {
    expect(CANVAS_GATE_REQUIREMENTS[2]).toHaveLength(4);
    const canvasFields = CANVAS_GATE_REQUIREMENTS[2].filter((f) => f.source === 'canvas').map((f) => f.key);
    expect(canvasFields).toEqual(['targetMarket', 'valueProposition']);
  });

  it('Gate 3 adds technicalApproach + competitiveLandscape', () => {
    expect(CANVAS_GATE_REQUIREMENTS[3]).toHaveLength(6);
    const canvasFields = CANVAS_GATE_REQUIREMENTS[3].filter((f) => f.source === 'canvas').map((f) => f.key);
    expect(canvasFields).toContain('technicalApproach');
    expect(canvasFields).toContain('competitiveLandscape');
  });

  it('Gate 4 + Gate 5 require all 7 fields (2 project + 5 canvas)', () => {
    expect(CANVAS_GATE_REQUIREMENTS[4]).toHaveLength(7);
    expect(CANVAS_GATE_REQUIREMENTS[5]).toHaveLength(7);
  });
});

describe('getCanvasCompletionStatus — the gate read for a gate number (commercial full)', () => {
  // Nothing filled, so every required field is missing.
  const blank = makeProject({ name: '', description: '', canvasCompleteness: 'empty' });
  const required = (gate: number) => getCanvasCompletionStatus(blank, gate).missing;

  it('returns Gate 1 requirements for gate=1', () => {
    expect(required(1)).toEqual(CANVAS_GATE_REQUIREMENTS[1]);
  });

  it('clamps gate < 1 to 1', () => {
    expect(required(0)).toEqual(CANVAS_GATE_REQUIREMENTS[1]);
    expect(required(-5)).toEqual(CANVAS_GATE_REQUIREMENTS[1]);
  });

  it('clamps gate > 5 to 5', () => {
    expect(required(6)).toEqual(CANVAS_GATE_REQUIREMENTS[5]);
    expect(required(99)).toEqual(CANVAS_GATE_REQUIREMENTS[5]);
  });

  it('rounds non-integer gates', () => {
    expect(required(2.4)).toEqual(CANVAS_GATE_REQUIREMENTS[2]);
    expect(required(2.6)).toEqual(CANVAS_GATE_REQUIREMENTS[3]);
  });
});

describe('getCanvasCompletionStatus — variant/track scope', () => {
  it.each<[TrackType, ProcessVariant]>([
    ['technology-development', 'full'],
    ['technology-development', 'lite'],
    ['technology-development', 'xpress'],
    ['commercial', 'td'],
  ])('returns scope=unsupported for invalid trackType=%s + variant=%s combo', (trackType, processVariant) => {
    const project = makeProject({ trackType, processVariant });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.scope).toBe('unsupported');
    expect(result.missing).toEqual([]);
    expect(result.complete).toBe(true);
  });

  it.each<[TrackType, ProcessVariant, string]>([
    ['commercial', 'full', 'commercial-full'],
    ['commercial', 'lite', 'commercial-lite'],
    ['commercial', 'xpress', 'commercial-xpress'],
    ['technology-development', 'td', 'td'],
  ])('returns scope=%s for valid track=%s + variant=%s', (trackType, processVariant, expectedScope) => {
    const project = makeProject({ trackType, processVariant });
    expect(getCanvasCompletionStatus(project, 1).scope).toBe(expectedScope);
  });
});

describe('getCanvasCompletionStatus — Lite variant (gates 1, 3, 5)', () => {
  it('Gate 1 requires only project name + description (same as Full G1)', () => {
    const project = makeProject({ processVariant: 'lite', gate: 1, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.complete).toBe(true);
    expect(result.total).toBe(2);
  });

  it('Gate 3 requires the combined Scoping+BC fields (target market + value prop + technical approach)', () => {
    const project = makeProject({ processVariant: 'lite', gate: 3, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.total).toBe(5);
    expect(result.missing.map((f) => f.key)).toEqual(
      expect.arrayContaining(['targetMarket', 'valueProposition', 'technicalApproach']),
    );
  });

  it('Gate 5 requires all 7 fields', () => {
    const project = makeProject({ processVariant: 'lite', gate: 5, canvasCompleteness: 'complete' });
    const result = getCanvasCompletionStatus(project, 5);
    expect(result.total).toBe(7);
    expect(result.complete).toBe(true);
  });

  it('a gate Lite does not hold reads the highest held gate below it', () => {
    const project = makeProject({ processVariant: 'lite', canvasCompleteness: 'empty' });
    expect(getCanvasCompletionStatus(project, 2).total).toBe(2);
    expect(getCanvasCompletionStatus(project, 4).total).toBe(5);
  });
});

describe('getCanvasCompletionStatus — XPress variant (gates 1, 3)', () => {
  it('Gate 1 requires only project name + description (same as Full G1)', () => {
    const project = makeProject({ processVariant: 'xpress', gate: 1, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.complete).toBe(true);
    expect(result.total).toBe(2);
  });

  it('Gate 3 needs name + description + value proposition', () => {
    const project = makeProject({ processVariant: 'xpress', gate: 3, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.total).toBe(3);
    expect(result.missing.map((f) => f.key)).toContain('valueProposition');
  });

  it('gates above 3 read Gate 3, and Gate 2 reads Gate 1', () => {
    const project = makeProject({ processVariant: 'xpress', canvasCompleteness: 'empty' });
    expect(getCanvasCompletionStatus(project, 5).total).toBe(3);
    expect(getCanvasCompletionStatus(project, 2).total).toBe(2);
  });
});

describe('getCanvasCompletionStatus — TD variant (4 gates, technology-first)', () => {
  it('TD1 requires technicalApproach (technology is the deliverable)', () => {
    const project = makeProject({
      trackType: 'technology-development',
      processVariant: 'td',
      gate: 1,
      canvasCompleteness: 'empty',
    });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.missing.map((f) => f.key)).toContain('technicalApproach');
  });

  it('TD2 adds targetMarket (platform-level applications)', () => {
    const project = makeProject({
      trackType: 'technology-development',
      processVariant: 'td',
      gate: 2,
      canvasCompleteness: 'empty',
    });
    const result = getCanvasCompletionStatus(project, 2);
    expect(result.missing.map((f) => f.key)).toEqual(
      expect.arrayContaining(['technicalApproach', 'targetMarket']),
    );
  });

  it('TD4 requires all 7 fields', () => {
    const project = makeProject({
      trackType: 'technology-development',
      processVariant: 'td',
      gate: 4,
      canvasCompleteness: 'complete',
    });
    const result = getCanvasCompletionStatus(project, 4);
    expect(result.total).toBe(7);
    expect(result.complete).toBe(true);
  });

  it('Gate 5 reads Gate 4 (TD holds gates 1-4)', () => {
    const project = makeProject({
      trackType: 'technology-development',
      processVariant: 'td',
      canvasCompleteness: 'complete',
    });
    const clamped = getCanvasCompletionStatus(project, 5);
    expect(clamped.total).toBe(7);
  });
});

describe('getCanvasCompletionStatus — undefined canvas', () => {
  it('returns scope=undefined-canvas + complete=true (no warnings) when canvas is undefined', () => {
    const project = makeProject({ canvasCompleteness: 'undefined' });
    const result = getCanvasCompletionStatus(project, 4);
    expect(result.scope).toBe('undefined-canvas');
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
  });
});

describe('getCanvasCompletionStatus — Gate 1 (idea screen)', () => {
  it('passes when name + description are filled', () => {
    const project = makeProject({ gate: 1, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.complete).toBe(true);
    expect(result.filled).toBe(2);
    expect(result.total).toBe(2);
  });

  it('fails when name is whitespace-only', () => {
    const project = makeProject({ gate: 1, canvasCompleteness: 'empty', name: '   ' });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.complete).toBe(false);
    expect(result.missing.map((f) => f.key)).toContain('name');
  });

  it('fails when description is whitespace-only', () => {
    const project = makeProject({ gate: 1, canvasCompleteness: 'empty', description: '\t\n' });
    const result = getCanvasCompletionStatus(project, 1);
    expect(result.complete).toBe(false);
    expect(result.missing.map((f) => f.key)).toContain('description');
  });
});

describe('isBriefComplete', () => {
  it('needs a gate that asks for a section of the brief: one filled section at Gate 1 is no complete brief', () => {
    const project = { ...makeProject({ gate: 1 }), canvas: { ...EMPTY_CANVAS, productDescription: 'A compound' } };
    expect(getCanvasCompletionStatus(project, 1).complete).toBe(true);
    expect(isBriefComplete(getCanvasCompletionStatus(project, 1))).toBe(false);
    expect(isBriefComplete(getCanvasCompletionStatus(project, 2))).toBe(false);
  });

  it('is so once every section the gate asks for is filled, and never for a project no gate asks', () => {
    const project = makeProject({ gate: 4, canvasCompleteness: 'complete' });
    expect(isBriefComplete(getCanvasCompletionStatus(project, 4))).toBe(true);
    expect(isBriefComplete(getCanvasCompletionStatus({ ...project, trackType: 'ai-adoption', processVariant: 'rapid' }, 4))).toBe(false);
    expect(isBriefComplete(getCanvasCompletionStatus(makeProject({ canvasCompleteness: 'undefined' }), 4))).toBe(false);
  });
});

describe('getCanvasCompletionStatus — Gate 2', () => {
  it('passes when partial canvas covers Gate 2 fields', () => {
    const project = makeProject({ gate: 2, canvasCompleteness: 'partial' });
    const result = getCanvasCompletionStatus(project, 2);
    expect(result.complete).toBe(true);
    expect(result.filled).toBe(4);
  });

  it('fails on empty canvas at Gate 2', () => {
    const project = makeProject({ gate: 2, canvasCompleteness: 'empty' });
    const result = getCanvasCompletionStatus(project, 2);
    expect(result.complete).toBe(false);
    expect(result.missing.map((f) => f.key)).toEqual(
      expect.arrayContaining(['targetMarket', 'valueProposition']),
    );
  });
});

describe('getCanvasCompletionStatus — Gate 3', () => {
  it('passes with COMPLETE_CANVAS', () => {
    const project = makeProject({ gate: 3, canvasCompleteness: 'complete' });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.complete).toBe(true);
    expect(result.filled).toBe(6);
  });

  it('fails on RP_CANVAS_GATE3 (missing competitiveLandscape) — Robo-Picker regression guard', () => {
    const project = makeProject({ gate: 3, canvasCompleteness: 'rp' });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.complete).toBe(false);
    expect(result.missing).toHaveLength(1);
    expect(result.missing[0]).toEqual({ source: 'canvas', key: 'competitiveLandscape' });
  });
});

describe('getCanvasCompletionStatus — Gate 4 + 5 (all 7 fields)', () => {
  it('passes when COMPLETE_CANVAS plus name + description', () => {
    const project = makeProject({ gate: 4, canvasCompleteness: 'complete' });
    const result = getCanvasCompletionStatus(project, 4);
    expect(result.complete).toBe(true);
    expect(result.filled).toBe(7);
    expect(result.total).toBe(7);
  });

  it('Gate 5 requires the same 7 fields as Gate 4', () => {
    const project = makeProject({ gate: 5, canvasCompleteness: 'complete' });
    expect(getCanvasCompletionStatus(project, 5).complete).toBe(true);
  });
});

describe('getCanvasCompletionStatus — whitespace handling', () => {
  it('treats whitespace-only canvas fields as not filled', () => {
    const project = makeProject({ gate: 4, canvasCompleteness: 'whitespace' });
    const result = getCanvasCompletionStatus(project, 4);
    // name + description from BASE are filled; all 5 canvas fields are whitespace
    expect(result.filled).toBe(2);
    expect(result.missing).toHaveLength(5);
  });
});

describe('getCanvasCompletionStatus — gate-downgrade case', () => {
  it('uses currentGate parameter, not max-gate-reached — downgrade re-evaluates against lower bar', () => {
    // Project has Gate 4 fields filled, but red-flag downgraded it to Gate 2
    const project = makeProject({ gate: 4, canvasCompleteness: 'complete' });
    const downgradedResult = getCanvasCompletionStatus(project, 2);
    // Gate 2 only needs 4 fields → a complete Gate-4 canvas trivially passes Gate 2
    expect(downgradedResult.complete).toBe(true);
    expect(downgradedResult.total).toBe(4);
  });

  it('partial Gate-2 canvas downgraded from Gate 3 still fails Gate 3', () => {
    const project = makeProject({ gate: 2, canvasCompleteness: 'partial' });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.complete).toBe(false);
    expect(result.missing.map((f) => f.key)).toEqual(
      expect.arrayContaining(['technicalApproach', 'competitiveLandscape']),
    );
  });
});

describe('getCanvasCompletionStatus — referential stability', () => {
  it('returns the same object reference for repeated unsupported calls (memoization-friendly short-circuit)', () => {
    // Both projects use invalid (track, variant) combos: commercial+td and TD+lite are unsupported
    const projectA = makeProject({ trackType: 'commercial', processVariant: 'td' });
    const projectB = makeProject({ trackType: 'technology-development', processVariant: 'lite' });
    const a = getCanvasCompletionStatus(projectA, 3);
    const b = getCanvasCompletionStatus(projectB, 5);
    expect(a).toBe(b);
  });

  it('returns the same object reference for repeated undefined-canvas calls', () => {
    const projectA = makeProject({ canvasCompleteness: 'undefined' });
    const projectB = makeProject({ canvasCompleteness: 'undefined' });
    expect(getCanvasCompletionStatus(projectA, 1)).toBe(getCanvasCompletionStatus(projectB, 4));
  });
});

describe('fixtures sanity', () => {
  it('EMPTY_CANVAS contains all five fields as empty strings', () => {
    expect(Object.values(EMPTY_CANVAS).every((v) => v === '')).toBe(true);
  });

  it('COMPLETE_CANVAS contains all five fields filled', () => {
    expect(Object.values(COMPLETE_CANVAS).every((v) => v.trim().length > 0)).toBe(true);
  });

  it('PARTIAL_CANVAS_GATE2 covers Gate 2 canvas fields but not Gate 3', () => {
    expect(PARTIAL_CANVAS_GATE2.targetMarket).not.toBe('');
    expect(PARTIAL_CANVAS_GATE2.valueProposition).not.toBe('');
    expect(PARTIAL_CANVAS_GATE2.technicalApproach).toBe('');
  });

  it('WHITESPACE_ONLY_CANVAS has whitespace-only or empty fields', () => {
    expect(Object.values(WHITESPACE_ONLY_CANVAS).every((v) => v.trim() === '')).toBe(true);
  });
});
