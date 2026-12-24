import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localStorageDAL } from '@/composition/data/dal-client';
import { DalHttpError } from '@/composition/data/dal-http-error';
import { useStore } from '@/composition/store';
import { setDAL } from '@/composition/store/dal-provider';
import { makeProject } from '@/composition/testing/fixtures/minimal-project';
import { seedStore } from '@/composition/testing/seed-store';
import type { IdeaModel } from '@/modules/ideas/model';

const IDEA: IdeaModel = {
  id: 'idea-1',
  title: 'Bio-degradable packaging',
  description: 'A new eco-friendly packaging material',
  submittedBy: 'Dana',
  submittedAt: '2026-01-01T00:00:00.000Z',
  status: 'submitted',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const store = () => useStore.getState();

describe('idea-slice', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    setDAL(localStorageDAL);
    seedStore({ prismIdeas: [IDEA] });
    await store().loadIdeas();
  });

  it('adds, changes and deletes an idea, on screen and in storage', async () => {
    const second = { ...IDEA, id: 'idea-2', title: 'Refillable drum' };
    expect(await store().addPrismIdea(second)).toBe(true);
    expect(await store().updatePrismIdea('idea-1', { status: 'declined', declineReason: 'Out of scope' })).toBe(true);
    expect(store().prismIdeas).toEqual([{ ...IDEA, status: 'declined', declineReason: 'Out of scope', updatedAt: expect.any(String) }, second]);
    expect(store().prismIdeas[0]!.updatedAt).not.toBe(IDEA.updatedAt);
    expect(await localStorageDAL.ideas.list()).toEqual(store().prismIdeas);

    expect(await store().deletePrismIdea('idea-1')).toBe(true);
    expect(store().prismIdeas).toEqual([second]);
    expect(await localStorageDAL.ideas.list()).toEqual([second]);
  });

  it('changes nothing for an idea that is not there', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(await store().updatePrismIdea('gone', { title: 'X' })).toBe(false);
    expect(await store().deletePrismIdea('gone')).toBe(false);
    expect(store().prismIdeas).toEqual([IDEA]);
    vi.restoreAllMocks();
  });

  it('shows the project of an idea someone else has just promoted, when its own save is refused', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const promoted: IdeaModel = { ...IDEA, status: 'promoted', promotedToProjectId: 'p1' };
    setDAL({
      ...localStorageDAL,
      ideas: { ...localStorageDAL.ideas, list: async () => [promoted], update: vi.fn().mockRejectedValue(new DalHttpError('changed', 409)) },
      projects: { ...localStorageDAL.projects, list: async () => [makeProject({ id: 'p1' })] },
    });
    expect(await store().updatePrismIdea('idea-1', { status: 'promoted', promotedToProjectId: 'p2' })).toBe(false);
    expect(store().prismIdeas).toEqual([promoted]);
    expect(store().prismProjects.map(({ id }) => id)).toEqual(['p1']);
    vi.restoreAllMocks();
  });
});
