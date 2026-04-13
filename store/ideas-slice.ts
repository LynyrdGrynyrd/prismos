import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { Idea } from '@/types/idea';
import {
  createLegacyIdea,
  createLegacyProject,
  deleteLegacyIdea,
  loadLegacyIdeas,
  updateLegacyIdea,
} from './legacy-domain-repo';
import {
  appendLegacyIdea,
  appendLegacyProject,
  removeLegacyIdea,
  replaceLegacyIdea,
  setLegacyIdeas,
} from './legacy-domain-state';
import type { AppStore } from './index';

export interface IdeasSlice {
  ideas: Idea[];
  loadIdeas: () => Promise<void>;
  addIdea: (idea: Omit<Idea, 'id' | 'timestamp'>) => Promise<void>;
  updateIdea: (id: string, patch: Partial<Idea>) => Promise<void>;
  deleteIdea: (id: string) => Promise<void>;
  voteOnIdea: (id: string, rating: number) => Promise<void>;
  updateIdeaStatus: (id: string, status: Idea['status'], reason?: string) => Promise<void>;
  promoteIdeaToProject: (id: string) => Promise<void>;
}

export const createIdeasSlice: StateCreator<AppStore, [], [], IdeasSlice> = (set, get) => ({
  ideas: [],

  loadIdeas: async () => {
    try {
      const ideas = await loadLegacyIdeas();
      set(
        produce((state: IdeasSlice) => {
          setLegacyIdeas(state, ideas);
        }),
      );
    } catch (error) {
      console.error('Failed to load ideas:', error);
      toast.error('Failed to load ideas');
    }
  },

  addIdea: async (input) => {
    try {
      const idea = await createLegacyIdea(input);
      set(
        produce((state: IdeasSlice) => {
          appendLegacyIdea(state, idea);
        }),
      );
      toast.success('Idea submitted');
    } catch (error) {
      console.error('Failed to add idea:', error);
      toast.error('Failed to add idea');
    }
  },

  updateIdea: async (id, patch) => {
    try {
      const updated = await updateLegacyIdea(id, patch);
      set(
        produce((state: IdeasSlice) => {
          replaceLegacyIdea(state, id, updated);
        }),
      );
    } catch (error) {
      console.error('Failed to update idea:', error);
      toast.error('Failed to save idea changes');
    }
  },

  deleteIdea: async (id) => {
    try {
      await deleteLegacyIdea(id);
      set(
        produce((state: IdeasSlice) => {
          removeLegacyIdea(state, id);
        }),
      );
    } catch (error) {
      console.error('Failed to delete idea:', error);
      toast.error('Failed to delete idea');
    }
  },

  voteOnIdea: async (id, rating) => {
    try {
      const idea = get().ideas.find((candidate) => candidate.id === id);

      if (!idea) {
        return;
      }

      const ratings = [...(idea.ratings ?? []), rating];
      const averageRating = ratings.reduce((sum, value) => sum + value, 0) / ratings.length;
      const updated = await updateLegacyIdea(id, { ratings, averageRating });

      set(
        produce((state: IdeasSlice) => {
          replaceLegacyIdea(state, id, updated);
        }),
      );

      toast.success('Vote recorded');
    } catch (error) {
      console.error('Failed to vote on idea:', error);
      toast.error('Failed to record vote');
    }
  },

  updateIdeaStatus: async (id, status, reason) => {
    try {
      const patch: Partial<Idea> = {
        status,
        declineReason: status === 'declined' ? reason : undefined,
      };
      const updated = await updateLegacyIdea(id, patch);

      set(
        produce((state: IdeasSlice) => {
          replaceLegacyIdea(state, id, updated);
        }),
      );

      toast.success(`Idea ${status === 'promoted' ? 'promoted' : status}`);
    } catch (error) {
      console.error('Failed to update idea status:', error);
      toast.error('Failed to update idea status');
    }
  },

  promoteIdeaToProject: async (id) => {
    try {
      const idea = get().ideas.find((candidate) => candidate.id === id);

      if (!idea) {
        return;
      }

      const newProject = await createLegacyProject({
        name: idea.title,
        description: idea.description,
        stageTemplateId: 'pic-default',
        stageId: 'ideation',
        gateStatus: 'idle',
        projectType: 'light',
        priority: 'medium',
        status: 'active',
        sector: 'unknown',
        partnerName: idea.nominatedBy?.organization ?? idea.submittedBy,
        projectLead: idea.submittedBy,
        teamMembers: [],
        stakeholders: [],
        tasks: [],
        milestones: [],
        deliverables: [],
        risks: [],
        revenueProjections: [],
        evaluations: idea.evaluation ? [idea.evaluation] : [],
        auditLog: [
          {
            timestamp: new Date().toISOString(),
            user: 'System',
            change: `Promoted from idea: ${idea.title}`,
          },
        ],
        comments: [],
      });

      const updatedIdea = await updateLegacyIdea(id, { status: 'promoted', declineReason: undefined });

      set(
        produce((state: AppStore) => {
          appendLegacyProject(state, newProject);
          replaceLegacyIdea(state, id, updatedIdea);
        }),
      );

      toast.success(`"${idea.title}" promoted to project`);
    } catch (error) {
      console.error('Failed to promote idea:', error);
      toast.error('Failed to promote idea to project');
    }
  },
});
