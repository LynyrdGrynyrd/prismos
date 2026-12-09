import { describe, it, expect } from 'vitest';
import { detectGridlock } from '../gridlock';
import { PHASE2_FIXTURE_PROJECTS, COMPLETED_HIT_PROJECT } from '@/composition/testing/fixtures/phase2-projects';
import type { PrismProject } from '@/modules/projects/model';

function makeActive(id: string): PrismProject {
  return { ...COMPLETED_HIT_PROJECT, id, status: 'active' };
}

describe('detectGridlock', () => {
  it('empty portfolio → severity=ok, activeCount=0', () => {
    const result = detectGridlock([], 10);
    expect(result.severity).toBe('ok');
    expect(result.activeCount).toBe(0);
    expect(result.isGridlocked).toBe(false);
  });

  it('8 of 10 threshold → severity=ok', () => {
    const projects = Array.from({ length: 8 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.severity).toBe('ok');
    expect(result.activeCount).toBe(8);
    expect(result.isGridlocked).toBe(false);
    expect(result.threshold).toBe(10);
  });

  it('11 of 10 threshold → severity=warning (within 1.25x band)', () => {
    const projects = Array.from({ length: 11 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.severity).toBe('warning');
    expect(result.isGridlocked).toBe(true);
  });

  it('14 of 10 threshold → severity=critical (>1.25x band)', () => {
    const projects = Array.from({ length: 14 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.severity).toBe('critical');
    expect(result.isGridlocked).toBe(true);
  });

  it('threshold=0 → floors to 1, does not divide by zero', () => {
    const result = detectGridlock([], 0);
    expect(result.threshold).toBe(1);
    expect(result.severity).toBe('ok');
  });

  it('threshold=-5 → floors to 1', () => {
    const result = detectGridlock([], -5);
    expect(result.threshold).toBe(1);
  });

  it('counts on-hold and red-flag as active', () => {
    const projects: PrismProject[] = [
      { ...COMPLETED_HIT_PROJECT, id: 'oh', status: 'on-hold' },
      { ...COMPLETED_HIT_PROJECT, id: 'rf', status: 'red-flag' },
    ];
    const result = detectGridlock(projects, 10);
    expect(result.activeCount).toBe(2);
  });

  it('does not count killed or completed as active', () => {
    const projects: PrismProject[] = [
      { ...COMPLETED_HIT_PROJECT, id: 'k', status: 'killed' },
      { ...COMPLETED_HIT_PROJECT, id: 'c', status: 'completed' },
    ];
    const result = detectGridlock(projects, 10);
    expect(result.activeCount).toBe(0);
  });

  it('fixture portfolio runs without throwing', () => {
    expect(() => detectGridlock(PHASE2_FIXTURE_PROJECTS, 6)).not.toThrow();
  });

  it('message contains activeCount and threshold', () => {
    const projects = Array.from({ length: 5 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.message).toContain('5');
    expect(result.message).toContain('10');
  });

  it('exactly at threshold boundary → ok', () => {
    const projects = Array.from({ length: 10 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.severity).toBe('ok');
  });

  it('exactly at warning boundary (13 of 10, floor(10*1.25)=12) → critical', () => {
    // 10 * 1.25 = 12.5, so 13 > 12.5 → critical
    const projects = Array.from({ length: 13 }, (_, i) => makeActive(`a${i}`));
    const result = detectGridlock(projects, 10);
    expect(result.severity).toBe('critical');
  });
});
