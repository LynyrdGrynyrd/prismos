import type { Metadata } from 'next';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { DemoDataBanner } from '@/composition/data/ui/DemoDataBanner';
import { TourFromLink } from '@/modules/onboarding/ui/TourFromLink';
import { PrismDashboard } from '@/modules/portfolio/ui/PrismDashboard';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Dashboard | PrismOS',
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <PageHeader title="Portfolio Dashboard" />

      <HydrationGate>
        <PrismDashboard banner={<DemoDataBanner />} />
        <TourFromLink />
      </HydrationGate>
    </div>
  );
}
