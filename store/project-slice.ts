import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { Project } from '@/types/project';
import { getRepo } from './repo-ref';
import type { AppStore } from './index';

export interface ProjectSlice {
  projects: Project[];
  loadProjects: () => Promise<void>;
  addProject: (project: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  updateProject: (id: string, patch: Partial<Project>) => Promise<void>;
  deleteProject: (id: string) => Promise<void>;
  advanceStage: (id: string, newStageId: string) => Promise<void>;
  toggleGateStatus: (id: string) => Promise<void>;
}

export const createProjectSlice: StateCreator<AppStore, [], [], ProjectSlice> = (set) => ({
  projects: [],

  loadProjects: async () => {
    try {
      const projects = await getRepo().projects.list();
      set({ projects });
    } catch (error) {
      console.error('Failed to load projects:', error);
      toast.error('Failed to load projects');
    }
  },

  addProject: async (input) => {
    try {
      const project = await getRepo().projects.create(input);
      set(
        produce((state: ProjectSlice) => {
          state.projects.push(project);
        }),
      );
    } catch (error) {
      console.error('Failed to add project:', error);
      toast.error('Failed to add project');
    }
  },

  updateProject: async (id, patch) => {
    try {
      const updated = await getRepo().projects.update(id, patch);
      set(
        produce((state: ProjectSlice) => {
          const index = state.projects.findIndex((project) => project.id === id);
          if (index !== -1) {
            state.projects[index] = updated;
          }
        }),
      );
    } catch (error) {
      console.error('Failed to update project:', error);
      toast.error('Failed to save changes');
    }
  },

  deleteProject: async (id) => {
    try {
      await getRepo().projects.delete(id);
      set(
        produce((state: ProjectSlice) => {
          state.projects = state.projects.filter((project) => project.id !== id);
        }),
      );
    } catch (error) {
      console.error('Failed to delete project:', error);
      toast.error('Failed to delete project');
    }
  },

  advanceStage: async (id, newStageId) => {
    try {
      const repo = getRepo();
      const project = await repo.projects.get(id);

      if (!project) {
        return;
      }

      const logEntry = {
        timestamp: new Date().toISOString(),
        user: 'System',
        change: `Stage: ${project.stageId} → ${newStageId}`,
      };

      const updated = await repo.projects.update(id, {
        stageId: newStageId,
        gateStatus: 'idle',
        auditLog: [...project.auditLog, logEntry],
      });

      set(
        produce((state: ProjectSlice) => {
          const index = state.projects.findIndex((candidate) => candidate.id === id);
          if (index !== -1) {
            state.projects[index] = updated;
          }
        }),
      );
    } catch (error) {
      console.error('Failed to advance stage:', error);
      toast.error('Failed to advance stage');
    }
  },

  toggleGateStatus: async (id) => {
    try {
      const repo = getRepo();
      const project = await repo.projects.get(id);

      if (!project) {
        return;
      }

      const gateStatus = project.gateStatus === 'idle' ? 'in-review' : 'idle';
      const updated = await repo.projects.update(id, { gateStatus });

      set(
        produce((state: ProjectSlice) => {
          const index = state.projects.findIndex((candidate) => candidate.id === id);
          if (index !== -1) {
            state.projects[index] = updated;
          }
        }),
      );
    } catch (error) {
      console.error('Failed to toggle gate status:', error);
      toast.error('Failed to update gate status');
    }
  },
});
