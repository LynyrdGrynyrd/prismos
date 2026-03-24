import { produce } from 'immer';
import { toast } from 'sonner';
import type { StateCreator } from 'zustand';
import type { Idea } from '@/types/idea';
import { getRepo } from './repo-ref';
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
      const ideas = await getRepo().ideas.list();
      set({ ideas });
    } catch (error) {
      console.error('Failed to load ideas:', error);
      toast.error('Failed to load ideas');
    }
  },

  addIdea: async (input) => {
    try {
      const idea = await getRepo().ideas.create(input);
      set(
        produce((state: IdeasSlice) => {
          state.ideas.push(idea);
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
      const updated = await getRepo().ideas.update(id, patch);
      set(
        produce((state: IdeasSlice) => {
          const index = state.ideas.findIndex((idea) => idea.id === id);
          if (index !== -1) {
            state.ideas[index] = updated;
          }
        }),
      );
    } catch (error) {
      console.error('Failed to update idea:', error);
      toast.error('Failed to save idea changes');
    }
  },

  deleteIdea: async (id) => {
    try {
      await getRepo().ideas.delete(id);
      set(
        produce((state: IdeasSlice) => {
          state.ideas = state.ideas.filter((idea) => idea.id !== id);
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
      const updated = await getRepo().ideas.update(id, { ratings, averageRating });

      set(
        produce((state: IdeasSlice) => {
          const index = state.ideas.findIndex((candidate) => candidate.id === id);
          if (index !== -1) {
            state.ideas[index] = updated;
          }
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
      const updated = await getRepo().ideas.update(id, patch);

      set(
        produce((state: IdeasSlice) => {
          const index = state.ideas.findIndex((candidate) => candidate.id === id);
          if (index !== -1) {
            state.ideas[index] = updated;
          }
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
      const repo = getRepo();
      const idea = get().ideas.find((candidate) => candidate.id === id);

      if (!idea) {
        return;
      }

      const newProject = await repo.projects.create({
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

      await repo.ideas.update(id, { status: 'promoted', declineReason: undefined });

      set(
        produce((state: AppStore) => {
          state.projects.push(newProject);
          const ideaIndex = state.ideas.findIndex((candidate) => candidate.id === id);
          if (ideaIndex !== -1) {
            state.ideas[ideaIndex].status = 'promoted';
            state.ideas[ideaIndex].declineReason = undefined;
          }
        }),
      );

      toast.success(`"${idea.title}" promoted to project`);
    } catch (error) {
      console.error('Failed to promote idea:', error);
      toast.error('Failed to promote idea to project');
    }
  },
});
