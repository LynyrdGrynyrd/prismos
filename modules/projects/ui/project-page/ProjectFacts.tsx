'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { useStore } from '@/composition/store';
import { effectiveIndustryPreset, industryFeatures } from '@/modules/portfolio/model';
import {
  END_MARKET_LABELS,
  isProductProject,
  LCA_STATUS_LABELS,
  NEWNESS_LABELS,
  readinessText,
  type PrismProject,
} from '@/modules/projects/model';
import { SUSTAINABILITY_LABELS } from '@/modules/projects/model/project-labels';
import { MrlLagFlag } from '@/modules/projects/ui/MrlLagFlag';
import { okrLabels } from '@/modules/strategy/model';
import { SectionHeader } from '@/shared/components/SectionHeader';
import { labelize, NO_VALUE } from '@/shared/lib/format-utils';
import { Card, CardContent } from '@/shared/ui/card';

/** What the band leaves out, in one list: the project's people, newness, readiness, markets and goals. */
export function ProjectFacts({ project }: { project: PrismProject }) {
  const objectives = useStore((state) => state.objectives);
  const preset = useStore((state) => effectiveIndustryPreset(state.portfolioSettings));
  const features = industryFeatures(preset);
  const product = isProductProject(project);
  const newness = (value: PrismProject['technologyNewness']) => value && NEWNESS_LABELS[value];
  const people = (list: readonly { name: string }[]) => list.map((person) => person.name).join(', ');

  const facts: [term: string, value: ReactNode][] = [
    ['Sponsor', project.sponsor],
    ['Lead', project.lead],
    ['Team', people(project.teamMembers)],
    ['Stakeholders', people(project.stakeholders)],
    // Product fields stay stored on an AI-adoption project, out of sight.
    ...(product
      ? ([
          ['Technology newness', newness(project.technologyNewness)],
          ['Market newness', newness(project.marketNewness)],
          [
            'Readiness',
            features.mrl ? (
              <>
                {readinessText(project)}
                <MrlLagFlag project={project} />
              </>
            ) : project.trl !== undefined ? (
              `TRL ${project.trl}`
            ) : (
              ''
            ),
          ],
          ...(features.scaleUp ? ([['Scale-up', project.scaleUpStage && labelize(project.scaleUpStage)]] satisfies [string, ReactNode][]) : []),
          ['End markets', (project.endMarkets ?? []).map((m) => END_MARKET_LABELS[m]).join(' · ')],
          ...(features.materialsSustainability
            ? ([
                ['Sustainability', (project.sustainability ?? []).map((a) => SUSTAINABILITY_LABELS[a]).join(' · ')],
                ['LCA status', project.lcaStatus && LCA_STATUS_LABELS[project.lcaStatus]],
              ] satisfies [string, ReactNode][])
            : []),
        ] satisfies [string, ReactNode][])
      : []),
    [
      'OKRs',
      objectives.length > 0 ? (
        okrLabels(project, objectives).join(' · ')
      ) : (
        <>
          No objectives yet.{' '}
          <Link href="/strategy" className="underline underline-offset-2 hover:text-primary">
            Add one on the Strategy page
          </Link>
        </>
      ),
    ],
    ...(product && project.vocEvidenceNotes ? ([['Customer evidence', project.vocEvidenceNotes]] satisfies [string, ReactNode][]) : []),
  ];

  return (
    <Card>
      <CardContent className="p-4 @container">
        <SectionHeader title="Details" />
        <dl className="grid grid-cols-[8.5rem_1fr] gap-x-3 gap-y-1.5 text-sm not-print:@max-[16rem]:grid-cols-1">
          {facts.map(([term, value]) => (
            <div key={term} className="contents">
              <dt className="text-muted-foreground">{term}</dt>
              <dd className="min-w-0 whitespace-pre-line [overflow-wrap:anywhere]">{value || NO_VALUE}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
