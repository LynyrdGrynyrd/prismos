import { useMemo } from 'react';
import { useShallow } from 'zustand/shallow';
import { useStore } from './index';

export function useLegacyProjects() {
  return useStore((state) => state.projects);
}

export function useLegacyPortfolioConfig() {
  return useStore((state) => state.portfolioConfig);
}

export function useLegacyGovernanceStructure() {
  return useStore((state) => state.portfolioConfig?.governanceStructure ?? null);
}

export function useLegacyInfrastructureFacility() {
  return useStore((state) => state.portfolioConfig?.infrastructure[0] ?? null);
}

export function useLegacyTimelineMilestones() {
  return useStore((state) => state.portfolioConfig?.timelineMilestones ?? []);
}

export function useLegacyFundingSources() {
  return useStore((state) => state.portfolioConfig?.fundingSources ?? []);
}

export function useLegacyQuarterlySnapshots() {
  return useStore((state) => state.portfolioConfig?.quarterlySnapshots ?? []);
}

export function useLegacyRiskRegister() {
  return useStore((state) => state.portfolioConfig?.riskRegister ?? []);
}

export function useLegacyProject(projectId: string | null) {
  return useStore((state) => (
    projectId ? state.projects.find((candidate) => candidate.id === projectId) ?? null : null
  ));
}

export function useLegacyProjectNameLookup() {
  const projects = useLegacyProjects();

  return useMemo(
    () => new Map(projects.map((project) => [project.name, project.id])),
    [projects],
  );
}

export function useLegacyFilteredProjectInputs() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    search: state.search,
    filters: state.filters,
    sortField: state.sortField,
    sortDirection: state.sortDirection,
  })));
}

export function useLegacyDecisionAnalyticsState() {
  return useStore(useShallow((state) => ({
    gateDecisions: state.gateDecisions,
    portfolioConfig: state.portfolioConfig,
    projects: state.projects,
  })));
}

export function useLegacyPortfolioStatsState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    ideas: state.ideas,
    partners: state.partners,
    portfolioConfig: state.portfolioConfig,
  })));
}

export function useLegacyHealthStripState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    portfolioConfig: state.portfolioConfig,
    impactEntries: state.impactEntries,
    fundingOpportunities: state.fundingOpportunities,
  })));
}

export function useLegacyReportsState() {
  return useStore(useShallow((state) => ({
    portfolioConfig: state.portfolioConfig,
    projects: state.projects,
    fundingOpportunities: state.fundingOpportunities,
    impactEntries: state.impactEntries,
    governanceEvents: state.portfolioConfig?.governanceEvents ?? [],
    generatedReports: state.portfolioConfig?.generatedReports ?? [],
    addGeneratedReport: state.addGeneratedReport,
  })));
}

export function useLegacyGovernancePageState() {
  return useStore(useShallow((state) => ({
    governanceEvents: state.portfolioConfig?.governanceEvents ?? [],
    addGovernanceEvent: state.addGovernanceEvent,
    updateGovernanceEvent: state.updateGovernanceEvent,
    deleteGovernanceEvent: state.deleteGovernanceEvent,
  })));
}

export function useLegacyKpiTrackerState() {
  return useStore(useShallow((state) => ({
    performanceTargets: state.portfolioConfig?.performanceTargets ?? null,
    impactEntries: state.impactEntries,
  })));
}

export function useLegacyQuarterlySnapshotState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    ideas: state.ideas,
    impactEntries: state.impactEntries,
    fundingOpportunities: state.fundingOpportunities,
    weightedPipelineValue: state.weightedPipelineValue,
    portfolioConfig: state.portfolioConfig,
    updatePortfolioConfig: state.updatePortfolioConfig,
  })));
}

export function useLegacyImpactPageState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    impactEntries: state.impactEntries,
    quarterlySnapshots: state.portfolioConfig?.quarterlySnapshots ?? [],
    addImpactEntry: state.addImpactEntry,
    updateImpactEntry: state.updateImpactEntry,
    deleteImpactEntry: state.deleteImpactEntry,
  })));
}

export function useLegacyImpactFormState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    fundingSources: state.portfolioConfig?.fundingSources ?? [],
  })));
}

export function useLegacyImpactLedgerState() {
  return useStore(useShallow((state) => ({
    projects: state.projects,
    fundingSources: state.portfolioConfig?.fundingSources ?? [],
  })));
}

export function useLegacyMeetingPrepState() {
  return useStore(useShallow((state) => ({
    quarterlySnapshots: state.portfolioConfig?.quarterlySnapshots ?? [],
    riskRegister: state.portfolioConfig?.riskRegister ?? [],
    governanceEvents: state.portfolioConfig?.governanceEvents ?? [],
    projects: state.projects,
    fundingOpportunities: state.fundingOpportunities,
    impactEntries: state.impactEntries,
  })));
}

export function useLegacyPartnerDetailState() {
  return useStore(useShallow((state) => ({
    partners: state.partners,
    updatePartner: state.updatePartner,
    deletePartner: state.deletePartner,
    projects: state.projects,
    impactEntries: state.impactEntries,
  })));
}
