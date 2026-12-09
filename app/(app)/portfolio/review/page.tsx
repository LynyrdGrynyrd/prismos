import type { Metadata } from 'next';
import { PortfolioReview } from '@/modules/portfolio/ui/PortfolioReview';

export const metadata: Metadata = {
  title: 'Portfolio Review | PrismOS',
};

export default function PortfolioReviewPage() {
  return <PortfolioReview />;
}
