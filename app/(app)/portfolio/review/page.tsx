import type { Metadata } from 'next';
import { PortfolioReview } from '@/components/portfolio/PortfolioReview';

export const metadata: Metadata = {
  title: 'Portfolio Review | PrismOS',
};

export default function PortfolioReviewPage() {
  return <PortfolioReview />;
}
