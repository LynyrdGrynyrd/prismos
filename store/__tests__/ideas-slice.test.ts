import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { Idea } from '@/types/idea';
import type { Project } from '@/types/project';

const BASE_IDEA: Idea = {
  id: 'idea-1',
  title: 'Graphene coating innovation',
  description: 'A new approach to graphene coatings',
  submittedBy: 'Jane Smith',
  source: 'internal',
  timestamp: '2024-01-01T00:00:00.000Z',
  status: 'submitted',
};

function makeRepo() {
  const ideaStore: Idea[] = [];
  const projectStore: Project[] = [];

  const ideas = {
    list: vi.fn(async () => [...ideaStore]),
    create: vi.fn(async (input: Omit<Idea, 'id' | 'timestamp'>) => {
      const idea: Idea = { ...input, id: `idea-${Date.now()}`, timestamp: new Date().toISOString() };
      ideaStore.push(idea);
      return idea;
    }),
    update: vi.fn(async (id: string, patch: Partial<Idea>) => {
      const index = ideaStore.findIndex((i) => i.id === id);
      if (index === -1) throw new Error(`Idea ${id} not found`);
      ideaStore[index] = { ...ideaStore[index], ...patch };
      return ideaStore[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = ideaStore.findIndex((i) => i.id === id);
      if (index !== -1) ideaStore.splice(index, 1);
    }),
  };

  const projects = {
    list: vi.fn(async () => [...projectStore]),
    get: vi.fn(async (id: string) => projectStore.find((p) => p.id === id) ?? null),
    create: vi.fn(async (input: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
      const project: Project = {
        ...input,
        id: `proj-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      projectStore.push(project);
      return project;
    }),
    update: vi.fn(async (id: string, patch: Partial<Project>) => {
      const index = projectStore.findIndex((p) => p.id === id);
      if (index === -1) throw new Error(`Project ${id} not found`);
      projectStore[index] = { ...projectStore[index], ...patch };
      return projectStore[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = projectStore.findIndex((p) => p.id === id);
      if (index !== -1) projectStore.splice(index, 1);
    }),
  };

  return makeStubRepo({ ideas, projects });
}

describe('ideas-slice', () => {
  beforeEach(() => {
    useStore.setState({ ideas: [], projects: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().ideas).toEqual([]);
  });

  it('loads ideas from repo', async () => {
    const repo = makeRepo();
    (repo.ideas.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_IDEA]);
    setRepo(repo);

    await useStore.getState().loadIdeas();

    expect(useStore.getState().ideas).toHaveLength(1);
    expect(useStore.getState().ideas[0].title).toBe('Graphene coating innovation');
  });

  it('submits an idea', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const ideas = useStore.getState().ideas;
    expect(ideas).toHaveLength(1);
    expect(ideas[0].title).toBe('Graphene coating innovation');
    expect(ideas[0].status).toBe('submitted');
    expect(ideas[0].id).toBeDefined();
  });

  it('updates idea fields', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().updateIdea(id, { title: 'Updated Title' });

    expect(useStore.getState().ideas[0].title).toBe('Updated Title');
  });

  it('deletes an idea', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().deleteIdea(id);

    expect(useStore.getState().ideas).toHaveLength(0);
  });

  it('transitions status from submitted to under-review', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().updateIdeaStatus(id, 'under-review');

    expect(useStore.getState().ideas[0].status).toBe('under-review');
  });

  it('transitions status to declined and sets declineReason', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().updateIdeaStatus(id, 'declined', 'Out of scope for current roadmap');

    const idea = useStore.getState().ideas[0];
    expect(idea.status).toBe('declined');
    expect(idea.declineReason).toBe('Out of scope for current roadmap');
  });

  it('clears declineReason when transitioning to non-declined status', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea({ ...input, status: 'declined', declineReason: 'old reason' });

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().updateIdeaStatus(id, 'under-review');

    const idea = useStore.getState().ideas[0];
    expect(idea.status).toBe('under-review');
    expect(idea.declineReason).toBeUndefined();
  });

  it('records a vote and computes averageRating', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().voteOnIdea(id, 8);
    await useStore.getState().voteOnIdea(id, 6);

    const idea = useStore.getState().ideas[0];
    expect(idea.ratings).toHaveLength(2);
    expect(idea.averageRating).toBe(7);
  });

  it('promotes idea to project', async () => {
    const { id: _id, timestamp: _ts, ...input } = BASE_IDEA;
    await useStore.getState().addIdea(input);

    const id = useStore.getState().ideas[0].id;
    await useStore.getState().promoteIdeaToProject(id);

    const idea = useStore.getState().ideas[0];
    expect(idea.status).toBe('promoted');

    const projects = useStore.getState().projects;
    expect(projects).toHaveLength(1);
    expect(projects[0].name).toBe('Graphene coating innovation');
    expect(projects[0].stageId).toBe('ideation');
    expect(projects[0].auditLog[0].change).toContain('Promoted from idea');
  });

  it('is a no-op when promoting non-existent idea', async () => {
    await useStore.getState().promoteIdeaToProject('nonexistent');
    expect(useStore.getState().projects).toHaveLength(0);
  });
});
