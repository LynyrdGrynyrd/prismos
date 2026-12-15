import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeProject } from '@/composition/testing/fixtures/canvas-fixtures';

const store = vi.hoisted(() => ({ recordPrismPrompt: vi.fn((_projectId: string, _evaluationId: string, _text: string) => true) }));
const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));
vi.mock('@/composition/store', () => ({
  useStore: (selector: (state: typeof store) => unknown) => selector(store),
}));

import { PromptGeneratorModal } from '../PromptGeneratorModal';

describe('PromptGeneratorModal (P-05)', () => {
  beforeEach(() => {
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } });
  });
  afterEach(() => store.recordPrismPrompt.mockClear());

  it('shows the prompt version in the header and in the prompt', () => {
    render(<PromptGeneratorModal open onOpenChange={() => {}} project={makeProject()} evaluationId="e1" />);
    expect(screen.getAllByText(/prism-score\/6/).length).toBeGreaterThanOrEqual(2);
  });

  it('keeps the copied prompt on the evaluation', async () => {
    const project = makeProject();
    render(<PromptGeneratorModal open onOpenChange={() => {}} project={project} evaluationId="e1" />);
    fireEvent.click(screen.getByRole('button', { name: /Copy to Clipboard/ }));
    await waitFor(() => expect(store.recordPrismPrompt).toHaveBeenCalledTimes(1));
    const [projectId, evaluationId, text] = store.recordPrismPrompt.mock.calls[0]!;
    expect([projectId, evaluationId]).toEqual([project.id, 'e1']);
    expect(text).toMatch(/^Prompt version: prism-score\/6\n/);
  });

  it('says so when a prompt is too long to keep, though it was copied', async () => {
    store.recordPrismPrompt.mockReturnValueOnce(false);
    render(<PromptGeneratorModal open onOpenChange={() => {}} project={makeProject()} evaluationId="e1" />);
    fireEvent.click(screen.getByRole('button', { name: /Copy to Clipboard/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Copied, but too long to keep with the AI runs (over 60,000 characters).'));
  });

  it('copies without keeping anything when the project has no evaluation yet', async () => {
    render(<PromptGeneratorModal open onOpenChange={() => {}} project={makeProject()} evaluationId={null} />);
    fireEvent.click(screen.getByRole('button', { name: /Copy to Clipboard/ }));
    await waitFor(() => expect(navigator.clipboard.writeText).toHaveBeenCalled());
    expect(store.recordPrismPrompt).not.toHaveBeenCalled();
  });

  it('puts the prompt in a focusable region, so the keyboard can scroll it (B-11)', () => {
    render(<PromptGeneratorModal open onOpenChange={() => {}} project={makeProject()} evaluationId="e1" />);
    const region = screen.getByRole('region', { name: 'Prompt text' });
    expect(region).toHaveAttribute('tabindex', '0');
    expect(region).toHaveTextContent(/^Prompt version: prism-score\/6/);
  });
});
