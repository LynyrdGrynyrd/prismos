import { act, fireEvent, render, screen } from '@testing-library/react';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HALF_DONE } from '../watch-team';
import { useStore } from '@/composition/store';
import { resetDALForTests } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { DEFAULT_PORTFOLIO_SETTINGS } from '@/modules/portfolio/model';
import { BucketTargetsCard } from '@/modules/strategy/ui/BucketTargetsCard';
import { RaterNameForm } from '@/modules/prism/ui/RaterNameForm';
import { AmountField, PercentField } from '@/modules/financials/ui/saved-field';
import { GateCriteriaSettings } from '@/modules/gates/ui/GateCriteriaSettings';
import { PortfolioSettingsTab } from '@/modules/portfolio/ui/PortfolioSettingsTab';
import { RiskForm } from '@/modules/projects/ui/risks/RiskForm';
import { AddCustomerForm, TrialForm } from '@/modules/qualification/ui/qualification-forms';
import { AlertDialog, AlertDialogContent, AlertDialogTitle } from '@/shared/ui/alert-dialog';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { usePrismScoringSession } from '@/modules/prism/ui/use-prism-scoring-session';

const half = () => document.querySelector(HALF_DONE) !== null;
const buckets = DEFAULT_PORTFOLIO_SETTINGS.strategicBuckets;
const setBuckets = (targets: number[]) => useStore.setState((s) => ({ portfolioSettings: { ...s.portfolioSettings, strategicBuckets: buckets.map((b, i) => ({ ...b, targetAllocationPercent: targets[i] ?? 0 })) } }));

describe('the page holds still while', () => {
  beforeEach(() => { resetDALForTests(); useStore.setState({ viewerRole: null, viewer: null, portfolioSettings: DEFAULT_PORTFOLIO_SETTINGS }); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('bucket targets follow the store until typed in', async () => {
    render(<BucketTargetsCard />);
    const n = buckets.length; const next = Array.from({ length: n }, (_, i) => (i === 0 ? 100 : 0));
    act(() => setBuckets(next));
    const fields = screen.getAllByRole('spinbutton') as HTMLInputElement[];
    expect(fields.map((f) => f.value)).toEqual(next.map(String));
    const write = vi.spyOn(useStore.getState(), 'updateBucketTargets');
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(write).not.toHaveBeenCalled();
    expect(half()).toBe(false);
    fireEvent.change(fields[0]!, { target: { value: '90' } }); fireEvent.change(fields[1]!, { target: { value: '10' } });
    expect(half()).toBe(true);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Save' })); });
    expect(half()).toBe(false);
  });

  it('renaming holds from the start, "whose card" only once typed in', () => {
    const { unmount } = render(<RaterNameForm label="Name" submitLabel="Save" initialName="Ann" onSubmit={() => null} />);
    expect(half()).toBe(true); unmount();
    render(<RaterNameForm label="Whose" submitLabel="Save" onSubmit={() => null} />);
    expect(half()).toBe(false);
    fireEvent.change(screen.getByLabelText('Whose'), { target: { value: 'A' } });
    expect(half()).toBe(true);
  });

  it('an amount holds from the first key until it is left', () => {
    render(<AmountField aria-label="Cost" value={5} onSave={() => {}} />);
    expect(half()).toBe(false);
    fireEvent.change(screen.getByLabelText('Cost'), { target: { value: '30' } });
    expect(half()).toBe(true);
    fireEvent.blur(screen.getByLabelText('Cost'));
    expect(half()).toBe(false);
  });

  it.each([
    ['a percent', () => <PercentField aria-label="Field" value={0.5} onSave={() => {}} />],
    ['portfolio settings', () => <PortfolioSettingsTab />],
    ['gate criteria', () => <GateCriteriaSettings />],
  ])('%s holds from the first key, not before', (_name, form) => {
    const { container } = render(form());
    expect(half()).toBe(false);
    fireEvent.change(container.querySelector('input, textarea')!, { target: { value: '7' } });
    expect(half()).toBe(true);
  });

  it.each([
    ['a risk', () => <RiskForm onSave={async () => {}} onCancel={() => {}} />],
    ['a new customer', () => <AddCustomerForm onAdd={() => {}} onCancel={() => {}} />],
    ['a trial', () => <TrialForm customer="Acme" onLog={() => {}} onCancel={() => {}} />],
    ['a question', () => <AlertDialog open><AlertDialogContent aria-describedby={undefined}><AlertDialogTitle>Sure?</AlertDialogTitle></AlertDialogContent></AlertDialog>],
    ['a dialog', () => <Dialog open><DialogContent aria-describedby={undefined}><DialogTitle>Edit</DialogTitle></DialogContent></Dialog>],
  ])('%s holds for as long as it is open', (_name, form) => {
    const { unmount } = render(form());
    expect(half()).toBe(true);
    unmount();
    expect(half()).toBe(false);
  });

  it('Undo last score leaves a score someone else gave since', () => {
    useStore.setState({ prismProjects: [makeProject({ id: 'p1' })] });
    const { result } = renderHook(() => usePrismScoringSession('p1'));
    act(() => result.current.handleScoreChange('unique-superior', 'us1', 7));
    const evalId = result.current.activeEvalId!; const scores = result.current.scores; const id = Object.keys(scores)[0];
    expect([id, result.current.canUndo]).toEqual(['us1', true]);
    act(() => useStore.getState().updatePrismRaterScoresBatch('p1', evalId, result.current.openCard.rater.id, [{ criterionId: 'unique-superior', subFactorId: 'us1', score: 3 }]));
    expect(result.current.canUndo).toBe(false);
  });
});
