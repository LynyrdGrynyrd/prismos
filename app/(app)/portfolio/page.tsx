import type { Metadata } from 'next';
import Link from 'next/link';
import { Printer } from 'lucide-react';
import { HydrationGate } from '@/composition/providers/HydrationGate';
import { Button } from '@/shared/ui/button';
import { PortfolioPageContent } from './portfolio-page-content';

export const metadata: Metadata = {
  title: 'Portfolio | PrismOS',
};

export default function PortfolioPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Portfolio</h1>
        <Button asChild variant="outline" size="sm">
          <Link href="/portfolio/review">
            <Printer className="mr-1 h-4 w-4" aria-hidden="true" />
            Review pack
          </Link>
        </Button>
      </div>
      <HydrationGate>
        <PortfolioPageContent />
      </HydrationGate>
    </div>
  );
}
