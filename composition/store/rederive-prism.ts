import { rederivePrismResults } from '@/modules/prism/model';
import { useStore } from './index';

/**
 * Re-derives every stored PRISM result with the current Ps model, after a load or an import.
 * The results stay in the store; the next edit of a project saves them.
 */
export function rederivePrism(): void {
  const { prismProjects, portfolioSettings } = useStore.getState();
  useStore.setState({ prismProjects: rederivePrismResults(prismProjects, portfolioSettings.psModel) });
}
