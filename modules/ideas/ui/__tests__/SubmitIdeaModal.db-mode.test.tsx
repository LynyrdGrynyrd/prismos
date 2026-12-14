import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { SubmitIdeaModal } from '../SubmitIdeaModal';

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { useSession: () => ({ data: { user: { name: 'Eve Evaluator', email: 'eve@example.test' } } }) },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

/** In DB mode the signed-in member submits under their own name (D-27). */
describe('SubmitIdeaModal in DB mode', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismIdeas: [] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetDALForTests();
  });

  it('fills Submitted By with the signed-in name, read-only, and submits under it', async () => {
    const user = userEvent.setup();
    render(<SubmitIdeaModal open onOpenChange={vi.fn()} />);
    const submittedBy = screen.getByRole('textbox', { name: /^Submitted By/ });
    expect(submittedBy).toHaveValue('Eve Evaluator');
    expect(submittedBy).toHaveAttribute('readonly');

    await user.type(screen.getByRole('textbox', { name: /^Title/ }), 'Recycled filler');
    await user.type(screen.getByRole('textbox', { name: /^Description/ }), 'Use post-industrial scrap.');
    await user.click(screen.getByRole('button', { name: 'Submit Idea' }));

    expect(useStore.getState().prismIdeas.map((idea) => idea.submittedBy)).toEqual(['Eve Evaluator']);
  });
});
