import { calculateFuzzyPayoff, type ProjectFinancials } from '@/modules/financials/model';
import { deriveFinancials, type PrismProject } from '@/modules/projects/model';

type StoredFuzzy = NonNullable<ProjectFinancials['fuzzyPayoff']>;
type FuzzyInputs = Pick<StoredFuzzy, 'npvPessimistic' | 'npvMostLikely' | 'npvOptimistic' | 'computedAt'>;

/** A sample project's financial inputs. Nothing the app works out is typed in: a hand-typed result drifts from its formula. */
export function inputs({
  fuzzyPayoff,
  ...financials
}: Omit<ProjectFinancials, 'pv' | 'ecv' | 'resourcesRemaining' | 'resourcesRemainingUnit' | 'fuzzyPayoff'> & { fuzzyPayoff?: FuzzyInputs }): ProjectFinancials {
  const stored: ProjectFinancials = { ...financials, resourcesRemaining: 0, resourcesRemainingUnit: 'dollars', pv: 0, ecv: null };
  if (!fuzzyPayoff) return stored;
  const { rov, positiveAreaFraction, possibilisticMean } = calculateFuzzyPayoff(fuzzyPayoff);
  return { ...stored, fuzzyPayoff: { ...fuzzyPayoff, rov, positiveAreaFraction, possibilisticMean } };
}

/** The project as the app stores it: its PV, ECV, PI and remaining cost worked out from its inputs. */
export function derived(project: PrismProject): PrismProject {
  return { ...project, financials: deriveFinancials(project) };
}
