import { toast } from 'sonner';
import { dataProblem } from '@/composition/data/data-problem';
import { exportToJson } from '@/composition/data/import-export';
import { storeSnapshot } from '@/composition/data/store-snapshot';
import { useStore } from '@/composition/store';
import { downloadFile } from '@/shared/lib/download-file';
import { todayIso } from '@/shared/lib/format-utils';

/** Downloads everything as JSON, or says why it cannot: a file that left something out would be no backup. */
export async function exportPortfolio(): Promise<void> {
  // These load only on the pages that show them. Reloading one that is already loaded could
  // overwrite an edit still being saved, so only the unloaded ones load.
  const state = useStore.getState();
  await Promise.all([
    state.isGateReviewsHydrated || state.loadGateReviews(),
    state.isPostLaunchReviewsHydrated || state.loadPostLaunchReviews(),
    state.isScenariosHydrated || state.loadScenarios(),
  ]);
  const problem = dataProblem();
  if (problem) {
    toast.error(`Nothing was exported. ${problem}`);
    return;
  }
  downloadFile(`prismos-export-${todayIso()}.json`, new Blob([exportToJson(storeSnapshot())], { type: 'application/json' }));
  toast.success('Portfolio exported as JSON');
}
