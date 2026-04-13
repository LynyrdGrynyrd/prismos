import type { Metadata } from 'next';
import { PortfolioPageContent } from './portfolio-page-content';

export const metadata: Metadata = {
  title: 'Portfolio | PrismOS',
};

export default function PortfolioPage() {
  return <PortfolioPageContent />;
}
