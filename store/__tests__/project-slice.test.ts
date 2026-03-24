import { describe, it, expect, beforeEach, vi } from 'vitest';
import { useStore } from '../index';
import { setRepo } from '../repo-ref';
import { makeStubRepo } from './test-helpers';
import type { Project } from '@/types/project';
import type { Repository } from '@/repo/types';

const BASE_PROJECT: Project = {
  id: 'proj-1',
  name: 'Test Project',
  description: 'A test project',
  stageTemplateId: 'pic-default',
  stageId: 'ideation',
  gateStatus: 'idle',
  projectType: 'light',
  priority: 'medium',
  status: 'active',
  sector: 'polymer',
  partnerName: 'ACME Corp',
  teamMembers: [],
  stakeholders: [],
  tasks: [],
  milestones: [],
  deliverables: [],
  risks: [],
  revenueProjections: [],
  evaluations: [],
  auditLog: [],
  comments: [],
  createdAt: '2024-01-01T00:00:00.000Z',
  updatedAt: '2024-01-01T00:00:00.000Z',
};

function makeRepo(overrides?: Partial<Repository>) {
  const store: Project[] = [];

  const projects = {
    list: vi.fn(async () => [...store]),
    get: vi.fn(async (id: string) => store.find((p) => p.id === id) ?? null),
    create: vi.fn(async (input: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => {
      const project: Project = {
        ...input,
        id: `proj-${Date.now()}`,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      store.push(project);
      return project;
    }),
    update: vi.fn(async (id: string, patch: Partial<Project>) => {
      const index = store.findIndex((p) => p.id === id);
      if (index === -1) throw new Error(`Project ${id} not found`);
      store[index] = { ...store[index], ...patch, updatedAt: new Date().toISOString() };
      return store[index];
    }),
    delete: vi.fn(async (id: string) => {
      const index = store.findIndex((p) => p.id === id);
      if (index !== -1) store.splice(index, 1);
    }),
  };

  return makeStubRepo({ projects, ...overrides });
}

describe('project-slice', () => {
  beforeEach(() => {
    useStore.setState({ projects: [] });
    setRepo(makeRepo());
  });

  it('initial state is empty array', () => {
    expect(useStore.getState().projects).toEqual([]);
  });

  it('loads projects from repo', async () => {
    const repo = makeRepo();
    (repo.projects.list as ReturnType<typeof vi.fn>).mockResolvedValue([BASE_PROJECT]);
    setRepo(repo);

    await useStore.getState().loadProjects();

    expect(useStore.getState().projects).toHaveLength(1);
    expect(useStore.getState().projects[0].name).toBe('Test Project');
  });

  it('adds a project', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    const projects = useStore.getState().projects;
    expect(projects).toHaveLength(1);
    expect(projects[0].name).toBe('Test Project');
    expect(projects[0].id).toBeDefined();
  });

  it('updates a project', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    const id = useStore.getState().projects[0].id;
    await useStore.getState().updateProject(id, { name: 'Updated Name' });

    expect(useStore.getState().projects[0].name).toBe('Updated Name');
  });

  it('deletes a project', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    const id = useStore.getState().projects[0].id;
    await useStore.getState().deleteProject(id);

    expect(useStore.getState().projects).toHaveLength(0);
  });

  it('advances stage and appends audit log entry', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    const id = useStore.getState().projects[0].id;
    await useStore.getState().advanceStage(id, 'development');

    const updated = useStore.getState().projects[0];
    expect(updated.stageId).toBe('development');
    expect(updated.gateStatus).toBe('idle');
    expect(updated.auditLog).toHaveLength(1);
    expect(updated.auditLog[0].change).toContain('development');
  });

  it('toggles gate status from idle to in-review', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    const id = useStore.getState().projects[0].id;
    await useStore.getState().toggleGateStatus(id);

    expect(useStore.getState().projects[0].gateStatus).toBe('in-review');
  });

  it('toggles gate status from in-review back to idle', async () => {
    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject({ ...input, gateStatus: 'in-review' });

    const id = useStore.getState().projects[0].id;
    await useStore.getState().toggleGateStatus(id);

    expect(useStore.getState().projects[0].gateStatus).toBe('idle');
  });

  it('does not add a second project when repo fails', async () => {
    const repo = makeRepo();
    (repo.projects.create as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('DB error'));
    setRepo(repo);

    const { id: _id, createdAt: _c, updatedAt: _u, ...input } = BASE_PROJECT;
    await useStore.getState().addProject(input);

    expect(useStore.getState().projects).toHaveLength(0);
  });

  it('advanceStage is a no-op when project not found', async () => {
    await useStore.getState().advanceStage('nonexistent', 'development');
    expect(useStore.getState().projects).toHaveLength(0);
  });
});
