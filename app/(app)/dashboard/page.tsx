import type { Metadata } from 'next';
import { DemoDataBanner } from '@/composition/data/ui/DemoDataBanner';
import { ExploreDemoData } from '@/composition/data/ui/ExploreDemoData';
import { PrismDashboard } from '@/modules/portfolio/ui/PrismDashboard';

export const metadata: Metadata = {
  title: 'Dashboard | PrismOS',
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio Dashboard</h1>
      </div>

      <PrismDashboard banner={<DemoDataBanner />} exploreDemo={<ExploreDemoData />} />
    </div>
  );
}
