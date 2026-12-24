import { closingGate, isActiveProject, type PrismProject } from '@/modules/projects/model';

export interface UpcomingGate {
  project: PrismProject;
  gate: number;
  /** YYYY-MM-DD. */
  date: string;
}

/**
 * The gate reviews planned from `today` through `days` days on, soonest first. A project's date is its
 * next gate date, else the planned date of the gate that closes its stage. One already missed is the
 * gate monitor's to flag. `today` is YYYY-MM-DD.
 */
export function upcomingGates(projects: readonly PrismProject[], today: string, days: number): UpcomingGate[] {
  const last = new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  return projects
    .filter(isActiveProject)
    .flatMap((project) => {
      const gate = closingGate(project.processVariant, project.stage);
      const date = gate === null ? undefined : (project.nextGateDate ?? project.projectedGateDates?.[String(gate)]);
      return gate !== null && date !== undefined && date >= today && date <= last ? [{ project, gate, date }] : [];
    })
    .toSorted((a, b) => a.date.localeCompare(b.date));
}
