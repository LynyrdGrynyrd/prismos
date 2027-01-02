import type { Metadata } from 'next';
import { LAUNCH_ODDS_ACCURACY } from '@/modules/methodology/model';
import { LaunchOddsReport } from '@/modules/methodology/ui/LaunchOddsReport';

export const metadata: Metadata = {
  title: 'Launch odds | Methodology | Pippin',
  description: 'How accurate the odds learned from US trademark filings are, and where they fail.',
};

export default function LaunchOddsPage() {
  return <LaunchOddsReport accuracy={LAUNCH_ODDS_ACCURACY} />;
}
