import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { Project } from '@/types/project';
import { appendLegacyProject, removeLegacyProject, replaceLegacyProject, setLegacyProjects } from './legacy-domain-state';
import {
  createLegacyProject,
  deleteLegacyProject,
  getLegacyProject,
  loadLegacyProjects,
  updateLegacyProject,
} from './legacy-domain-repo';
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
      const projects = await loadLegacyProjects();
      set(
        produce((state: ProjectSlice) => {
          setLegacyProjects(state, projects);
        }),
      );
    } catch (error) {
      console.error('Failed to load projects:', error);
      toast.error('Failed to load projects');
    }
  },

  addProject: async (input) => {
    try {
      const project = await createLegacyProject(input);
      set(
        produce((state: ProjectSlice) => {
          appendLegacyProject(state, project);
        }),
      );
    } catch (error) {
      console.error('Failed to add project:', error);
      toast.error('Failed to add project');
    }
  },

  updateProject: async (id, patch) => {
    try {
      const updated = await updateLegacyProject(id, patch);
      set(
        produce((state: ProjectSlice) => {
          replaceLegacyProject(state, id, updated);
        }),
      );
    } catch (error) {
      console.error('Failed to update project:', error);
      toast.error('Failed to save changes');
    }
  },

  deleteProject: async (id) => {
    try {
      await deleteLegacyProject(id);
      set(
        produce((state: ProjectSlice) => {
          removeLegacyProject(state, id);
        }),
      );
    } catch (error) {
      console.error('Failed to delete project:', error);
      toast.error('Failed to delete project');
    }
  },

  advanceStage: async (id, newStageId) => {
    try {
      const project = await getLegacyProject(id);

      if (!project) {
        return;
      }

      const logEntry = {
        timestamp: new Date().toISOString(),
        user: 'System',
        change: `Stage: ${project.stageId} → ${newStageId}`,
      };

      const updated = await updateLegacyProject(id, {
        stageId: newStageId,
        gateStatus: 'idle',
        auditLog: [...project.auditLog, logEntry],
      });

      set(
        produce((state: ProjectSlice) => {
          replaceLegacyProject(state, id, updated);
        }),
      );
    } catch (error) {
      console.error('Failed to advance stage:', error);
      toast.error('Failed to advance stage');
    }
  },

  toggleGateStatus: async (id) => {
    try {
      const project = await getLegacyProject(id);

      if (!project) {
        return;
      }

      const gateStatus = project.gateStatus === 'idle' ? 'in-review' : 'idle';
      const updated = await updateLegacyProject(id, { gateStatus });

      set(
        produce((state: ProjectSlice) => {
          replaceLegacyProject(state, id, updated);
        }),
      );
    } catch (error) {
      console.error('Failed to toggle gate status:', error);
      toast.error('Failed to update gate status');
    }
  },
});
