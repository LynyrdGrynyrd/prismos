import type { Metadata } from 'next';
import { PrismDashboard } from '@/components/dashboard/PrismDashboard';

export const metadata: Metadata = {
  title: 'Dashboard | PrismOS',
};

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Portfolio Dashboard</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          KPIs, stage funnel, innovation mix, and portfolio risk-return at a glance.
        </p>
      </div>

      <PrismDashboard />
    </div>
  );
}
