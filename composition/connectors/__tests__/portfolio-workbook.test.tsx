import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { strFromU8, unzipSync } from 'fflate';
import { afterEach, expect, it, vi } from 'vitest';
import { DEMO_SETS } from '@/composition/demo/demo-sets';
import { useStore } from '@/composition/store';
import { downloadFile } from '@/shared/lib/download-file';
import { PortfolioWorkbook } from '../DownloadWorkbook';

vi.mock('@/shared/lib/download-file', () => ({ downloadFile: vi.fn() }));

afterEach(() => {
  cleanup();
  useStore.setState(useStore.getInitialState());
  vi.clearAllMocks();
});

it('exports only this portfolio with recomputed figures and no trademark columns or question answers', async () => {
  const original = DEMO_SETS.flatMap(set => set.projects).find(p => p.id === 'proj-robo-picker')!;
  const launchReference = { answers: { productType: 'private-answer' }, launch: 0, survival: 0.532, version: '1', at: '2026-12-30T12:00:00.000Z' };
  const project = { ...original, name: '=Example & Co', financials: { ...original.financials, ecv: 7, launchReference } };
  useStore.setState({ isHydrated: true, prismProjects: [project] });
  render(<PortfolioWorkbook />);
  fireEvent.click(screen.getByRole('button', { name: 'Download portfolio workbook' }));
  await waitFor(() => expect(downloadFile).toHaveBeenCalledWith('pippin-portfolio.xlsx', expect.any(Blob)));
  const blob = vi.mocked(downloadFile).mock.calls[0]![1];
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const xml = strFromU8(unzipSync(bytes)['xl/worksheets/sheet1.xml']!);
  for (const text of ['=Example &amp; Co', '<v>1112500</v>']) expect(xml).toContain(text);
  for (const removed of [
    'US trademark names reaching market',
    'Of those, still registered at 7.5 years',
    'Launch reference saved',
    launchReference.at,
  ]) {
    expect(xml).not.toContain(removed);
  }
  expect(xml).not.toMatch(/private-answer|proj-hffr-pa6|<f>/);
  act(() => useStore.setState({ loadFailures: ['projects'] }));
  expect(screen.queryByRole('button', { name: 'Download portfolio workbook' })).toBeNull();
});

it('requires an explicit choice to include import locations, selected values and conflicting excerpts', async () => {
  const original = DEMO_SETS[0]!.projects[0]!;
  const source = { field: 'developmentCost', label: 'Development cost', file: 'Gate.xlsx', location: 'Plan!D3', raw: '$120', value: '120', selected: true };
  const other = { ...source, file: 'Minutes.docx', location: 'Table 1!C3', raw: '=150', value: '150', selected: false };
  const financials = { ...original.financials, importEvidence: [source, other] };
  useStore.setState({ isHydrated: true, prismProjects: [{ ...original, financials }] });
  render(<PortfolioWorkbook />);
  async function exportSheets() {
    vi.mocked(downloadFile).mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Download portfolio workbook' }));
    await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(1));
    return unzipSync(new Uint8Array(await vi.mocked(downloadFile).mock.calls[0]![1].arrayBuffer()));
  }
  const without = await exportSheets();
  expect(without['xl/worksheets/sheet2.xml']).toBeUndefined();
  expect(strFromU8(without['xl/worksheets/sheet1.xml']!)).not.toContain(source.file);
  fireEvent.click(screen.getByRole('checkbox', { name: /Include imported sources/ }));
  const withSources = await exportSheets();
  expect(strFromU8(withSources['xl/workbook.xml']!)).toContain('Imported sources');
  const sheet = strFromU8(withSources['xl/worksheets/sheet2.xml']!);
  for (const text of [original.id, source.file, source.location, source.raw, 'Selected', 'Alternative', other.raw, other.file, other.location]) expect(sheet).toContain(text);
  expect(sheet).not.toContain('<f>');
});

it('starts one export per double click and accepts a later keyboard activation', async () => {
  useStore.setState({ isHydrated: true, prismProjects: [DEMO_SETS[0]!.projects[0]!] });
  render(<PortfolioWorkbook />);
  const button = screen.getByRole('button', { name: 'Download portfolio workbook' });
  // A burst can arrive before React paints the busy state. A cached workbook can
  // also finish before the second click of a physical double click arrives.
  await act(async () => {
    button.click();
    button.click();
  });
  await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'false'));
  expect(downloadFile).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.click(button, { detail: 2 }); });
  await waitFor(() => expect(button).toHaveAttribute('aria-busy', 'false'));
  expect(downloadFile).toHaveBeenCalledTimes(1);
  fireEvent.click(button, { detail: 0 });
  await waitFor(() => expect(downloadFile).toHaveBeenCalledTimes(2));
});
