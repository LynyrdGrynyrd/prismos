import type { Idea } from '@/types/idea';
import type { PortfolioConfig } from '@/types/portfolio';
import type { Project } from '@/types/project';
import { getRepo } from './repo-ref';

export function loadLegacyProjects() {
  return getRepo().projects.list();
}

export function getLegacyProject(projectId: string) {
  return getRepo().projects.get(projectId);
}

export function createLegacyProject(input: Omit<Project, 'id' | 'createdAt' | 'updatedAt'>) {
  return getRepo().projects.create(input);
}

export function updateLegacyProject(projectId: string, patch: Partial<Project>) {
  return getRepo().projects.update(projectId, patch);
}

export function deleteLegacyProject(projectId: string) {
  return getRepo().projects.delete(projectId);
}

export function loadLegacyPortfolioConfig() {
  return getRepo().portfolioConfig.get();
}

export function updateLegacyPortfolioConfig(patch: Partial<PortfolioConfig>) {
  return getRepo().portfolioConfig.update(patch);
}

export function loadLegacyIdeas() {
  return getRepo().ideas.list();
}

export function createLegacyIdea(input: Omit<Idea, 'id' | 'timestamp'>) {
  return getRepo().ideas.create(input);
}

export function updateLegacyIdea(ideaId: string, patch: Partial<Idea>) {
  return getRepo().ideas.update(ideaId, patch);
}

export function deleteLegacyIdea(ideaId: string) {
  return getRepo().ideas.delete(ideaId);
}
