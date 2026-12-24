import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { seedStore } from '@/composition/testing/seed-store';
import type { IdeaModel } from '@/modules/ideas/model';
import { REVIEWER_NAME_KEY } from '@/platform/storage/client-storage';
import { IdeaReviewDialog } from '../IdeaReviewDialog';

vi.mock('@/platform/auth/auth-client', () => ({
  authClient: { useSession: () => ({ data: { user: { name: 'Dana Director', email: 'dana@example.test' } } }) },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const STAMP = '2026-12-01T00:00:00.000Z';
const IDEA: IdeaModel = {
  id: 'idea-1',
  title: 'Bio-based plasticizer',
  description: 'Replace phthalates in flexible PVC.',
  submittedBy: 'Alice',
  submittedAt: STAMP,
  status: 'under-review',
  createdAt: STAMP,
  updatedAt: STAMP,
};

/** In DB mode the signed-in member reviews under their own name, as they submit under it. */
describe('IdeaReviewDialog in DB mode', () => {
  beforeEach(() => {
    vi.stubEnv('NEXT_PUBLIC_AUTH_ENABLED', 'true');
    window.localStorage.clear();
    window.localStorage.setItem(REVIEWER_NAME_KEY, 'Someone Else');
    resetDALForTests();
    setDAL(localStorageDAL);
    seedStore({ prismProjects: [], prismIdeas: [IDEA] });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    resetDALForTests();
  });

  it('records the signed-in name and asks for none', async () => {
    const user = userEvent.setup();
    render(<IdeaReviewDialog idea={IDEA} open onOpenChange={() => {}} onCloseAutoFocus={() => {}} />);
    expect(screen.queryByLabelText('Reviewer Name')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Promote to Project' }));
    expect(useStore.getState().prismIdeas[0]).toMatchObject({ status: 'promoted', reviewedBy: 'Dana Director' });
  });
});
