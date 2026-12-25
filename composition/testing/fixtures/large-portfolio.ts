import { DEMO_SETS } from '@/composition/demo/demo-sets';
import type { ImportedData } from '@/composition/data/import-export';

const [materials] = DEMO_SETS;
const NOTE = 'The team interviewed converters in two regions and logged what each one said about price, haze and lead time. ';

/**
 * `count` projects as a team that writes everything down has them, about 30 KB each: a full brief
 * and charter, two evaluations and four gate reviews.
 */
export function largePortfolio(count: number): Omit<ImportedData, 'analytics'> {
  const sources = materials.projects.filter((project) => project.trackType !== 'ai-adoption');
  const [evaluation] = materials.projects
    .flatMap((project) => project.prismEvaluations)
    .toSorted((a, b) => JSON.stringify(b).length - JSON.stringify(a).length);
  if (!evaluation) throw new Error('the sample data has no evaluation');

  const projects = Array.from({ length: count }, (_, i) => {
    const source = sources[i % sources.length]!;
    const id = `large-${i}`;
    return {
      ...source,
      id,
      name: `${source.name} ${i}`,
      description: NOTE.repeat(3),
      prismEvaluations: [0, 1].map((n) => ({ ...evaluation, id: `${id}-evaluation-${n}`, projectId: id })),
      canvas: {
        productDescription: NOTE.repeat(4),
        targetMarket: NOTE.repeat(3),
        valueProposition: NOTE.repeat(3),
        technicalApproach: NOTE.repeat(4),
        competitiveLandscape: NOTE.repeat(3),
      },
      charter: {
        marketProblem: NOTE.repeat(5),
        targetSegment: NOTE.repeat(4),
        proposedSolution: NOTE.repeat(5),
        valueProposition: NOTE.repeat(4),
        estimatedResources: NOTE.repeat(3),
        pathToMarket: NOTE.repeat(4),
        hseNotes: NOTE.repeat(2),
      },
    };
  });

  return {
    projects,
    ideas: materials.ideas,
    portfolio: materials.portfolio,
    gateReviews: projects.flatMap((project, i) =>
      [0, 1, 2, 3].map((n) => ({
        ...materials.gateReviews[n % materials.gateReviews.length]!,
        id: `large-review-${i}-${n}`,
        projectId: project.id,
        rationale: NOTE.repeat(3),
        minutesSummary: NOTE.repeat(5),
      })),
    ),
    postLaunchReviews: [],
    scenarios: [],
    objectives: materials.objectives,
    scorecards: projects.map((project, i) => ({ ...materials.scorecards[0]!, id: `large-scorecard-${i}`, projectId: project.id })),
  };
}
