import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL, resetStorageFailuresForTests } from '@/composition/data/dal-client';
import { useStore } from '@/composition/store';
import { resetDALForTests, setDAL } from '@/composition/store/dal-provider';
import { StoredIdeasPageContent } from '../StoredIdeasPageContent';

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

/** Unreadable saved ideas are not shown as no ideas, and the page takes no new one it cannot save (C-34). */
describe('StoredIdeasPageContent', () => {
  beforeEach(() => {
    resetStorageFailuresForTests();
    window.localStorage.clear();
    resetDALForTests();
    setDAL(localStorageDAL);
    useStore.setState({ prismIdeas: [] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    resetStorageFailuresForTests();
    resetDALForTests();
    vi.restoreAllMocks();
  });

  it('offers Submit Idea and the empty state while the ideas read', () => {
    render(<StoredIdeasPageContent />);
    expect(screen.getByText('No ideas yet. Submit the first one!')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Idea' })).toBeEnabled();
  });

  it('says the saved ideas could not be read, and blocks Submit Idea', async () => {
    window.localStorage.setItem('prismos-prism-ideas', '[{"id":"half an ide');
    render(<StoredIdeasPageContent />);

    await act(() => localStorageDAL.ideas.list());

    expect(screen.getByText('Saved ideas could not be read.')).toBeInTheDocument();
    expect(screen.queryByText('No ideas yet. Submit the first one!')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Submit Idea' })).toBeDisabled();
  });
});
