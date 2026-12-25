import type { Metadata } from 'next';
import Link from 'next/link';
import { Printer } from 'lucide-react';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { Button } from '@/shared/ui/button';
import { PortfolioPageContent } from './portfolio-page-content';
import { PageHeader } from '@/shared/components/PageHeader';

export const metadata: Metadata = {
  title: 'Portfolio | PrismOS',
};

export default function PortfolioPage() {
  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Portfolio"
        actions={
          <Button asChild variant="outline" size="sm" className="print:hidden">
            <Link href="/portfolio/review">
              <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
              Portfolio Review
            </Link>
          </Button>
        }
      />
      <HydrationGate>
        <PortfolioPageContent />
      </HydrationGate>
    </div>
  );
}
