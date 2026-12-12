'use client';

import type { PrismProject } from '@/modules/projects/model';
import { SPARK_CRITERIA, SPARK_POSITIVE, sparkPositive, sparkTotal } from '@/modules/strategy/model';
import { CITATIONS } from '@/shared/components/CitationLink';
import { ScorecardPanel, type ScorecardDefinition } from './ScorecardPanel';

/** Each criterion is a statement scored for agreement: 0 strongly disagree, 10 strongly agree. */
const AGREEMENT = ['Strongly disagree', 'Neither', 'Strongly agree'] as const;

const SPARK: ScorecardDefinition = {
  kind: 'spark-2025',
  title: 'SPARK Scorecard',
  idPrefix: 'spark',
  citations: CITATIONS.spark,
  sections: [
    {
      id: 'criteria',
      items: SPARK_CRITERIA.map((criterion) => ({
        id: criterion.id,
        name: criterion.name,
        statement: criterion.statement,
        anchors: AGREEMENT,
      })),
    },
  ],
  total: sparkTotal,
  band: (total) =>
    sparkPositive(total)
      ? { label: `${SPARK_POSITIVE} or above`, tone: 'success' }
      : { label: `Below ${SPARK_POSITIVE}`, tone: 'warning' },
};

/**
 * The SPARK scorecard for the gate an AI-adoption project's review decides (S-11), in place of
 * PRISM: raters score seven criteria 0-10, and the result reads the gatekeepers' mean.
 *
 * @see Cooper, R.G. (2025). "Making Go/Kill Decisions for AI in NPD: The SPARK Model." IEEE EMR 53(5), Table 1.
 */
export function SparkScorecard({ project }: { project: PrismProject }) {
  return <ScorecardPanel project={project} definition={SPARK} />;
}
