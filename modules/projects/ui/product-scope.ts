import { isActiveProject, isProductProject, type PrismProject } from '@/modules/projects/model';

/** The active AI-adoption projects among `projects`, which the product charts leave out (S-12). */
export function activeAiAdoptionCount(projects: readonly Pick<PrismProject, 'status' | 'trackType'>[]): number {
  return projects.filter((p) => isActiveProject(p) && !isProductProject(p)).length;
}

/** The note a product chart adds for the AI-adoption projects it leaves out: "Excludes 1 AI-adoption project." Null for none. */
export function aiAdoptionNote(count: number): string | null {
  return count === 0 ? null : `Excludes ${count} AI-adoption ${count === 1 ? 'project' : 'projects'}.`;
}
