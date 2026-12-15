import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CITATIONS, CitationLink } from '../CitationLink';

describe('CitationLink', () => {
  it('renders nothing when citations array is empty', () => {
    const { container } = render(<CitationLink citations={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('exposes a screen-reader label with the citation count', () => {
    render(
      <CitationLink
        citations={[
          { source: 'A' },
          { source: 'B' },
        ]}
      />,
    );
    expect(screen.getByLabelText(/Show 2 sources/i)).toBeInTheDocument();
  });

  it('uses singular form ("1 source") for a single citation', () => {
    render(<CitationLink citations={[{ source: 'Only one' }]} />);
    expect(screen.getByLabelText(/Show 1 source/i)).toBeInTheDocument();
  });

  it('renders source text in the tooltip on hover', () => {
    render(
      <CitationLink
        citations={[{ source: 'Cooper (2025) RTM 68(4) Fig. 2' }]}
      />,
    );
    fireEvent.focus(screen.getByRole('button'));
    // Radix renders tooltip into a portal — exists in document, not necessarily visible synchronously.
    // We assert the source string is present somewhere in the DOM after trigger interaction.
    expect(document.body.textContent).toMatch(/Cooper \(2025\)/);
  });

  // UX review 2026-12-15: a KPI's 📖 says what the number is before listing its sources.
  it('puts a definition above the sources when one is given', () => {
    render(<CitationLink citations={[{ source: 'Cooper (2025) RTM 68(4) Fig. 2' }]} definition="What this number measures." />);
    fireEvent.focus(screen.getByRole('button'));
    const tooltip = screen.getByRole('tooltip');
    expect(tooltip.textContent!.indexOf('What this number measures.')).toBeLessThan(tooltip.textContent!.indexOf('Cooper (2025)'));
    expect(tooltip.textContent!.indexOf('What this number measures.')).toBeGreaterThanOrEqual(0);
  });

  it('applies external link target when url is provided', async () => {
    render(
      <CitationLink
        citations={[
          { source: 'Cooper (2023) PDMA', url: 'https://example.com/pdma-2023' },
        ]}
      />,
    );
    fireEvent.focus(screen.getByRole('button'));
    // Radix Tooltip mounts content into a portal AND a hidden a11y mirror;
    // we expect ≥1 link with the right attrs.
    const links = await screen.findAllByRole('link', { name: /Cooper \(2023\) PDMA/i });
    expect(links.length).toBeGreaterThan(0);
    expect(links[0]!).toHaveAttribute('href', 'https://example.com/pdma-2023');
    expect(links[0]!).toHaveAttribute('target', '_blank');
    expect(links[0]!).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('renders italicized note text alongside the source when provided', async () => {
    render(
      <CitationLink
        citations={[
          { source: 'Roberts & Berry (1985)', note: 'Sloan Management Review' },
        ]}
      />,
    );
    fireEvent.focus(screen.getByRole('button'));
    const notes = await screen.findAllByText(/Sloan Management Review/);
    expect(notes.length).toBeGreaterThan(0);
  });
});

describe('CITATIONS library', () => {
  it('contains the canonical 13 metric keys', () => {
    const expectedKeys = [
      'ps',
      'ecv',
      'pi',
      'npvi',
      'strategicBuckets',
      'prism',
      'killRate',
      'hitRate',
      'onTimeGateRate',
      'pipelineHealth',
      'ttm',
      'newnessMatrix',
      'budgetVariance',
    ];
    for (const key of expectedKeys) {
      expect(CITATIONS).toHaveProperty(key);
      expect((CITATIONS as Record<string, unknown>)[key]).toBeTruthy();
    }
  });

  it('every entry has at least one citation with non-empty source', () => {
    for (const [key, citations] of Object.entries(CITATIONS)) {
      expect(citations.length, `${key} must have at least one citation`).toBeGreaterThan(0);
      for (const c of citations) {
        expect(c.source.length).toBeGreaterThan(0);
      }
    }
  });

  it('NPVI cites the IRI 2020 benchmark source (post-citation-rigor pass)', () => {
    const sources = CITATIONS.npvi.map((c) => c.source);
    expect(sources.some((s) => s.includes('IRI'))).toBe(true);
  });

  it('kill rate cites the PDI/APQC benchmark and marks its 10% line as a PrismOS reading', () => {
    expect(CITATIONS.killRate[0]!.note).toMatch(/20\.3%.*5\.0%/);
    expect(CITATIONS.killRate.some((c) => c.note?.includes('PrismOS reading'))).toBe(true);
  });

  // The Cooper equation registry places the gate formulas in the 2023 ECV paper's Appendix B and
  // PI = ECV / investment yet to be made in the 2019 ECV article, not in "Maximizing Productivity".
  it('ECV and PI cite the papers that print their formulas', () => {
    expect(CITATIONS.ecv[0]!.source).toMatch(/Expected Commercial Value for New-Product Project Valuation.*Appendix B/);
    expect(CITATIONS.pi[0]!.source).toMatch(/Cooper \(2019\) "Expected Commercial Value"/);
    for (const c of [...CITATIONS.ecv, ...CITATIONS.pi]) expect(c.source).not.toMatch(/Maximizing Productivity/);
  });

  it('hit rate and on-time rate cite the benchmarks their marks sit against', () => {
    expect(JSON.stringify(CITATIONS.hitRate)).toMatch(/61%.*53\.2%/);
    expect(JSON.stringify(CITATIONS.onTimeGateRate)).toMatch(/44\.4%/);
  });

  it('strategicBuckets cites Cooper/Edgett/Kleinschmidt 2001 (corrected from earlier 2024 misattribution)', () => {
    expect(CITATIONS.strategicBuckets[0]!.source).toMatch(/Cooper.*Edgett.*Kleinschmidt.*2001/);
  });
});
