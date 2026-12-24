import {
  ACTIVE_PROJECT_STATUSES,
  InnovationTypeSchema,
  isActiveProject,
  isProductProject,
  PrismProjectStatusSchema,
  StageGateStageSchema,
  type InnovationType,
  type PrismProject,
  type PrismProjectStatus,
} from '@/modules/projects/model';

export const SORT_FIELDS = ['name', 'stage', 'innovationType', 'status', 'trl', 'prismScore', 'ps', 'ecv', 'pi'] as const;
export type SortField = (typeof SORT_FIELDS)[number];
export type SortDirection = 'asc' | 'desc';

/** What the pipeline shows: its search, filters, sort and layout. An empty list filters nothing. */
export interface PipelineView {
  search: string;
  /** `stageFilterValue` of each stage. */
  stages: string[];
  types: InnovationType[];
  statuses: PrismProjectStatus[];
  sort: SortField;
  direction: SortDirection;
  layout: 'grid' | 'page';
}

/** The pipeline as it opens: projects still under way, by name. */
export const DEFAULT_VIEW: PipelineView = {
  search: '',
  stages: [],
  types: [],
  statuses: ACTIVE_PROJECT_STATUSES,
  sort: 'name',
  direction: 'asc',
  layout: 'grid',
};

/** `status=all` in the address: killed and completed projects too. */
const EVERY_STATUS = 'all';

const RAPID_STAGE = 'rapid:';

/**
 * The stage a project filters by: its stored stage, apart for RAPID, which names its stages
 * differently (S-12), so "Development" never lists an AI tool's "Acquisition and Testing".
 */
export function stageFilterValue(project: Pick<PrismProject, 'stage' | 'processVariant'>): string {
  return project.processVariant === 'rapid' ? `${RAPID_STAGE}${project.stage}` : project.stage;
}

const isStageFilter = (value: string) => StageGateStageSchema.safeParse(value.replace(RAPID_STAGE, '')).success;

/** How many choices narrow the list, the search included. The statuses the pipeline opens with are its rule, not a filter someone set. */
export function filterCounts(view: PipelineView): { status: number; all: number } {
  const status = isDefaultStatuses(view.statuses) ? 0 : view.statuses.length;
  return { status, all: view.stages.length + view.types.length + status + (view.search.trim() ? 1 : 0) };
}

/** Whether the statuses are the ones the pipeline opens with, in any order. */
export function isDefaultStatuses(statuses: readonly PrismProjectStatus[]): boolean {
  return statuses.length === ACTIVE_PROJECT_STATUSES.length && ACTIVE_PROJECT_STATUSES.every((status) => statuses.includes(status));
}

/** The view an address asks for, e.g. `?stage=development&status=killed&sort=ecv&dir=desc`; values the pipeline does not know are left out. */
export function readPipelineView(query: Pick<URLSearchParams, 'get' | 'getAll'>): PipelineView {
  const known = <T extends string>(name: string, options: readonly T[]) => query.getAll(name).filter((value): value is T => options.includes(value as T));
  const statuses = known('status', PrismProjectStatusSchema.options);
  return {
    search: query.get('q') ?? '',
    stages: query.getAll('stage').filter(isStageFilter),
    types: known('type', InnovationTypeSchema.options),
    statuses: query.getAll('status').includes(EVERY_STATUS) ? [] : statuses.length > 0 ? statuses : DEFAULT_VIEW.statuses,
    sort: known('sort', SORT_FIELDS)[0] ?? DEFAULT_VIEW.sort,
    direction: query.get('dir') === 'desc' ? 'desc' : 'asc',
    layout: query.get('view') === 'page' ? 'page' : 'grid',
  };
}

/** The query string that brings the view back; what the pipeline opens with is left out. */
export function pipelineQuery(view: PipelineView): string {
  const query = new URLSearchParams();
  if (view.search) query.set('q', view.search);
  for (const stage of view.stages) query.append('stage', stage);
  for (const type of view.types) query.append('type', type);
  if (view.statuses.length === 0) query.set('status', EVERY_STATUS);
  else if (!isDefaultStatuses(view.statuses)) for (const status of view.statuses) query.append('status', status);
  if (view.sort !== DEFAULT_VIEW.sort) query.set('sort', view.sort);
  if (view.direction !== DEFAULT_VIEW.direction) query.set('dir', view.direction);
  if (view.layout !== DEFAULT_VIEW.layout) query.set('view', view.layout);
  return query.toString();
}

/**
 * The projects a view lists, and how many killed or completed ones its status filter alone keeps
 * back: they match everything else.
 */
export function filterPipeline(projects: readonly PrismProject[], view: PipelineView): { shown: PrismProject[]; ended: number } {
  const text = view.search.trim().toLowerCase();
  const matches = projects.filter(
    (project) =>
      [project.name, project.description, project.lead, project.sponsor].some((field) => field.toLowerCase().includes(text)) &&
      (view.stages.length === 0 || view.stages.includes(stageFilterValue(project))) &&
      // An AI-adoption project's innovation type is a hidden stored default (S-12).
      (view.types.length === 0 || (isProductProject(project) && view.types.includes(project.innovationType))),
  );
  const listed = (project: PrismProject) => view.statuses.length === 0 || view.statuses.includes(project.status);
  return { shown: matches.filter(listed), ended: matches.filter((project) => !listed(project) && !isActiveProject(project)).length };
}
