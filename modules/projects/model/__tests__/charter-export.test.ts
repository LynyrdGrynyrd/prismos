import { describe, expect, it } from 'vitest';
import { formatCharterHtml } from '../charter-export';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';
import type { PrismProject } from '../prism-project';
import { applyPatch } from '@/shared/lib/patch';

function withCharter(charter: PrismProject['charter']): PrismProject {
  return applyPatch({ ...makeProject({ gate: 3 }), id: 'p1', name: 'Test Charter Project' }, { charter });
}

describe('formatCharterHtml', () => {
  it('produces a complete HTML document with project name in title and h1', () => {
    const html = formatCharterHtml(withCharter({}));
    expect(html).toMatch(/^<!doctype html>/);
    expect(html).toContain('<title>Test Charter Project — Project Charter</title>');
    expect(html).toContain('<h1>Test Charter Project</h1>');
  });

  it('renders all 7 PDMA Investment Case sections', () => {
    const html = formatCharterHtml(withCharter({}));
    expect(html).toContain('Market Problem');
    expect(html).toContain('Target Segment');
    expect(html).toContain('Proposed Solution');
    expect(html).toContain('Value Proposition');
    expect(html).toContain('Estimated Resources');
    expect(html).toContain('Path to Market');
    expect(html).toContain('Health, Safety &amp; Environmental Notes');
  });

  it('shows "Not yet documented" placeholder for empty/missing sections', () => {
    const html = formatCharterHtml(withCharter({ marketProblem: 'Filled in.' }));
    // Six sections empty → six placeholders
    const matches = html.match(/Not yet documented/g) ?? [];
    expect(matches).toHaveLength(6);
  });

  it('escapes HTML in user content (XSS protection)', () => {
    const html = formatCharterHtml(
      withCharter({ marketProblem: '<script>alert("xss")</script> & "danger"' }),
    );
    expect(html).not.toContain('<script>alert("xss")</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp;');
    expect(html).toContain('&quot;');
  });

  it('preserves paragraphs (double-newline split) and converts single newlines to <br/>', () => {
    const html = formatCharterHtml(
      withCharter({ marketProblem: 'First paragraph.\n\nSecond paragraph line 1.\nSecond paragraph line 2.' }),
    );
    expect(html).toContain('<p>First paragraph.</p>');
    expect(html).toMatch(/Second paragraph line 1\.<br\/>Second paragraph line 2\./);
  });

  it('renders header meta with gate number, lead, and sponsor', () => {
    const project = {
      ...withCharter({}),
      gateNumber: 4,
      lead: 'Alice Lead',
      sponsor: 'Bob Sponsor',
    };
    const html = formatCharterHtml(project);
    expect(html).toMatch(/Gate 4/);
    expect(html).toContain('Alice Lead');
    expect(html).toContain('Bob Sponsor');
  });

  it('escapes special chars in project name (used in title + h1 + filename)', () => {
    const project = { ...withCharter({}), name: 'Acme & "Co" <test>' };
    const html = formatCharterHtml(project);
    expect(html).not.toContain('"Co"');
    expect(html).toContain('Acme &amp;');
  });

  it('omits sections gracefully when project.charter is undefined', () => {
    const project = applyPatch({ ...makeProject({ gate: 3 }), id: 'p1', name: 'No Charter Yet' }, { charter: undefined });
    const html = formatCharterHtml(project);
    expect(html).toContain('No Charter Yet');
    const placeholders = html.match(/Not yet documented/g) ?? [];
    expect(placeholders).toHaveLength(7);
  });
});
