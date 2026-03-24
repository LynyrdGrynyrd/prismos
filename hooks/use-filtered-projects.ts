'use client';

import { useMemo } from 'react';
import { useStore } from '@/store';
import type { FilterKey } from '@/store/filter-slice';
import type { Project } from '@/types/project';

const FILTER_FIELD_MAP: Record<FilterKey, keyof Project> = {
  stage: 'stageId',
  sector: 'sector',
  priority: 'priority',
  fundingSource: 'fundingSource',
  status: 'status',
  tier: 'tier',
};

function matchesSearch(project: Project, query: string) {
  const normalizedQuery = query.trim().toLowerCase();

  if (!normalizedQuery) {
    return true;
  }

  return [
    project.name,
    project.description,
    project.partnerName,
    project.projectLead,
    project.sector,
    project.fundingSource,
    project.tier,
    project.status,
  ].some((value) => value?.toLowerCase().includes(normalizedQuery));
}

function compareProjectValues(a: Project, b: Project, sortField: string, sortDirection: 'asc' | 'desc') {
  const left = a[sortField as keyof Project];
  const right = b[sortField as keyof Project];

  if (typeof left === 'number' && typeof right === 'number') {
    return sortDirection === 'asc' ? left - right : right - left;
  }

  const leftDate = typeof left === 'string' ? Date.parse(left) : Number.NaN;
  const rightDate = typeof right === 'string' ? Date.parse(right) : Number.NaN;
  const bothDates = !Number.isNaN(leftDate) && !Number.isNaN(rightDate);

  if (bothDates) {
    return sortDirection === 'asc' ? leftDate - rightDate : rightDate - leftDate;
  }

  const comparison = String(left ?? '').localeCompare(String(right ?? ''), undefined, {
    numeric: true,
    sensitivity: 'base',
  });

  return sortDirection === 'asc' ? comparison : -comparison;
}

export function useFilteredProjects(): Project[] {
  const projects = useStore((state) => state.projects);
  const search = useStore((state) => state.search);
  const filters = useStore((state) => state.filters);
  const sortField = useStore((state) => state.sortField);
  const sortDirection = useStore((state) => state.sortDirection);

  return useMemo(() => {
    const filtered = projects.filter((project) => {
      if (!matchesSearch(project, search)) {
        return false;
      }

      return Object.entries(filters).every(([key, values]) => {
        if (values.length === 0) {
          return true;
        }

        const fieldKey = FILTER_FIELD_MAP[key as FilterKey];
        const fieldValue = project[fieldKey];

        if (typeof fieldValue !== 'string') {
          return false;
        }

        return values.includes(fieldValue);
      });
    });

    return filtered.sort((a, b) => compareProjectValues(a, b, sortField, sortDirection));
  }, [filters, projects, search, sortDirection, sortField]);
}
