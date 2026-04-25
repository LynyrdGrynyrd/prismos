import { describe, expect, it } from 'vitest';
import {
  CANVAS_GATE_REQUIREMENTS,
  getCanvasCompletionStatus,
  getRequiredCanvasFields,
} from '../canvas-validation';
import type { ProcessVariant, TrackType } from '@/types/prism-project';
import {
  COMPLETE_CANVAS,
  EMPTY_CANVAS,
  PARTIAL_CANVAS_GATE2,
  RP_CANVAS_GATE3,
  WHITESPACE_ONLY_CANVAS,
  makeProject,
} from './fixtures/canvas-fixtures';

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

describe('getRequiredCanvasFields', () => {
  it('returns Gate 1 requirements for gate=1', () => {
    expect(getRequiredCanvasFields(1)).toBe(CANVAS_GATE_REQUIREMENTS[1]);
  });

  it('clamps gate < 1 to 1', () => {
    expect(getRequiredCanvasFields(0)).toBe(CANVAS_GATE_REQUIREMENTS[1]);
    expect(getRequiredCanvasFields(-5)).toBe(CANVAS_GATE_REQUIREMENTS[1]);
  });

  it('clamps gate > 5 to 5', () => {
    expect(getRequiredCanvasFields(6)).toBe(CANVAS_GATE_REQUIREMENTS[5]);
    expect(getRequiredCanvasFields(99)).toBe(CANVAS_GATE_REQUIREMENTS[5]);
  });

  it('rounds non-integer gates', () => {
    expect(getRequiredCanvasFields(2.4)).toBe(CANVAS_GATE_REQUIREMENTS[2]);
    expect(getRequiredCanvasFields(2.6)).toBe(CANVAS_GATE_REQUIREMENTS[3]);
  });
});

describe('getCanvasCompletionStatus — variant/track scope', () => {
  it.each<[TrackType, ProcessVariant]>([
    ['technology-development', 'full'],
    ['commercial', 'lite'],
    ['commercial', 'xpress'],
    ['commercial', 'td'],
  ])('returns scope=unsupported for trackType=%s + variant=%s', (trackType, processVariant) => {
    const project = makeProject({ trackType, processVariant });
    const result = getCanvasCompletionStatus(project, 3);
    expect(result.scope).toBe('unsupported');
    expect(result.missing).toEqual([]);
    expect(result.complete).toBe(true);
  });

  it('returns scope=commercial-full for commercial + full', () => {
    const project = makeProject({ trackType: 'commercial', processVariant: 'full' });
    expect(getCanvasCompletionStatus(project, 3).scope).toBe('commercial-full');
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
    const projectA = makeProject({ trackType: 'technology-development' });
    const projectB = makeProject({ processVariant: 'lite' });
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
