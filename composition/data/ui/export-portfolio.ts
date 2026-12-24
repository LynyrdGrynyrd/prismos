import { toast } from 'sonner';
import { dataProblem } from '@/composition/data/data-problem';
import { exportToJson } from '@/composition/data/import-export';
import { storeSnapshot } from '@/composition/data/store-snapshot';
import { useStore } from '@/composition/store';
import { reloadSharedData } from '@/composition/store/reload-shared-data';
import { isAuthEnabled } from '@/platform/runtime/auth-flag';
import { downloadFile } from '@/shared/lib/download-file';
import { todayIso } from '@/shared/lib/format-utils';

/**
 * Downloads everything as JSON, or says why it cannot: a file that left something out would be no
 * backup. Resolves to whether it did. A team's data is read from the server first, since others
 * may have changed it after this page loaded; one browser's tabs keep each other up to date.
 */
export async function exportPortfolio(): Promise<boolean> {
  if (isAuthEnabled()) {
    await reloadSharedData();
  } else {
    // These load after the page shows.
    const state = useStore.getState();
    await Promise.all([
      state.isGateReviewsHydrated || state.loadGateReviews(),
      state.isPostLaunchReviewsHydrated || state.loadPostLaunchReviews(),
      state.isScenariosHydrated || state.loadScenarios(),
    ]);
  }
  const problem = dataProblem();
  if (problem) {
    toast.error(`Nothing was exported. ${problem}`);
    return false;
  }
  downloadFile(`prismos-export-${todayIso()}.json`, new Blob([exportToJson(storeSnapshot())], { type: 'application/json' }));
  toast.success('Portfolio exported as JSON');
  return true;
}
