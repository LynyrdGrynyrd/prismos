import type { Metadata } from 'next';
import { DashboardChartsSection } from '@/components/dashboard/charts-section';

export const metadata: Metadata = {
  title: 'Dashboard | PIC InnovationOS',
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Portfolio KPIs, funding posture, and recent activity across the PIC innovation pipeline.
        </p>
      </div>

      <DashboardChartsSection />
    </div>
  );
}
