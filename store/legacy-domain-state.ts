import type { Idea } from '@/types/idea';
import type { PortfolioConfig } from '@/types/portfolio';
import type { Project } from '@/types/project';

type LegacyProjectState = {
  projects: Project[];
};

type LegacyPortfolioState = {
  portfolioConfig: PortfolioConfig | null;
};

type LegacyIdeaState = {
  ideas: Idea[];
};

export function setLegacyProjects(state: LegacyProjectState, projects: Project[]) {
  state.projects = projects;
}

export function appendLegacyProject(state: LegacyProjectState, project: Project) {
  state.projects.push(project);
}

export function replaceLegacyProject(state: LegacyProjectState, projectId: string, project: Project) {
  const index = state.projects.findIndex((candidate) => candidate.id === projectId);
  if (index !== -1) {
    state.projects[index] = project;
  }
}

export function removeLegacyProject(state: LegacyProjectState, projectId: string) {
  state.projects = state.projects.filter((project) => project.id !== projectId);
}

export function setLegacyPortfolioConfig(state: LegacyPortfolioState, portfolioConfig: PortfolioConfig | null) {
  state.portfolioConfig = portfolioConfig;
}

export function setLegacyIdeas(state: LegacyIdeaState, ideas: Idea[]) {
  state.ideas = ideas;
}

export function appendLegacyIdea(state: LegacyIdeaState, idea: Idea) {
  state.ideas.push(idea);
}

export function replaceLegacyIdea(state: LegacyIdeaState, ideaId: string, idea: Idea) {
  const index = state.ideas.findIndex((candidate) => candidate.id === ideaId);
  if (index !== -1) {
    state.ideas[index] = idea;
  }
}

export function removeLegacyIdea(state: LegacyIdeaState, ideaId: string) {
  state.ideas = state.ideas.filter((idea) => idea.id !== ideaId);
}
